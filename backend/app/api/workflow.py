import json
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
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
    if session.status == "running":
        raise HTTPException(status_code=409, detail="Session is already running")

    # Capture data before yielding control to the generator
    company_name = session.company_name
    website = session.website
    objective = session.objective

    session.status = "running"
    await db.commit()

    graph = request.app.state.graph

    async def event_stream():
        report_data: dict | None = None
        final_status = "complete"
        # Track (run_id, event_type) pairs to suppress duplicates from nested runnables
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
            config = {"configurable": {"thread_id": session_id}}

            async for event in graph.astream_events(input_data, config, version="v2"):
                evt_type: str = event.get("event", "")
                evt_name: str = event.get("name", "")
                run_id: str = event.get("run_id", "")
                metadata: dict = event.get("metadata", {})

                # Resolve node name: prefer langgraph_node metadata, fall back to event name
                node_name: str | None = metadata.get("langgraph_node") or (
                    evt_name if evt_name in _NODE_NAMES else None
                )
                if not node_name:
                    continue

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

                    # Build a richer message for key nodes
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

        except Exception as exc:
            logger.error("graph_run_failed", session_id=session_id, error=str(exc))
            final_status = "failed"
            yield _sse({"node": "error", "status": "failed", "message": str(exc)})

        # Persist final state using a fresh session (original dep session may be closed)
        async with AsyncSessionLocal() as update_db:
            sess = await update_db.get(Session, session_id)
            if sess:
                sess.status = final_status
                if report_data:
                    sess.report = report_data
                await update_db.commit()

        yield _sse({"node": "complete", "status": final_status, "message": "Research workflow complete"})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
