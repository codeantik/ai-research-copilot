# AI Research Copilot

A production-grade, **objective-driven** AI research tool. Give it a company and a free-form goal — "evaluate as an acquisition target", "prepare for a partnership call", "assess as a vendor" — and it runs a multi-step LangGraph workflow that produces a structured briefing with real sources, plus a grounded follow-up chat interface. The objective isn't a label; it steers every LLM prompt so a partnership report and an acquisition report are materially different documents.

---

## How it works

1. **Start a research session.** Enter a company name, its website and the decision you’re preparing for. For example, “Prepare for a partnership call. Where do our customers overlap, and what should I ask about integrations?”
2. **Follow the research live.** The planner turns your objective into search queries. The researcher reads the company website and searches the web through Tavily. The progress timeline updates as each stage runs.
3. **Check the evidence.** The analyst organizes the findings around your objective. If the quality check finds gaps, the researcher uses that feedback for another search. The workflow writes a report when the check passes or the revision limit is reached, so review any remaining unknowns.
4. **Use the briefing.** Check the citations, review suggested questions and ask follow-up questions in chat. You can export the report as Markdown or PDF, create a public read-only link, or compare two or three completed sessions side by side.

## Architecture

```
┌─────────────┐          ┌──────────────────────────────────────────────────┐
│   Browser   │◄──SSE────│                  FastAPI (port 8000)             │
│  React/Vite │──REST───►│  /api/sessions  /api/sessions/:id/run  /api/chat │
└─────────────┘          └───────────────────────┬──────────────────────────┘
                                                  │ invoke / astream_events
                                    ┌─────────────▼──────────────┐
                                    │    LangGraph Workflow       │
                                    │                             │
                                    │  planner ──► researcher     │
                                    │      ▲           │          │
                                    │      │       analyst        │
                                    │      │           │          │
                                    │      │     quality_check    │
                                    │      │    /           \     │
                                    │      └─(fail)      (pass)   │
                                    │               report_gen    │
                                    └────────────────────────────-┘
                                                  │
                                    ┌─────────────▼──────────────┐
                                    │  PostgreSQL (+ checkpointer)│
                                    │  Sessions · Messages · State│
                                    └────────────────────────────-┘
```

### LangGraph workflow

```mermaid
flowchart LR
    A([planner]) --> B([researcher])
    B --> C([analyst])
    C --> D([quality_check])
    D -- "pass OR max_revisions" --> E([report_generator])
    D -- "fail + revisions left" --> B
    E --> F([END])
```

Each node receives the full `ResearchState` and returns a partial dict; LangGraph merges them. The objective text is passed verbatim into every node prompt so the graph is fully domain-agnostic.

---

## Quick Start — Docker (recommended)

**Prerequisites:** Docker Desktop, an OpenAI key, a Tavily key.

```bash
# 1. Clone and enter the repo
git clone <repo-url> && cd ai-research-copilot

# 2. Create your .env from the example
cp backend/.env.example .env
#    → edit .env: set OPENAI_API_KEY and TAVILY_API_KEY

# 3. Start everything
docker compose up --build

# 4. Open the app
open http://localhost:3000        # frontend
# API health check
curl http://localhost:8000/api/health
```

That's it. The compose file starts PostgreSQL, waits for it to be healthy, then starts the API and frontend.

---

## Local Development (no Docker)

### Backend

```bash
cd backend

pip install -r requirements.txt

# Configure
cp .env.example .env
# Edit .env: set OPENAI_API_KEY, TAVILY_API_KEY
# DATABASE_URL defaults to SQLite — no extra setup needed

uvicorn app.main:app --env-file .env --reload --port 8000
```

### Frontend

```bash
cd frontend

npm install
npm run dev       # → http://localhost:5173  (proxies /api to port 8000)
```

### Tests

```bash
cd backend
pytest tests/ -v
```

Tests inject stub env vars via `conftest.py` and compile the graph without a checkpointer — no database required.

### CLI (graph only, no API)

```bash
cd backend
python -m app.graph.run "Stripe" "https://stripe.com" "evaluate as a payments partner"
```

