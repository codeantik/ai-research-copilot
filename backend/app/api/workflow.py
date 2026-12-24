import json
import uuid
from typing import Annotated

import anyio
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db
from app.db.models import Session
from app.db.session import AsyncSessionLocal
from app.logging import get_logger

router = APIRouter(prefix="/sessions", tags=["workflow"])
logger = get_logger(__name__)

_NODE_NAMES = frozenset({"planner", "researcher", "analyst", "quality_check", "report_generator"})

DbDep = Annotated[AsyncSession, Depends(get_db)]


def _sse(payload: dict) -> str:
    return f"data: {json.dumps(payload)}\n\n"


@router.post("/{session_id}/run")
async def run_session(session_id: str, request: Request, db: DbDep) -> StreamingResponse:
    session = await db.get(Session, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    # Capture data before yielding control to the generator
    company_name = session.company_name
    website = session.website
    objective = session.objective

    # Check and claim in one statement so two simultaneous requests can't both start.
    claimed = await db.execute(
        update(Session)
        .where(Session.id == session_id, Session.status != "running")
        .values(status="running")
    )
    await db.commit()
    if claimed.rowcount == 0:
        raise HTTPException(status_code=409, detail="Session is already running")

    graph = request.app.state.graph

    async def event_stream():
        report_data: dict | None = None
        # Pessimistic: a client disconnect skips `except Exception` below.
        final_status = "failed"
        error_msg: str | None = None
        emitted: set[tuple[str, str]] = set()

        try:
            input_data = {
                "session_id": session_id,
                "company_name": company_name,
                "website": website,
                "objective": objective,
                "revision_count": 0,
                "errors": [],
            }
            # Fresh thread_id per run so re-runs never resume a stale/broken checkpoint.
            config = {"configurable": {"thread_id": f"{session_id}:{uuid.uuid4().hex}"}}

            async for event in graph.astream_events(input_data, config, version="v2"):
                evt_type: str = event.get("event", "")
                evt_name: str = event.get("name", "")
                run_id: str = event.get("run_id", "")

                # Only handle direct node events (evt_name == node name).
                # Parent-wrapper events also carry langgraph_node in metadata but have
                # a different name (e.g. "LangGraph"), causing the duplicate frames.
                if evt_name not in _NODE_NAMES:
                    continue
                node_name = evt_name

                # Dedup on run_id + event_type. Each node invocation gets its own
                # run_id, so nodes that legitimately re-run (revision loop) are not
                # suppressed.
                key = (run_id, evt_type)
                if key in emitted:
                    continue
                emitted.add(key)

                if evt_type == "on_chain_start":
                    logger.info("node_start_event", node=node_name, session=session_id)
                    yield _sse({"node": node_name, "status": "running", "message": f"Running {node_name}…"})

                elif evt_type == "on_chain_end":
                    output: dict = event.get("data", {}).get("output", {})
                    logger.info("node_done_event", node=node_name, session=session_id)

                    if node_name == "planner" and isinstance(output, dict):
                        count = len(output.get("plan", []))
                        msg = f"Planner generated {count} research queries"
                    elif node_name == "researcher" and isinstance(output, dict):
                        count = len(output.get("raw_research", []))
                        msg = f"Researcher gathered {count} sources"
                    elif node_name == "quality_check" and isinstance(output, dict):
                        passed = output.get("quality_passed", False)
                        rev = output.get("revision_count", 0)
                        msg = f"Quality check {'passed' if passed else 'failed'} (revision {rev})"
                    else:
                        msg = f"{node_name} completed"

                    yield _sse({"node": node_name, "status": "done", "message": msg})

                    if node_name == "report_generator" and isinstance(output, dict):
                        report_data = output.get("report")

            if report_data:
                final_status = "complete"
            else:
                error_msg = "The workflow finished without producing a report"

        except Exception as exc:
            logger.error("graph_run_failed", session_id=session_id, error=str(exc))
            error_msg = str(exc)
        finally:
            # Always persist session status — runs even if the client disconnects.
            # Shielded because a disconnect cancels this task, awaits here included.
            try:
                with anyio.CancelScope(shield=True):
                    async with AsyncSessionLocal() as update_db:
                        sess = await update_db.get(Session, session_id)
                        if sess:
                            sess.status = final_status
                            if report_data:
                                sess.report = report_data
                            await update_db.commit()
            except Exception as db_exc:
                logger.error("session_status_update_failed", session_id=session_id, error=str(db_exc))

        if error_msg:
            yield _sse({"node": "error", "status": "failed", "message": error_msg})
        yield _sse({"node": "complete", "status": final_status, "message": f"Research workflow {final_status}"})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
