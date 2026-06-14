from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel


class SessionCreate(BaseModel):
    company_name: str
    website: str
    objective: str


class SessionSummary(BaseModel):
    id: str
    company_name: str
    website: str
    objective: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class SessionDetail(BaseModel):
    id: str
    company_name: str
    website: str
    objective: str
    status: str
    report: Optional[dict[str, Any]]
    created_at: datetime
    updated_at: datetime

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
