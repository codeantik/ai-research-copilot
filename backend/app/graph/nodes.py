"""
LangGraph nodes. Each node receives the full ResearchState, returns a partial
dict that LangGraph merges back into state.
"""
import json

from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage

from app.config import settings
from app.graph.state import ResearchState
from app.graph.schemas import ReportSchema
from app.services.research import search_with_fallback, fetch_website_with_fallback
from app.logging import get_logger

logger = get_logger(__name__)

# ---------------------------------------------------------------------------
# Shared LLM instance
# ---------------------------------------------------------------------------
_llm = ChatOpenAI(
    model=settings.model_name,
    api_key=settings.openai_api_key,
    temperature=0.3,
)


# ---------------------------------------------------------------------------
# 1. Planner
# ---------------------------------------------------------------------------
def planner(state: ResearchState) -> dict:
    logger.info("node_start", node="planner", company=state["company_name"])

    system = SystemMessage(content=(
        "You are a strategic research analyst. "
        "Given a company and a user objective, produce a research plan: "
        "a list of specific search queries and investigative aspects needed to "
        "fulfil THAT objective. "
        "Return ONLY a JSON array of strings — each a distinct search query or aspect. "
        "No prose, no markdown, just the raw JSON array."
    ))
    human = HumanMessage(content=(
        f"Company: {state['company_name']}\n"
        f"Website: {state['website']}\n"
        f"Objective: {state['objective']}\n\n"
        "Produce 6-10 targeted search queries / research aspects for this objective."
    ))

    response = _llm.invoke([system, human])
    try:
        plan: list[str] = json.loads(response.content)
        if not isinstance(plan, list):
            raise ValueError("Expected a JSON array")
    except Exception:
        # Fallback: split by newline if model added prose
        plan = [line.strip("- \n") for line in response.content.splitlines() if line.strip()]

    logger.info("node_done", node="planner", plan_items=len(plan))
    return {"plan": plan, "revision_count": state.get("revision_count", 0), "errors": state.get("errors", []), "status": "planner"}


# ---------------------------------------------------------------------------
# 2. Researcher
# ---------------------------------------------------------------------------
def researcher(state: ResearchState) -> dict:
    logger.info("node_start", node="researcher", company=state["company_name"])

    errors: list[str] = list(state.get("errors", []))
    raw_research: list[dict] = []

    # Use quality_feedback to refine if this is a re-run
    feedback = state.get("quality_feedback", "")
    plan = state.get("plan", [])

    if feedback:
        # Prepend a refinement query derived from the feedback
        refinement_query = (
            f"{state['company_name']} {feedback[:200]}"
        )
        plan = [refinement_query] + plan

    # Fetch the company website for baseline context
    site_text = fetch_website_with_fallback(state["website"], errors)
    if site_text:
        raw_research.append({
            "source_url": state["website"],
            "title": f"{state['company_name']} — official website",
            "snippet": site_text[:1500],
        })

    # Execute each plan query via Tavily
    for query in plan:
        results = search_with_fallback(
            f"{state['company_name']} {query}", errors
        )
        raw_research.extend(results)

    logger.info("node_done", node="researcher", results=len(raw_research), errors=len(errors))
    return {"raw_research": raw_research, "errors": errors, "status": "researcher"}


# ---------------------------------------------------------------------------
# 3. Analyst
# ---------------------------------------------------------------------------
def analyst(state: ResearchState) -> dict:
    logger.info("node_start", node="analyst", company=state["company_name"])

    research_text = "\n\n".join(
        f"[{i+1}] {r['title']} ({r['source_url']})\n{r['snippet']}"
        for i, r in enumerate(state.get("raw_research", []))
    )

    system = SystemMessage(content=(
        "You are an expert business analyst. "
        "Synthesise the raw research into structured per-section insights. "
        "Frame EVERY section through the lens of the stated objective — "
        "what matters for THAT objective, not generic company info. "
        "Reference source numbers [1], [2], etc. in your notes. "
        "Return a JSON object with keys: company_overview, products_and_services, "
        "target_customers, business_signals, risks_and_challenges, unknowns (array). "
        "Values for non-array fields are plain text strings."
    ))
    human = HumanMessage(content=(
        f"Company: {state['company_name']}\n"
        f"Objective: {state['objective']}\n\n"
        f"Research:\n{research_text}"
    ))

    response = _llm.invoke([system, human])
    try:
        analysis = json.loads(response.content)
    except Exception:
        # If model wraps in markdown fences, strip them
        content = response.content
        if "```" in content:
            content = content.split("```")[1]
            if content.startswith("json"):
                content = content[4:]
        try:
            analysis = json.loads(content.strip())
        except Exception:
            analysis = {"raw": response.content}

    logger.info("node_done", node="analyst")
    return {"analysis": analysis, "status": "analyst"}


