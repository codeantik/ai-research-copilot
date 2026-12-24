"""Set required env vars before any app module is imported."""
import os
import tempfile

os.environ.setdefault("OPENAI_API_KEY", "sk-test-placeholder")
os.environ.setdefault("TAVILY_API_KEY", "tvly-test-placeholder")
# Always overridden: the tests write rows, so they must never use a real DATABASE_URL.
os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", f"sqlite:///{tempfile.mkdtemp()}/test_research.db"
)
os.environ.setdefault("MODEL_NAME", "gpt-4o")
os.environ.setdefault("MAX_REVISIONS", "2")
