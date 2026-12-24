# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Signal** (repo: ai-research-copilot) — given a company + free-form **objective**, runs a multi-step LangGraph research workflow and returns a structured report, plus a grounded follow-up chat interface. The objective is a first-class input threaded through every LLM prompt (not a label); a "partnership" objective and an "acquisition" objective produce materially different plans and reports.

## Commands

All backend commands run from `backend/`:

```bash
# Start the API server (reads backend/.env for secrets)
uvicorn app.main:app --reload --port 8000

# Run tests (conftest.py injects stub env vars automatically)
pytest tests/

# Run a single test
pytest tests/test_graph.py::test_happy_path -v

# Standalone CLI to test the graph without the API
python -m app.graph.run "Stripe" "https://stripe.com" "evaluate as a payments partner"
```

The frontend (Phase 3, not yet built) will live in `frontend/` and run via `npm run dev`.

## Architecture

### LangGraph Workflow (`backend/app/graph/`)

The centerpiece. A `StateGraph` over `ResearchState` (TypedDict) with five sequential nodes and one conditional edge:

```
planner → researcher → analyst → quality_check ──(pass/max_revisions)──→ report_generator → END
                           ↑                  └──(fail, revision_count < MAX_REVISIONS)──┘
```

- **`state.py`** — `ResearchState` TypedDict: all fields are optional (`total=False`) so nodes return partial dicts and LangGraph merges them.
- **`nodes.py`** — all five node functions + `route_after_quality`. The `_llm` singleton is module-level; `report_generator` uses `llm.with_structured_output(ReportSchema)`.
- **`schemas.py`** — `ReportSchema` (Pydantic) defines the mandated report sections. `suggested_discovery_questions` and `suggested_outreach_strategy` are explicitly objective-tailored.
- **`builder.py`** — `build_graph(use_checkpointer=True)` compiles the graph. Tries `PostgresSaver` first, falls back to `SqliteSaver`. Module-level `graph = build_graph()` is the singleton used by the API (imported in `main.py`).
- **`run.py`** — CLI entrypoint; `python -m app.graph.run`.

### FastAPI Backend (`backend/app/`)

- **`main.py`** — FastAPI app with lifespan (DB init + graph attach to `app.state.graph`), CORS middleware, request logging, global exception handler. The graph singleton from `builder.py` is attached once at startup.
- **`config.py`** — `pydantic-settings` `Settings` class; reads `backend/.env`. Required: `OPENAI_API_KEY`, `TAVILY_API_KEY`. Optional with defaults: `DATABASE_URL`, `MODEL_NAME`, `MAX_REVISIONS`.
- **`db/`** — SQLAlchemy async setup. `models.py` has `Session` and `Message` ORM models. `session.py` auto-converts sync DB URLs to async drivers (`postgresql+psycopg://` → `postgresql+psycopg_async://`, `sqlite:///` → `sqlite+aiosqlite:///`). `init_db.py` runs `create_all` at startup.
- **`api/`** — Four routers all mounted under `/api`: `health`, `sessions` (CRUD), `workflow` (SSE run), `chat`.
- **`services/research.py`** — Tavily search + website fetch, each with `tenacity` retry (3 attempts, exponential backoff). Failures are logged to `state["errors"]` and the run continues with partial data.

### SSE Streaming (`api/workflow.py`)

`POST /api/sessions/{id}/run` returns a `StreamingResponse` with `media_type="text/event-stream"`. Inside the async generator, it calls `graph.astream_events(input, config, version="v2")` and filters events where `metadata["langgraph_node"]` or `event["name"]` is in `_NODE_NAMES`. Emits `{"node", "status", "message"}` JSON per SSE frame. The final report is captured from the `report_generator` node's `on_chain_end` output and persisted in a fresh `AsyncSessionLocal()` session (the request's DI session may be closed by the time streaming finishes).

### Chat (`api/chat.py`)

Does **not** re-run the graph. Loads the persisted `session.report` JSON as a system prompt, replays message history as `HumanMessage`/`AIMessage`, calls `_chat_llm.ainvoke()` once, and stores both turns. If the answer isn't in the report, the system prompt instructs the model to say so rather than fabricate.

## Key Constraints

- **`DATABASE_URL` for SQLite** must use `sqlite+aiosqlite:///` (async driver). If you set `sqlite:///`, `db/session.py` converts it automatically, but the LangGraph SQLite checkpointer still writes to a separate file (`research_copilot_checkpoints.db`) using the sync driver — these are different files.
- **Tests** use `conftest.py` to inject stub env vars before any app module loads; tests call `build_graph(use_checkpointer=False)` to avoid any DB dependency.
- **The module-level `graph = build_graph()`** in `builder.py` runs at import time. It tries Postgres (expects `database_url` pointing to Postgres), falls back to SQLite. Changing `DATABASE_URL` after the process starts has no effect on the checkpointer.
- All non-obvious technical choices are documented in `docs/engineering-decisions.md`.
