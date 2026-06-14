# Claude Code Build Prompt — Generic AI Research Copilot (ZyLabs Assignment)

> Paste into Claude Code at the root of an empty repo. Run it **phase by phase** (build → verify → next). Each phase ends with a checkpoint to confirm before continuing.

---

## Context & Role

You are building a **production-grade, general-purpose AI Research Copilot**. Given a company and a user-defined **objective**, it runs a multi-step research workflow and produces a structured, grounded briefing, plus a follow-up chat to interrogate the report.

The product is **domain-agnostic**: the user's free-form objective (e.g. "evaluate as an acquisition target," "prepare for a partnership call," "assess as a vendor," "research before a sales meeting") steers _what_ the research focuses on and _how_ the analysis is framed. The pipeline itself makes no assumptions about the use case. The objective is a first-class steering input threaded through every node — not a label.

Graded on: LangGraph design (25%), Backend (20%), Frontend (15%), AI Engineering (15%), Product/Business docs (15%), Production Readiness (10%). **The LangGraph workflow is the centerpiece — a single LLM call wrapped in an API is an automatic fail.** Invest there.

Build in the phase order below. After each phase, run it and show me it works before moving on. Keep a running `engineering-decisions.md` log: each non-obvious choice (checkpointer, SSE vs WebSocket, reflection-loop cap, objective-steering design) gets a short entry — decision, alternative considered, tradeoff.

## Mandatory Stack

- **Frontend:** React + Vite + TypeScript, Tailwind CSS, TanStack Query, native EventSource for SSE.
- **Backend:** Python 3.11+, FastAPI, Uvicorn, Pydantic v2, `pydantic-settings` for config.
- **AI Workflow:** LangGraph (Python) — mandatory. `langchain-openai` for the LLM, default `gpt-4o` (swappable via env). Tavily (`tavily-python` / `langchain-community`) for web research.
- **Persistence:** PostgreSQL. LangGraph **Postgres checkpointer** (`langgraph-checkpoint-postgres`) for graph state/recoverability; SQLAlchemy for app tables (sessions, messages). Same Postgres instance, different tables. SQLite fallback (`langgraph-checkpoint-sqlite`) acceptable if compose setup blocks progress — note it in decisions if used.
- **Infra:** Docker + `docker-compose` (api + db + frontend). `.env.example` with every var. **No secrets hardcoded.**

## Repo Structure

```
backend/
  app/
    main.py              # FastAPI app, middleware, exception handlers
    config.py            # pydantic-settings
    db/                  # SQLAlchemy models, session, init
    api/                 # routers: sessions, workflow, chat, health
    graph/               # LangGraph: state, nodes, builder, schemas
    services/            # research tools (tavily, web fetch), report store
    logging.py
  tests/
  Dockerfile
frontend/
  src/
    api/                 # typed API client
    pages/               # SessionCreate, SessionList, SessionDetail
    components/          # ProgressTimeline, ReportView, ChatPanel, states
    hooks/
  Dockerfile
docs/
  architecture.md
  engineering-decisions.md
  product-improvements.md
README.md
docker-compose.yml
.env.example
```

---

## PHASE 1 — LangGraph Workflow (build & verify standalone, no API yet)

Most important phase. Build the graph as a runnable module driven from a CLI entrypoint:
`python -m app.graph.run "Stripe" "https://stripe.com" "evaluate as a potential payments partner"` — so we prove it works before any HTTP.

**Shared state** (`graph/state.py`) — Pydantic/TypedDict carrying:
`session_id, company_name, website, objective, plan (list of research aspects/queries derived from the objective), raw_research (list of {source_url, title, snippet}), analysis (per-section notes), quality_passed (bool), quality_feedback (str), revision_count (int), report (structured), sources (list), errors (list), status (current node)`.

**Nodes:**

1. `planner` — read the **objective** + company and produce a research plan: specific aspects/search queries to investigate. The objective must visibly shape the plan (a partnership objective and an acquisition objective should yield different queries). This is where domain-agnosticism lives — the LLM interprets the objective, nothing is hardcoded.
2. `researcher` — execute the plan: Tavily searches **and** fetch the company website; normalize results into `raw_research`. Every external call wrapped in retry-with-backoff; on repeated failure, log to `errors` and continue with partial data (graceful degradation, never crash the run).
3. `analyst` — synthesize `raw_research` into structured per-section insights, **framed by the objective**. Each insight references its supporting source(s).
4. `quality_check` — evaluate completeness and grounding _relative to the objective_. Set `quality_passed`; on fail, write actionable `quality_feedback` and increment `revision_count`.
5. `report_generator` — produce the final report via **structured output** (`llm.with_structured_output(ReportSchema)`) with inline source attribution.

**Report schema** (`graph/schemas.py`) — Pydantic model with these required sections (mandated by the assignment, kept regardless of objective): Company Overview, Products & Services, Target Customers, Business Signals, Risks & Challenges, Suggested Discovery Questions (list), Suggested Outreach Strategy, **Unknowns** (list — what could not be found; force honesty), Sources (list of {title, url}). The Discovery Questions and Outreach Strategy should be **tailored to the stated objective**, not generic.