---

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `OPENAI_API_KEY` | **Yes** | — | OpenAI API key |
| `TAVILY_API_KEY` | **Yes** | — | Tavily search API key |
| `DATABASE_URL` | No | `sqlite+aiosqlite:///./research_copilot.db` | SQLAlchemy async URL |
| `MODEL_NAME` | No | `gpt-4o` | OpenAI model (swappable) |
| `MAX_REVISIONS` | No | `2` | Quality-check retry cap |
| `POSTGRES_USER` | Compose only | `copilot` | Postgres user (docker-compose) |
| `POSTGRES_PASSWORD` | Compose only | `copilot` | Postgres password (docker-compose) |
| `POSTGRES_DB` | Compose only | `research_copilot` | Postgres database (docker-compose) |

> **SQLite note:** `db/session.py` auto-converts `sqlite:///` → `sqlite+aiosqlite:///` for the async driver. The LangGraph SQLite checkpointer writes to a separate file (`research_copilot_checkpoints.db`).

---

### Optional LangSmith tracing

Create an API key in your [LangSmith](https://smith.langchain.com/) workspace. Traces can include research objectives, prompts, model responses and chat messages. Enable tracing only for data you can share with that workspace.

Uncomment the LangSmith block in your chosen `.env` file or set these variables directly on the backend. Keep the key out of Git and the frontend.

| Variable | Value |
|---|---|
| `LANGSMITH_TRACING` | `true` |
| `LANGSMITH_API_KEY` | Your LangSmith API key |
| `LANGSMITH_PROJECT` | `ai-research-copilot` or your preferred project name |
| `LANGSMITH_ENDPOINT` | `https://api.smith.langchain.com` for US workspaces or `https://eu.api.smith.langchain.com` for EU workspaces |

- **Render** — Open the backend web service’s **Environment** page, add the variables, save and redeploy.
- **Docker Compose** — Edit the repository root `.env`, then run `docker compose up -d api` from the root.
- **Local API** — Edit `backend/.env` and restart Uvicorn from `backend/` with the `--env-file .env` command above. This loads the variables into the process so LangSmith can read them.

Start a new research session and open the configured project in LangSmith. Look for a new run with steps such as `planner` and `researcher`. If no run appears, check the backend logs, workspace region and project name. See the [LangSmith tracing guide](https://docs.langchain.com/langsmith/trace-with-langchain).

## API Reference

All routes under `/api`:

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/sessions` | Create session (`company_name`, `website`, `objective`) |
| `GET` | `/api/sessions` | List sessions |
| `GET` | `/api/sessions/{id}` | Session detail + stored report |
| `POST` | `/api/sessions/{id}/run` | **SSE stream** — run workflow, emits node events |
| `POST` | `/api/sessions/{id}/chat` | Grounded chat over the report |
| `GET` | `/api/sessions/{id}/messages` | Chat history |

---

## Project Structure

```
ai-research-copilot/
├── backend/
│   ├── app/
│   │   ├── graph/          # LangGraph: state, nodes, builder, schemas, CLI runner
│   │   ├── api/            # FastAPI routers: sessions, workflow SSE, chat, health
│   │   ├── db/             # SQLAlchemy async models, session factory, init
│   │   ├── services/       # Tavily search + website fetch with tenacity retry
│   │   ├── config.py       # pydantic-settings (reads .env)
│   │   └── main.py         # FastAPI app + lifespan
│   ├── tests/
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/            # Typed API client + TypeScript types
│   │   ├── components/     # ReportView, ChatPanel, ProgressTimeline, Layout, Sidebar
│   │   ├── hooks/          # useRunSession (SSE / fetch ReadableStream consumer)
│   │   └── pages/          # SessionCreate, SessionDetail
│   ├── nginx.conf
│   └── Dockerfile
├── docs/
│   ├── architecture.md
│   ├── engineering-decisions.md
│   └── product-improvements.md
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Docs

- [`docs/architecture.md`](docs/architecture.md) — deep-dive on components, data flow, streaming, checkpointing
- [`docs/engineering-decisions.md`](docs/engineering-decisions.md) — non-obvious choices, tradeoffs, tech debt
- [`docs/product-improvements.md`](docs/product-improvements.md) — weaknesses, roadmap, business positioning
