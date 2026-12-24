"""
Builds a side-by-side comparison across 2-3 completed research sessions.
Reuses each session's persisted report rather than re-running research.
"""
import json

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI

from app.config import settings
from app.db.models import Session
from app.graph.schemas import ComparisonSchema
from app.logging import get_logger

logger = get_logger(__name__)

_llm = ChatOpenAI(
    model=settings.model_name,
    api_key=settings.openai_api_key,
    temperature=0.2,
)


async def build_comparison(sessions: list[Session]) -> ComparisonSchema:
    companies_block = "\n\n".join(
        f"### {s.company_name}\n"
        f"Objective: {s.objective}\n"
        f"Report:\n{json.dumps(s.report, indent=2)}"
        for s in sessions
    )

    system = SystemMessage(content=(
        "You are a strategic analyst producing a side-by-side comparison of multiple companies. "
        "Each company has its own existing research report below, possibly gathered under "
        "slightly different objectives. Identify the dimensions that matter most "
        "(e.g. business signals, risks, target customers, products) and build a comparison "
        "matrix where each row is a dimension and each cell holds one company's value for it. "
        "Every row must contain exactly one cell per company, in the same order as listed. "
        "Finish with a clear recommendation considering the companies' respective objectives."
    ))
    human = HumanMessage(content=(
        f"Companies to compare ({len(sessions)}):\n\n{companies_block}"
    ))

    structured_llm = _llm.with_structured_output(ComparisonSchema)
    logger.info("compare_invoke", companies=[s.company_name for s in sessions])
    result: ComparisonSchema = await structured_llm.ainvoke([system, human])
    return result
