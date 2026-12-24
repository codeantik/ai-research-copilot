from contextlib import AsyncExitStack, asynccontextmanager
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
    async with AsyncExitStack() as stack:
        try:
            from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
            cp = await stack.enter_async_context(AsyncPostgresSaver.from_conn_string(_pg_conn_string()))
            await cp.setup()
            logger.info("checkpointer", backend="postgres")
        except Exception as exc:
            logger.warning("postgres_checkpointer_failed", error=str(exc), fallback="sqlite")
            from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver
            cp = await stack.enter_async_context(
                AsyncSqliteSaver.from_conn_string("research_copilot_checkpoints.db")
            )
            await cp.setup()
            logger.info("checkpointer", backend="sqlite")
        # Outside the try: an error raised while the app runs must not trigger the fallback.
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

@app.middleware("http")
async def log_requests(request: Request, call_next):
    logger.info("request", method=request.method, path=request.url.path)
    try:
        response = await call_next(request)
    except Exception as exc:
        logger.error("unhandled_exception", path=request.url.path, error=str(exc))
        response = JSONResponse(status_code=500, content={"detail": "Internal server error"})
    logger.info("response", status=response.status_code, path=request.url.path)
    return response


# Added last so it wraps log_requests: 500s need CORS headers too, or a
# cross-origin frontend only sees "Failed to fetch".
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(health.router, prefix="/api")
app.include_router(sessions.router, prefix="/api")
app.include_router(share_router, prefix="/api")
app.include_router(workflow.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(compare.router, prefix="/api")
