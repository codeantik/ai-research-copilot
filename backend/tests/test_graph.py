"""
Phase 1 tests:
  1. Happy path — full graph run with mocked Tavily
  2. Search tool fails — graceful degradation, run completes
  3. Checkpoint resume — interrupt after planner, re-invoke, verify researcher starts from saved state
"""
import uuid
import pytest
from unittest.mock import patch, MagicMock

from app.graph.builder import build_graph
from app.graph.schemas import ReportSchema


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
MOCK_TAVILY_RESULT = [
    {
        "url": "https://example.com/article",
        "title": "Example Article",
        "content": "This is a snippet about the company.",
    }
]

MOCK_REPORT = ReportSchema(
    company_overview="A great company.",
    products_and_services="They sell software.",
    target_customers="Enterprise buyers.",
    business_signals="Recent Series B funding.",
    risks_and_challenges="Heavy competition.",
    verdict="Take the call.",
    points_for=["Customers overlap."],
    points_against=[],
    suggested_discovery_questions=["What is your budget?", "What pain are you solving?"],
    suggested_outreach_strategy="Lead with ROI story.",
    unknowns=["Exact revenue unknown."],
    sources=[],
)


def _make_initial_state(session_id: str) -> dict:
    return {
        "session_id": session_id,
        "company_name": "Acme Corp",
        "website": "https://acme.example.com",
        "objective": "evaluate as a potential acquisition target",
        "revision_count": 0,
        "errors": [],
    }


# ---------------------------------------------------------------------------
# 1. Happy Path
# ---------------------------------------------------------------------------
@patch("app.services.research._tavily_search", return_value=MOCK_TAVILY_RESULT)
@patch("app.services.research._fetch_website", return_value="<html>Acme homepage</html>")
@patch("app.graph.nodes._llm")
def test_happy_path(mock_llm, mock_fetch, mock_tavily):
    import json

    # planner response
    plan_response = MagicMock()
    plan_response.content = json.dumps([
        "Acme Corp acquisition history",
        "Acme Corp revenue and financials",
        "Acme Corp competitors",
    ])

    # analyst response
    analyst_response = MagicMock()
    analyst_response.content = json.dumps({
        "company_overview": "Acme is a software company.",
        "products_and_services": "SaaS platform for enterprises.",
        "target_customers": "Fortune 500 companies.",
        "business_signals": "Recently raised $50M Series B.",
        "risks_and_challenges": "High churn in SMB segment.",
        "unknowns": ["Exact ARR not disclosed."],
    })

    # quality_check response — passes
    qc_response = MagicMock()
    qc_response.content = json.dumps({"passed": True, "feedback": ""})

    # report_generator — use with_structured_output mock
    structured_llm = MagicMock()
    structured_llm.invoke = MagicMock(return_value=MOCK_REPORT)
    mock_llm.with_structured_output = MagicMock(return_value=structured_llm)
    mock_llm.invoke = MagicMock(side_effect=[plan_response, analyst_response, qc_response])

    graph = build_graph()
    session_id = str(uuid.uuid4())
    config = {"configurable": {"thread_id": session_id}}

    final_state = graph.invoke(_make_initial_state(session_id), config=config)

    assert final_state["status"] == "complete"
    assert "report" in final_state
    assert final_state["report"]["company_overview"] == "A great company."
    assert len(final_state["sources"]) == 0  # MOCK_REPORT has empty sources
    assert final_state["revision_count"] == 0


