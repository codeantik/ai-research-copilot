from pydantic import BaseModel, Field


class SourceItem(BaseModel):
    title: str
    url: str


class ReportSchema(BaseModel):
    company_overview: str = Field(description="High-level overview of the company")
    products_and_services: str = Field(description="Core products, services, and value proposition")
    target_customers: str = Field(description="Customer segments, ICPs, and market positioning")
    business_signals: str = Field(
        description="Recent news, funding, growth indicators, or strategic moves"
    )
    risks_and_challenges: str = Field(
        description="Key risks, competitive threats, or operational challenges"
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
