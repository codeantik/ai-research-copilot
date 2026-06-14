"""Set required env vars before any app module is imported."""
import os

os.environ.setdefault("OPENAI_API_KEY", "sk-test-placeholder")
os.environ.setdefault("TAVILY_API_KEY", "tvly-test-placeholder")
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_research.db")
os.environ.setdefault("MODEL_NAME", "gpt-4o")
os.environ.setdefault("MAX_REVISIONS", "2")