# ---------------------------------------------------------------------------
# 2. Search tool fails — graceful degradation
# ---------------------------------------------------------------------------
@patch("app.services.research._tavily_search", side_effect=Exception("Tavily unavailable"))
@patch("app.services.research._fetch_website", side_effect=Exception("Site unreachable"))
@patch("app.graph.nodes._llm")
def test_search_failure_graceful_degradation(mock_llm, mock_fetch, mock_tavily):
    import json

    plan_response = MagicMock()
    plan_response.content = json.dumps(["query 1", "query 2"])

    analyst_response = MagicMock()
    analyst_response.content = json.dumps({
        "company_overview": "Limited data available.",
        "products_and_services": "Unknown.",
        "target_customers": "Unknown.",
        "business_signals": "None found.",
        "risks_and_challenges": "Data unavailable.",
        "unknowns": ["All data unavailable due to fetch errors."],
    })

    qc_response = MagicMock()
    qc_response.content = json.dumps({"passed": True, "feedback": ""})

    structured_llm = MagicMock()
    structured_llm.invoke = MagicMock(return_value=MOCK_REPORT)
    mock_llm.with_structured_output = MagicMock(return_value=structured_llm)
    mock_llm.invoke = MagicMock(side_effect=[plan_response, analyst_response, qc_response])

    graph = build_graph()
    session_id = str(uuid.uuid4())
    config = {"configurable": {"thread_id": session_id}}

    # Must complete without raising
    final_state = graph.invoke(_make_initial_state(session_id), config=config)

    assert final_state["status"] == "complete"
    # Errors should be populated from failed fetches
    assert len(final_state["errors"]) > 0
    assert "report" in final_state


# ---------------------------------------------------------------------------
# 3. Checkpoint resume
# ---------------------------------------------------------------------------
@patch("app.services.research._tavily_search", return_value=MOCK_TAVILY_RESULT)
@patch("app.services.research._fetch_website", return_value="<html>Acme</html>")
@patch("app.graph.nodes._llm")
def test_checkpoint_resume(mock_llm, mock_fetch, mock_tavily):
    """
    Simulate an interrupted run: invoke only up to (and including) planner via
    a MemorySaver, then re-invoke the full graph from the same thread_id and
    verify it continues from researcher (not replanning).
    """
    import json
    from langgraph.checkpoint.memory import MemorySaver

    plan_call_count = {"n": 0}

    plan_response = MagicMock()
    plan_response.content = json.dumps(["query 1"])

    analyst_response = MagicMock()
    analyst_response.content = json.dumps({
        "company_overview": "Acme.",
        "products_and_services": "SaaS.",
        "target_customers": "Enterprises.",
        "business_signals": "Growing.",
        "risks_and_challenges": "Competition.",
        "unknowns": ["Revenue unknown."],
    })

    qc_response = MagicMock()
    qc_response.content = json.dumps({"passed": True, "feedback": ""})

    structured_llm = MagicMock()
    structured_llm.invoke = MagicMock(return_value=MOCK_REPORT)
    mock_llm.with_structured_output = MagicMock(return_value=structured_llm)

    invoke_responses = [plan_response, analyst_response, qc_response]
    invoke_idx = {"i": 0}

    def side_effect_invoke(messages):
        resp = invoke_responses[invoke_idx["i"]]
        invoke_idx["i"] += 1
        return resp

    mock_llm.invoke = MagicMock(side_effect=side_effect_invoke)

    # Use in-memory checkpointer for this test
    memory = MemorySaver()
    from langgraph.graph import StateGraph, END
    from app.graph.nodes import planner, researcher, analyst, quality_check, report_generator, route_after_quality
    from app.graph.state import ResearchState

    workflow = StateGraph(ResearchState)
    workflow.add_node("planner", planner)
    workflow.add_node("researcher", researcher)
    workflow.add_node("analyst", analyst)
    workflow.add_node("quality_check", quality_check)
    workflow.add_node("report_generator", report_generator)
    workflow.set_entry_point("planner")
    workflow.add_edge("planner", "researcher")
    workflow.add_edge("researcher", "analyst")
    workflow.add_edge("analyst", "quality_check")
    workflow.add_conditional_edges("quality_check", route_after_quality, {
        "researcher": "researcher", "report_generator": "report_generator"
    })
    workflow.add_edge("report_generator", END)
    graph = workflow.compile(checkpointer=memory, interrupt_after=["planner"])

    session_id = str(uuid.uuid4())
    config = {"configurable": {"thread_id": session_id}}

    # First invocation — interrupted after planner
    graph.invoke(_make_initial_state(session_id), config=config)

    checkpoint_state = graph.get_state(config)
    assert "plan" in checkpoint_state.values, "planner output should be checkpointed"
    assert checkpoint_state.next == ("researcher",), "next node should be researcher"

    # Resume — pass None to continue from checkpoint
    invoke_idx["i"] = 1  # skip planner response (already checkpointed)
    final_state = graph.invoke(None, config=config)

    assert final_state["status"] == "complete"
    assert "report" in final_state
