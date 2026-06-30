from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import update as sa_update

from app.api import chat, compare, health, sessions, workflow
from app.api.sessions import share_router
from app.config import settings
from app.db.init_db import init_db
from app.db.models import Session
from app.db.session import AsyncSessionLocal
from app.graph.builder import build_graph
from app.logging import configure_logging, get_logger

configure_logging()
logger = get_logger(__name__)


def _pg_conn_string() -> str:
    return (
        settings.database_url
        .replace("postgresql+psycopg://", "postgresql://")
        .replace("postgresql+asyncpg://", "postgresql://")
    )


@asynccontextmanager
async def _make_checkpointer():
    """
    Yields an async-compatible LangGraph checkpointer.
    Tries Postgres first; falls back to async SQLite.
    Uses proper async-with so the connection is closed on shutdown.
    """
    try:
        from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
        async with AsyncPostgresSaver.from_conn_string(_pg_conn_string()) as cp:
            await cp.setup()
            logger.info("checkpointer", backend="postgres")
            yield cp
            return
    except Exception as exc:
        logger.warning("postgres_checkpointer_failed", error=str(exc), fallback="sqlite")

    from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver
    async with AsyncSqliteSaver.from_conn_string("research_copilot_checkpoints.db") as cp:
        await cp.setup()
        logger.info("checkpointer", backend="sqlite")
        yield cp


async def _reset_orphaned_sessions() -> None:
    """
    Reset sessions whose status is still 'running' from a previous crashed backend.
    Without this the Re-run button stays disabled forever for those sessions.
    """
    try:
        async with AsyncSessionLocal() as db:
            await db.execute(
                sa_update(Session)
                .where(Session.status == "running")
                .values(status="failed")
            )
            await db.commit()
            logger.info("orphaned_sessions_reset")
    except Exception as exc:
        # Non-fatal: log and continue startup — stale sessions can be re-run manually.
        logger.warning("orphaned_sessions_reset_failed", error=str(exc))


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    logger.info("startup: initialising database tables")
    await init_db()
    await _reset_orphaned_sessions()

    async with _make_checkpointer() as checkpointer:
        logger.info("startup: building graph")
        app.state.graph = build_graph(checkpointer=checkpointer)
        logger.info("startup complete")
        yield

    logger.info("shutdown")


app = FastAPI(
    title="AI Research Copilot",
    description="Multi-step AI research workflow powered by LangGraph",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    logger.info("request", method=request.method, path=request.url.path)
    response = await call_next(request)
    logger.info("response", status=response.status_code, path=request.url.path)
    return response


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.error("unhandled_exception", path=request.url.path, error=str(exc))
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )


app.include_router(health.router, prefix="/api")
app.include_router(sessions.router, prefix="/api")
app.include_router(share_router, prefix="/api")
app.include_router(workflow.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(compare.router, prefix="/api")
