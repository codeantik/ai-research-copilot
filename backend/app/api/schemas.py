from datetime import datetime, timezone
from typing import Annotated, Any, Optional

from pydantic import AfterValidator, BaseModel, StringConstraints

# SQLite drops the timezone; without it browsers read these UTC values as local time.
UtcDatetime = Annotated[
    datetime, AfterValidator(lambda d: d if d.tzinfo else d.replace(tzinfo=timezone.utc))
]
RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class SessionCreate(BaseModel):
    # Lengths match the columns in db/models.py
    company_name: Annotated[RequiredText, StringConstraints(max_length=255)]
    website: Annotated[RequiredText, StringConstraints(max_length=512)]
    objective: RequiredText
    persona: Optional[str] = None


class SessionSummary(BaseModel):
    id: str
    company_name: str
    website: str
    objective: str
    persona: Optional[str]
    status: str
    created_at: UtcDatetime

    model_config = {"from_attributes": True}


class SessionDetail(BaseModel):
    id: str
    company_name: str
    website: str
    objective: str
    persona: Optional[str]
    status: str
    report: Optional[dict[str, Any]]
    share_token: Optional[str]
    created_at: UtcDatetime
    updated_at: UtcDatetime

    model_config = {"from_attributes": True}


class ShareTokenResponse(BaseModel):
    share_token: str


class PublicSessionDetail(BaseModel):
    company_name: str
    website: str
    objective: str
    status: str
    report: Optional[dict[str, Any]]
    created_at: UtcDatetime

    model_config = {"from_attributes": True}


class MessageResponse(BaseModel):
    id: str
    session_id: str
    role: str
    content: str
    created_at: UtcDatetime

    model_config = {"from_attributes": True}


class ChatRequest(BaseModel):
    message: RequiredText


class ChatResponse(BaseModel):
    role: str
    content: str


class CompareRequest(BaseModel):
    session_ids: list[str]


class ComparisonCellOut(BaseModel):
    company: str
    value: str


class ComparisonRowOut(BaseModel):
    dimension: str
    cells: list[ComparisonCellOut]


class ComparisonResult(BaseModel):
    companies: list[str]
    summary: str
    rows: list[ComparisonRowOut]
    recommendation: str


class ComparisonSummary(BaseModel):
    id: str
    company_names: list[str]
    created_at: UtcDatetime

    model_config = {"from_attributes": True}


class ComparisonDetail(BaseModel):
    id: str
    session_ids: list[str]
    company_names: list[str]
    result: ComparisonResult
    created_at: UtcDatetime

    model_config = {"from_attributes": True}
