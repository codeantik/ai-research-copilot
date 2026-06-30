from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel


class SessionCreate(BaseModel):
    company_name: str
    website: str
    objective: str
    persona: Optional[str] = None


class SessionSummary(BaseModel):
    id: str
    company_name: str
    website: str
    objective: str
    persona: Optional[str]
    status: str
    created_at: datetime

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
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ShareTokenResponse(BaseModel):
    share_token: str


class PublicSessionDetail(BaseModel):
    company_name: str
    website: str
    objective: str
    status: str
    report: Optional[dict[str, Any]]
    created_at: datetime

    model_config = {"from_attributes": True}


class MessageResponse(BaseModel):
    id: str
    session_id: str
    role: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatRequest(BaseModel):
    message: str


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
    created_at: datetime

    model_config = {"from_attributes": True}


class ComparisonDetail(BaseModel):
    id: str
    session_ids: list[str]
    company_names: list[str]
    result: ComparisonResult
    created_at: datetime

    model_config = {"from_attributes": True}
