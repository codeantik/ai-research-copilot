import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db
from app.api.schemas import SessionCreate, SessionDetail, SessionSummary
from app.db.models import Session
from app.services.export import report_to_markdown, report_to_pdf_bytes

router = APIRouter(prefix="/sessions", tags=["sessions"])

DbDep = Annotated[AsyncSession, Depends(get_db)]


@router.post("", response_model=SessionSummary, status_code=201)
async def create_session(body: SessionCreate, db: DbDep) -> Session:
    session = Session(
        id=str(uuid.uuid4()),
        company_name=body.company_name,
        website=body.website,
        objective=body.objective,
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return session


@router.get("", response_model=list[SessionSummary])
async def list_sessions(db: DbDep) -> list[Session]:
    result = await db.execute(select(Session).order_by(Session.created_at.desc()))
    return list(result.scalars().all())


@router.get("/{session_id}", response_model=SessionDetail)
async def get_session(session_id: str, db: DbDep) -> Session:
    session = await db.get(Session, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


async def _get_report_or_404(session_id: str, db: DbDep) -> Session:
    session = await db.get(Session, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if not session.report:
        raise HTTPException(status_code=400, detail="Report not yet available — run the workflow first")
    return session


@router.get("/{session_id}/report.md")
async def export_report_markdown(session_id: str, db: DbDep) -> Response:
    session = await _get_report_or_404(session_id, db)
    markdown = report_to_markdown(session)
    filename = f"{session.company_name.replace(' ', '_')}_report.md"
    return Response(
        content=markdown,
        media_type="text/markdown",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{session_id}/report.pdf")
async def export_report_pdf(session_id: str, db: DbDep) -> Response:
    session = await _get_report_or_404(session_id, db)
    pdf_bytes = report_to_pdf_bytes(session)
    filename = f"{session.company_name.replace(' ', '_')}_report.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
