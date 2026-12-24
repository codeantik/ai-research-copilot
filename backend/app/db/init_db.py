from sqlalchemy import text

from app.db.models import Base
from app.db.session import async_engine
from app.logging import get_logger

logger = get_logger(__name__)

# One-way additive migrations — each statement is idempotent via savepoint + try/except
_COLUMN_MIGRATIONS = [
    "ALTER TABLE sessions ADD COLUMN persona TEXT",
    "ALTER TABLE sessions ADD COLUMN share_token VARCHAR(64)",
]


async def init_db() -> None:
    async with async_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        for stmt in _COLUMN_MIGRATIONS:
            try:
                # Postgres aborts the whole transaction on error, which would also
                # roll back create_all; the savepoint contains the failure.
                async with conn.begin_nested():
                    await conn.execute(text(stmt))
            except Exception:
                pass  # column already exists
