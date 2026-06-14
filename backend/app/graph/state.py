from typing import TypedDict, Any


class ResearchState(TypedDict, total=False):
    session_id: str
    company_name: str
    website: str
    objective: str

    # planner output
    plan: list[str]           # list of specific research queries/aspects

    # researcher output
    raw_research: list[dict[str, Any]]   # [{source_url, title, snippet}]

    # analyst output
    analysis: dict[str, Any]  # per-section notes keyed by section name

    # quality check output
    quality_passed: bool
    quality_feedback: str
    revision_count: int

    # final report
    report: dict[str, Any]    # serialised ReportSchema
    sources: list[dict[str, str]]  # [{title, url}]

    # operational
    errors: list[str]
    status: str               # current node name