**Conditional routing (reflection loop):** after `quality_check`:

- if `quality_passed` OR `revision_count >= MAX_REVISIONS` (default 2) → `report_generator`
- else → back to `researcher`, using `quality_feedback` to refine the plan.
  This one conditional edge satisfies "conditional routing," "quality check," and "intermediate outputs."

**Recoverability:** compile with the Postgres checkpointer keyed by `session_id` (thread_id). An interrupted run must resume from the last completed node on re-invocation. Prove it in a test.

**Streaming:** graph runnable via `astream_events` so node start/finish can be surfaced to the UI.

**Checkpoint:** run the entrypoint on a real company with two _different_ objectives and show me that the plans and reports differ meaningfully (proves objective-steering), each with real sources and a populated Unknowns section. Then write 3 tests: full happy path, search-tool-fails (graceful degradation), checkpoint resume.

---

## PHASE 2 — FastAPI Backend

Wrap the graph in a clean API. Pydantic request/response schemas, dependency-injected DB sessions, structured logging, global exception handler, CORS.

**Endpoints:**

- `POST /api/sessions` — body: company_name, website, objective. Creates a session, returns `session_id`.
- `GET /api/sessions` — list history (id, company, objective, status, created_at).
- `GET /api/sessions/{id}` — detail incl. stored report.
- `POST /api/sessions/{id}/run` — kicks off the workflow, returns an **SSE stream** of `{node, status, message}` events, ending with a `complete` event. Persist the final report.
- `POST /api/sessions/{id}/chat` — follow-up chat. **Does NOT re-run the graph.** Grounded single-call path: load the persisted report as context, answer, store the turn. If out of report scope, say so honestly — never fabricate.
- `GET /api/sessions/{id}/messages` — chat history.
- `GET /api/health` — health check.

Config via `pydantic-settings` (OPENAI_API_KEY, TAVILY_API_KEY, DATABASE_URL, MODEL_NAME, MAX_REVISIONS). Request-logging middleware, clean JSON error responses, no secret leakage in logs.

**Checkpoint:** full flow via curl — create, run (show streamed events), fetch report, chat, get a grounded answer.

---

## PHASE 3 — React Frontend

Functional, clean, responsive. Don't over-design; nail the required states.

- **Session Create** — form (company, website, **objective** as a prominent free-text field with a few example-objective hints) + validation.
- **Session History** — list/sidebar of past sessions with status badges and their objective shown.
- **Session Detail** — three regions:
  - **Workflow Progress UI**: live timeline of nodes (Planner → Research → Analysis → Quality Check → Report) updating from SSE, per-node status (pending/running/done/failed). Show the reflection loop if research re-runs.
  - **Report View**: structured report rendered section by section, clickable Sources, a visually distinct Unknowns block.
  - **Follow-Up Chat**: chat panel over the completed report.
- Explicit **loading, error, empty** states on every fetch. Fully responsive.

TanStack Query for REST, native `EventSource` for the run stream, typed API client mirroring backend schemas.

**Checkpoint:** end-to-end in the browser — create with an objective, watch live progress, read the report, chat with it.

---

## PHASE 4 — Production Readiness & Docs

- `docker-compose.yml` brings up db + api + frontend in one command. Complete `.env.example`. Dockerfiles for api and frontend.
- **README**: what it is, architecture diagram (mermaid/ASCII), <5-step setup, env vars, run + test instructions.
- **architecture.md**: components, data flow, graph diagram (nodes + conditional edges), how the objective steers the pipeline, persistence/checkpointer design, streaming design, a sequence diagram (run + chat).
- **engineering-decisions.md**: finalize from the running log — 3 major decisions with alternatives + tradeoffs, top technical-debt items, biggest technical risk, what 2 more weeks would add.
- **product-improvements.md** (max 2 pages): 5+ weaknesses; top 3 improvements next; who buys / who uses / why they pay (frame around the generic, objective-driven positioning and the verticals it unlocks); success metrics; 4-week AI roadmap; biggest cost/scaling/reliability risks; one feature to remove (why); one to add (why); 90-day roadmap; what you'd change first if you owned it.

**Checkpoint:** `docker-compose up` works from a clean clone using only `.env.example` as a guide.

---

## Global Constraints

- Type hints everywhere (Python), TypeScript strict mode (frontend).
- No hardcoded secrets, models, or URLs — all via config/env.
- Every external call (LLM, search, fetch) has timeout + retry + graceful failure.
- Meaningful logging at node boundaries and API edges.
- Small, logical commits; clear message per phase.
- If a requirement is ambiguous, make a reasonable production choice and note it in `engineering-decisions.md` rather than stopping.

Start with Phase 1. Before writing code, show me your plan and the file tree you intend to create, then proceed.
