from typing import Optional

from pydantic import BaseModel, Field


class SourceItem(BaseModel):
    title: str
    url: str


class SectionConfidence(BaseModel):
    company_overview: float = Field(description="Confidence 0.0–1.0 for company overview based on source coverage")
    products_and_services: float = Field(description="Confidence 0.0–1.0 for products & services")
    target_customers: float = Field(description="Confidence 0.0–1.0 for target customers")
    business_signals: float = Field(description="Confidence 0.0–1.0 for business signals")
    risks_and_challenges: float = Field(description="Confidence 0.0–1.0 for risks & challenges")


class ReportSchema(BaseModel):
    company_overview: str = Field(description="High-level overview of the company. Cite sources inline as [1], [2], etc.")
    products_and_services: str = Field(description="Core products, services, and value proposition. Cite sources inline as [1], [2], etc.")
    target_customers: str = Field(description="Customer segments, ICPs, and market positioning. Cite sources inline as [1], [2], etc.")
    business_signals: str = Field(
        description="Recent news, funding, growth indicators, or strategic moves. Cite sources inline as [1], [2], etc."
    )
    risks_and_challenges: str = Field(
        description="Key risks, competitive threats, or operational challenges. Cite sources inline as [1], [2], etc."
    )
    verdict: str = Field(
        description="The answer to the stated objective: one or two plain sentences, at most 25 words, no citations. "
        "Say what to do. If the evidence is too thin to decide, say that instead."
    )
    points_for: list[str] = Field(
        description="1-3 strongest findings supporting the verdict's course of action, one sentence each, cited as [1], [2], etc."
    )
    points_against: list[str] = Field(
        description="1-3 strongest findings against it, one sentence each, cited as [1], [2], etc. Empty if none were found"
    )
    suggested_discovery_questions: list[str] = Field(
        description="Tailored questions for a meeting, framed around the stated objective"
    )
    suggested_outreach_strategy: str = Field(
        description="How to approach or engage with this company, given the objective"
    )
    unknowns: list[str] = Field(
        description="Information that could not be found or verified — be honest"
    )
    sources: list[SourceItem] = Field(description="All sources used in this report")
    section_confidence: Optional[SectionConfidence] = Field(
        default=None,
        description=(
            "Per-section confidence scores (0.0 = speculation / no data, 1.0 = multiple primary sources confirming). "
            "Rate each section based on how well the available research substantiates the claims made."
        ),
    )


class ComparisonCell(BaseModel):
    company: str = Field(description="Company name this value applies to")
    value: str = Field(description="The comparison value/note for this company on this dimension")


class ComparisonRow(BaseModel):
    dimension: str = Field(description="The dimension being compared, e.g. 'Business Signals'")
    cells: list[ComparisonCell] = Field(description="One cell per compared company")


class ComparisonSchema(BaseModel):
    companies: list[str] = Field(description="Names of the companies being compared, in order")
    summary: str = Field(description="A short narrative summary of how the companies differ")
    rows: list[ComparisonRow] = Field(
        description="Side-by-side comparison rows across key dimensions relevant to the objective(s)"
    )
    recommendation: str = Field(
        description="Given the stated objective(s), which company looks most favorable and why"
    )
