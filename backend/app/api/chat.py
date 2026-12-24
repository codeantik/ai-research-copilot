import json
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db
from app.api.schemas import ChatRequest, ChatResponse, MessageResponse
from app.config import settings
from app.db.models import Message, Session
from app.logging import get_logger

router = APIRouter(prefix="/sessions", tags=["chat"])
logger = get_logger(__name__)

_chat_llm = ChatOpenAI(
    model=settings.model_name,
    api_key=settings.openai_api_key,
    temperature=0.2,
)

DbDep = Annotated[AsyncSession, Depends(get_db)]


@router.post("/{session_id}/chat", response_model=ChatResponse)
async def chat(session_id: str, body: ChatRequest, db: DbDep) -> ChatResponse:
    session = await db.get(Session, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if not session.report:
        raise HTTPException(
            status_code=400,
            detail="Report not yet available — run the workflow first",
        )

    # Load existing message history for context
    history_result = await db.execute(
        select(Message)
        .where(Message.session_id == session_id)
        .order_by(Message.created_at)
    )
    history = history_result.scalars().all()

    report_text = json.dumps(session.report, indent=2)
    persona_line = f"User persona / role: {session.persona}\nFrame your answers for that role's perspective and priorities.\n" if session.persona else ""
    system_prompt = (
        f"You are a research assistant helping analyze {session.company_name}.\n"
        f"Objective context: {session.objective}\n"
        f"{persona_line}"
        "\nAnswer questions based ONLY on the research report below. "
        "If the answer is not in the report, say so explicitly — never fabricate information.\n\n"
        f"Report:\n{report_text}"
    )

    llm_messages: list = [SystemMessage(content=system_prompt)]
    for msg in history:
        if msg.role == "user":
            llm_messages.append(HumanMessage(content=msg.content))
        else:
            llm_messages.append(AIMessage(content=msg.content))
    llm_messages.append(HumanMessage(content=body.message))

    asked_at = datetime.now(timezone.utc)  # stamped before the answer so the history sorts correctly
    logger.info("chat_invoke", session_id=session_id, history_turns=len(history))
    response = await _chat_llm.ainvoke(llm_messages)

    user_msg = Message(session_id=session_id, role="user", content=body.message, created_at=asked_at)
    assistant_msg = Message(session_id=session_id, role="assistant", content=response.content)
    db.add_all([user_msg, assistant_msg])
    await db.commit()

    return ChatResponse(role="assistant", content=response.content)


@router.get("/{session_id}/messages", response_model=list[MessageResponse])
async def get_messages(session_id: str, db: DbDep) -> list[Message]:
    session = await db.get(Session, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    result = await db.execute(
        select(Message)
        .where(Message.session_id == session_id)
        .order_by(Message.created_at)
    )
    return list(result.scalars().all())
