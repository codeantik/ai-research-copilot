"""
Compiles the LangGraph state machine. Checkpointer is injected by the caller
(lifespan in main.py) so it can be an async-compatible instance.
"""
from langgraph.graph import StateGraph, END
from langgraph.checkpoint.base import BaseCheckpointSaver

from app.graph.state import ResearchState
from app.graph.nodes import (
    planner,
    researcher,
    analyst,
    quality_check,
    report_generator,
    route_after_quality,
)
from app.logging import get_logger

logger = get_logger(__name__)


def build_graph(checkpointer: BaseCheckpointSaver | None = None):
    """Build and compile the research workflow graph."""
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

    workflow.add_conditional_edges(
        "quality_check",
        route_after_quality,
        {
            "researcher": "researcher",
            "report_generator": "report_generator",
        },
    )
    workflow.add_edge("report_generator", END)

    graph = workflow.compile(checkpointer=checkpointer)
    logger.info("graph_compiled", nodes=list(workflow.nodes))
    return graph