# ---------------------------------------------------------------------------
# 4. Quality Check
# ---------------------------------------------------------------------------
def quality_check(state: ResearchState) -> dict:
    logger.info("node_start", node="quality_check")

    analysis = state.get("analysis", {})
    revision_count = state.get("revision_count", 0)

    system = SystemMessage(content=(
        "You are a quality reviewer for research reports. "
        "Evaluate whether the analysis is complete and sufficiently grounded "
        "relative to the stated objective. "
        "Return JSON: {\"passed\": true/false, \"feedback\": \"<actionable feedback if failed>\"}. "
        "Pass if: all key sections have meaningful content, "
        "unknowns are honestly populated, and the objective is clearly addressed. "
        "Fail if: major sections are empty, no sources cited, or objective is ignored."
    ))
    human = HumanMessage(content=(
        f"Objective: {state['objective']}\n\n"
        f"Analysis:\n{json.dumps(analysis, indent=2)}\n\n"
        f"Research item count: {len(state.get('raw_research', []))}\n"
        f"Errors encountered: {state.get('errors', [])}"
    ))

    response = _llm.invoke([system, human])
    try:
        result = json.loads(response.content)
        passed = bool(result.get("passed", False))
        feedback = result.get("feedback", "")
    except Exception:
        # Default to passing so we don't loop forever on parse errors
        passed = True
        feedback = ""

    new_revision_count = revision_count + (0 if passed else 1)
    logger.info("node_done", node="quality_check", passed=passed, revision=new_revision_count)
    return {
        "quality_passed": passed,
        "quality_feedback": feedback,
        "revision_count": new_revision_count,
        "status": "quality_check",
    }


# ---------------------------------------------------------------------------
# 5. Report Generator
# ---------------------------------------------------------------------------
def report_generator(state: ResearchState) -> dict:
    logger.info("node_start", node="report_generator")

    analysis = state.get("analysis", {})
    raw_research = state.get("raw_research", [])

    sources_text = "\n".join(
        f"[{i+1}] {r['title']} — {r['source_url']}"
        for i, r in enumerate(raw_research)
    )

    system = SystemMessage(content=(
        "You are a senior research writer. "
        "Produce the final structured report using the analysis provided. "
        "The Discovery Questions and Outreach Strategy MUST be tailored to the stated objective — "
        "not generic. The Unknowns list must be honest — if data was missing or unverifiable, say so. "
        "Use inline citations [1], [2], etc. throughout each text section wherever a specific claim comes from a source. "
        "For section_confidence, assign a float 0.0–1.0 per section: "
        "0.0 means no usable data found, 1.0 means multiple independent primary sources confirm the content."
    ))
    human = HumanMessage(content=(
        f"Company: {state['company_name']}\n"
        f"Objective: {state['objective']}\n\n"
        f"Analysis:\n{json.dumps(analysis, indent=2)}\n\n"
        f"Available sources:\n{sources_text}"
    ))

    structured_llm = _llm.with_structured_output(ReportSchema)
    report: ReportSchema = structured_llm.invoke([system, human])

    sources = [{"title": s.title, "url": s.url} for s in report.sources]

    logger.info("node_done", node="report_generator", sources=len(sources))
    return {
        "report": report.model_dump(),
        "sources": sources,
        "status": "complete",
    }


# ---------------------------------------------------------------------------
# Routing logic (used in builder.py)
# ---------------------------------------------------------------------------
def route_after_quality(state: ResearchState) -> str:
    """Return next node name after quality_check."""
    max_revisions = settings.max_revisions
    if state.get("quality_passed") or state.get("revision_count", 0) >= max_revisions:
        return "report_generator"
    return "researcher"
