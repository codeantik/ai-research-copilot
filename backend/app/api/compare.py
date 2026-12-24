import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db
from app.api.schemas import CompareRequest, ComparisonDetail, ComparisonSummary
from app.db.models import Comparison, Session
from app.logging import get_logger
from app.services.compare import build_comparison

router = APIRouter(prefix="/compare", tags=["compare"])
logger = get_logger(__name__)

DbDep = Annotated[AsyncSession, Depends(get_db)]

MIN_SESSIONS = 2
MAX_SESSIONS = 3


@router.post("", response_model=ComparisonDetail, status_code=201)
async def create_comparison(body: CompareRequest, db: DbDep) -> Comparison:
    if len(set(body.session_ids)) != len(body.session_ids):
        raise HTTPException(status_code=400, detail="Select different sessions to compare")
    if not (MIN_SESSIONS <= len(body.session_ids) <= MAX_SESSIONS):
        raise HTTPException(
            status_code=400,
            detail=f"Select between {MIN_SESSIONS} and {MAX_SESSIONS} sessions to compare",
        )

    result = await db.execute(select(Session).where(Session.id.in_(body.session_ids)))
    sessions = list(result.scalars().all())
    if len(sessions) != len(set(body.session_ids)):
        raise HTTPException(status_code=404, detail="One or more sessions not found")

    by_id = {s.id: s for s in sessions}
    ordered_sessions = [by_id[sid] for sid in body.session_ids]

    incomplete = [s.company_name for s in ordered_sessions if s.status != "complete" or not s.report]
    if incomplete:
        raise HTTPException(
            status_code=400,
            detail=f"All sessions must have a completed report. Missing: {', '.join(incomplete)}",
        )

    comparison_result = await build_comparison(ordered_sessions)

    comparison = Comparison(
        id=str(uuid.uuid4()),
        session_ids=body.session_ids,
        company_names=[s.company_name for s in ordered_sessions],
        result=comparison_result.model_dump(),
    )
    db.add(comparison)
    await db.commit()
    await db.refresh(comparison)

    logger.info("comparison_created", id=comparison.id, companies=comparison.company_names)
    return comparison


@router.get("", response_model=list[ComparisonSummary])
async def list_comparisons(db: DbDep) -> list[Comparison]:
    result = await db.execute(select(Comparison).order_by(Comparison.created_at.desc()))
    return list(result.scalars().all())


@router.get("/{comparison_id}", response_model=ComparisonDetail)
async def get_comparison(comparison_id: str, db: DbDep) -> Comparison:
    comparison = await db.get(Comparison, comparison_id)
    if not comparison:
        raise HTTPException(status_code=404, detail="Comparison not found")
    return comparison
