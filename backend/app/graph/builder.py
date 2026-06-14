"""
Compiles the LangGraph state machine with Postgres checkpointer (SQLite fallback).
"""
from langgraph.graph import StateGraph, END

from app.graph.state import ResearchState
from app.graph.nodes import (
    planner,
    researcher,
    analyst,
    quality_check,
    report_generator,
    route_after_quality,
)
from app.config import settings
from app.logging import get_logger

logger = get_logger(__name__)


def _make_checkpointer():
    """
    Try Postgres checkpointer first; fall back to SQLite.
    Decision logged in engineering-decisions.md.
    """
    try:
        from langgraph.checkpoint.postgres import PostgresSaver
        conn_string = settings.database_url.replace(
            "postgresql+psycopg://", "postgresql://"
        ).replace(
            "postgresql+asyncpg://", "postgresql://"
        )
        checkpointer = PostgresSaver.from_conn_string(conn_string)
        checkpointer.setup()
        logger.info("checkpointer", backend="postgres")
        return checkpointer
    except Exception as exc:
        logger.warning("postgres_checkpointer_failed", error=str(exc), fallback="sqlite")
        from langgraph.checkpoint.sqlite import SqliteSaver
        checkpointer = SqliteSaver.from_conn_string("research_copilot_checkpoints.db")
        return checkpointer


def build_graph(use_checkpointer: bool = True):
    """Build and compile the research workflow graph."""
    workflow = StateGraph(ResearchState)

    # Register nodes
    workflow.add_node("planner", planner)
    workflow.add_node("researcher", researcher)
    workflow.add_node("analyst", analyst)
    workflow.add_node("quality_check", quality_check)
    workflow.add_node("report_generator", report_generator)

    # Linear edges
    workflow.set_entry_point("planner")
    workflow.add_edge("planner", "researcher")
    workflow.add_edge("researcher", "analyst")
    workflow.add_edge("analyst", "quality_check")

    # Conditional edge: reflection loop
    workflow.add_conditional_edges(
        "quality_check",
        route_after_quality,
        {
            "researcher": "researcher",
            "report_generator": "report_generator",
        },
    )
    workflow.add_edge("report_generator", END)

    checkpointer = _make_checkpointer() if use_checkpointer else None
    graph = workflow.compile(checkpointer=checkpointer)
    logger.info("graph_compiled", nodes=list(workflow.nodes))
    return graph


# Module-level singleton used by the API
graph = build_graph()
