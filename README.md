# AI Research Copilot

An agentic research tool that takes a company and a free-form **objective**, runs a multi-step LangGraph workflow to produce a structured report, and provides a grounded follow-up chat interface.

## Features

- **Objective-driven research** — the objective (e.g. "evaluate as acquisition target", "assess as payments partner") shapes every LLM prompt and produces materially different plans and reports
- **LangGraph workflow** with a quality-check loop and automatic revision
- **SSE streaming** — real-time node-by-node progress delivered to the frontend
- **Grounded chat** — follow-up Q&A is anchored to the persisted report; the model says so rather than fabricate when the answer isn't there
- **Persistent sessions** — SQLite (default) or PostgreSQL via SQLAlchemy async

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | FastAPI, LangGraph, LangChain, OpenAI |
| Research | Tavily Search API |
| Database | SQLAlchemy async + SQLite / PostgreSQL |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Testing | pytest, pytest-asyncio |

## Project Structure

```
ai-research-copilot/
├── backend/
│   ├── app/
│   │   ├── graph/          # LangGraph workflow (state, nodes, builder, schemas)
│   │   ├── api/            # FastAPI routers (sessions, workflow SSE, chat, health)
│   │   ├── db/             # SQLAlchemy models, session, init
│   │   ├── services/       # Tavily search + website fetch with retry
│   │   ├── config.py       # pydantic-settings (reads backend/.env)
│   │   └── main.py         # FastAPI app + lifespan
│   ├── tests/
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api/            # API client + TypeScript types
    │   ├── components/     # UI components (ReportView, ChatPanel, etc.)
    │   ├── hooks/          # useRunSession (SSE consumer)
    │   └── pages/          # SessionCreate, SessionDetail
    └── package.json
```

## LangGraph Workflow

```
planner → researcher → analyst → quality_check ──(pass)──→ report_generator → END
                           ↑              └──(fail, revisions left)──┘
```

Each node receives and returns a partial `ResearchState` dict; LangGraph merges them. The quality-check node retries up to `MAX_REVISIONS` times before forcing the report generator.

## Getting Started

### Prerequisites

- Python 3.11+
- Node.js 18+
- OpenAI API key
- Tavily API key

### Backend

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp ../.env.example .env
# Edit .env and set OPENAI_API_KEY and TAVILY_API_KEY

# Start the API server
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend

npm install
npm run dev
```

The frontend dev server runs at `http://localhost:5173` and proxies API calls to port 8000.

### Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `OPENAI_API_KEY` | Yes | — | OpenAI API key |
| `TAVILY_API_KEY` | Yes | — | Tavily search API key |
| `DATABASE_URL` | No | `sqlite:///./research_copilot.db` | SQLAlchemy DB URL |
| `MODEL_NAME` | No | `gpt-4o` | OpenAI model to use |
| `MAX_REVISIONS` | No | `2` | Max quality-check retries |

> **SQLite note:** `db/session.py` auto-converts `sqlite:///` to `sqlite+aiosqlite:///` for async drivers. The LangGraph checkpointer writes to a separate file (`research_copilot_checkpoints.db`).

## Running Tests

```bash
cd backend
pytest tests/
```

Tests inject stub env vars via `conftest.py` and call `build_graph(use_checkpointer=False)` — no database required.

## CLI (no API server needed)

```bash
cd backend
python -m app.graph.run "Stripe" "https://stripe.com" "evaluate as a payments partner"
```

## API Overview

All routes are mounted under `/api`:

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/sessions` | Create a research session |
| `GET` | `/api/sessions` | List all sessions |
| `GET` | `/api/sessions/{id}` | Get session + report |
| `POST` | `/api/sessions/{id}/run` | Run workflow (SSE stream) |
| `POST` | `/api/sessions/{id}/chat` | Send a chat message |
| `GET` | `/api/sessions/{id}/messages` | Get chat history |
