import secrets
import uuid
from typing import Annotated
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db
from app.api.schemas import (
    PublicSessionDetail,
    SessionCreate,
    SessionDetail,
    SessionSummary,
    ShareTokenResponse,
)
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
        persona=body.persona,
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


def _attachment(session: Session, ext: str) -> dict[str, str]:
    # Headers are latin-1 only, so the name is percent-encoded (RFC 5987).
    filename = quote(f"{session.company_name.replace(' ', '_')}_report.{ext}", safe="")
    return {"Content-Disposition": f"attachment; filename*=UTF-8''{filename}"}


@router.get("/{session_id}/report.md")
async def export_report_markdown(session_id: str, db: DbDep) -> Response:
    session = await _get_report_or_404(session_id, db)
    markdown = report_to_markdown(session)
    return Response(
        content=markdown,
        media_type="text/markdown",
        headers=_attachment(session, "md"),
    )


@router.get("/{session_id}/report.pdf")
async def export_report_pdf(session_id: str, db: DbDep) -> Response:
    session = await _get_report_or_404(session_id, db)
    pdf_bytes = report_to_pdf_bytes(session)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers=_attachment(session, "pdf"),
    )


@router.post("/{session_id}/share", response_model=ShareTokenResponse)
async def create_share_link(session_id: str, db: DbDep) -> ShareTokenResponse:
    session = await db.get(Session, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if not session.share_token:
        session.share_token = secrets.token_urlsafe(32)
        await db.commit()
        await db.refresh(session)
    return ShareTokenResponse(share_token=session.share_token)


# Public share endpoint — no auth, identified by opaque token
share_router = APIRouter(prefix="/share", tags=["share"])


@share_router.get("/{token}", response_model=PublicSessionDetail)
async def get_shared_session(token: str, db: DbDep) -> Session:
    result = await db.execute(select(Session).where(Session.share_token == token))
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Shared report not found or link is invalid")
    return session
