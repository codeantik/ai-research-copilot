# Architecture

## Component Map

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Browser (React 18 + Vite + TypeScript + Tailwind + TanStack Query)       │
│  Pages: SessionCreate · SessionDetail                                     │
│  Components: ProgressTimeline · ReportView · ChatPanel · Sidebar         │
│  Hooks: useRunSession (fetch + ReadableStream SSE consumer)               │
└──────────────────────┬───────────────────────────────────────────────────┘
                       │ HTTP REST / SSE (text/event-stream)
                       ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  FastAPI  (Python 3.11 · Uvicorn · Pydantic v2 · pydantic-settings)      │
│  Routers: /api/health · /api/sessions · /api/sessions/:id/run (SSE)      │
│           /api/sessions/:id/chat · /api/sessions/:id/messages            │
│  Middleware: CORS · request logging · global exception handler            │
└──────────┬───────────────────────────────────────────────────────────────┘
           │ invoke / astream_events          │ SQLAlchemy async
           ▼                                  ▼
┌──────────────────────┐          ┌───────────────────────────────────────┐
│  LangGraph Workflow  │          │  PostgreSQL  (or SQLite for local dev) │
│  StateGraph over     │          │  Tables: sessions · messages          │
│  ResearchState       │          │  LangGraph checkpoints table          │
└──────────────────────┘          └───────────────────────────────────────┘
           │ Tavily + OpenAI
           ▼
   External APIs (search, LLM)
```

---

## Data Flow

### Run workflow

1. `POST /api/sessions` — creates a `Session` row (status=`pending`), returns `session_id`.
2. `POST /api/sessions/{id}/run` — opens an SSE response; kicks off `graph.astream_events()`.
3. The graph runs five nodes sequentially; each node emits start/done events caught by the SSE generator and forwarded as `data: {node, status, message}\n\n` frames.
4. On `report_generator` completion the structured `ReportSchema` is serialised to JSON and persisted to `sessions.report`.
5. The SSE stream ends with a `complete` event.

### Chat

1. `POST /api/sessions/{id}/chat` — loads `session.report` from DB as the LLM system prompt.
2. Replays chat history as `HumanMessage`/`AIMessage` pairs.
3. Calls `_chat_llm.ainvoke()` once; stores both the user turn and the assistant turn in `messages`.
4. The system prompt instructs the model to admit ignorance rather than fabricate when the answer isn't in the report.

---

## LangGraph Graph — Nodes & Edges

```mermaid
flowchart TD
    START --> planner
    planner -->|plan: list[str]| researcher
    researcher -->|raw_research: list[dict]| analyst
    analyst -->|analysis: dict| quality_check

    quality_check -->|quality_passed=true\nOR revision_count≥MAX_REVISIONS| report_generator
    quality_check -->|quality_passed=false\nAND revision_count<MAX_REVISIONS| researcher

    report_generator --> END
```

### Node responsibilities

| Node | Input consumed | Output written | LLM call |
|---|---|---|---|
| `planner` | `company_name`, `website`, `objective` | `plan` | Yes — produces JSON array of search aspects |
| `researcher` | `plan`, `quality_feedback` (on retry) | `raw_research`, `errors` | No — calls Tavily + httpx |
| `analyst` | `raw_research`, `objective` | `analysis` | Yes — synthesises per-section insights |
| `quality_check` | `analysis`, `objective`, `raw_research` | `quality_passed`, `quality_feedback`, `revision_count` | Yes — structured pass/fail JSON |
| `report_generator` | `analysis`, `raw_research`, `objective` | `report`, `sources` | Yes — `llm.with_structured_output(ReportSchema)` |

### Conditional routing

`route_after_quality` (called as the edge function after `quality_check`):

```python
if state["quality_passed"] or state["revision_count"] >= settings.max_revisions:
    return "report_generator"
return "researcher"   # reflection loop — researcher re-runs with quality_feedback in state
```

---

## How the Objective Steers the Pipeline

The `objective` field is a free-form string (e.g. `"evaluate as an acquisition target"`). It is:

- Passed verbatim into the **planner** prompt → produces different search queries per objective.
- Passed into the **analyst** prompt → sections are framed around what matters for that objective.
- Passed into the **quality_check** prompt → completeness is judged against the objective.
- Passed into the **report_generator** prompt → Discovery Questions and Outreach Strategy are objective-tailored.

Nothing is hardcoded by domain. A "payments partner" objective and a "competitive threat" objective go through identical code paths but produce structurally different reports because every LLM prompt surfaces the objective as the primary framing constraint.

---

## Persistence & Checkpointer Design

Two persistence layers share the same Postgres instance:

| Layer | Tables | Purpose |
|---|---|---|
| SQLAlchemy | `sessions`, `messages` | Application state: session metadata, chat turns, final report JSON |
| LangGraph checkpointer | `checkpoints`, `checkpoint_blobs`, `checkpoint_writes` | Graph state at each node boundary — enables resume on crash |

The `build_graph()` function in `builder.py` tries `PostgresSaver` first; on connection failure it falls back to `SqliteSaver` (`research_copilot_checkpoints.db`) so the graph remains runnable without Docker. The fallback is visible in the startup log.

Checkpointer key = `session_id` (used as `thread_id` in LangGraph config). An interrupted run can resume from the last completed node by re-invoking `graph.invoke(None, config={"configurable": {"thread_id": session_id}})`.

---

## Streaming Design

`POST /api/sessions/{id}/run` returns `StreamingResponse(media_type="text/event-stream")`. Inside the async generator:

```
graph.astream_events(input, config, version="v2")
  → filter events where metadata["langgraph_node"] in NODE_NAMES
  → emit SSE frame: data: {"node": "...", "status": "running|done", "message": "..."}\n\n
```

The browser uses `fetch()` + `ReadableStream` (not native `EventSource`) because the endpoint is `POST`. The frontend hook (`useRunSession.ts`) reads the stream line-by-line, parses each `data:` line as JSON, and updates the `ProgressTimeline` component. An `AbortController` closes the stream when the component unmounts.

The final report is captured from the `report_generator`'s `on_chain_end` event and written to the DB in a fresh `AsyncSessionLocal()` session (independent of the request's DI session which may be closed by the time streaming finishes).

---

## Sequence Diagrams

### Run workflow

```
Browser          FastAPI          LangGraph        OpenAI/Tavily     PostgreSQL
  │                │                  │                  │               │
  │ POST /sessions │                  │                  │               │
  │───────────────►│                  │                  │               │
  │◄──session_id───│                  │                  │               │
  │                │                  │                  │               │
  │ POST /run (SSE)│                  │                  │               │
  │───────────────►│ astream_events() │                  │               │
  │                │─────────────────►│                  │               │
  │◄─ node:planner─│◄─on_chain_start──│ invoke(LLM)─────►│               │
  │                │                  │◄────────────────-│               │
  │◄─ node:planner─│◄─on_chain_end────│                  │               │
  │  done          │                  │                  │               │
  │◄─ node:researc-│◄─on_chain_start──│ Tavily search───►│               │
  │  her running   │                  │◄────────────────-│               │
  │                │                  │ [analyst, quality_check, report_gen ...]
  │                │                  │                  │               │
  │                │◄─ complete ───────│                  │               │
  │                │ persist report   │                  │───────────────►│
  │◄─ data:complete│                  │                  │               │
  │  (SSE end)     │                  │                  │               │
```

### Chat

```
Browser          FastAPI          PostgreSQL        OpenAI
  │                │                  │               │
  │ POST /chat     │                  │               │
  │───────────────►│                  │               │
  │                │ load session     │               │
  │                │─────────────────►│               │
  │                │◄─ report JSON ───│               │
  │                │ load messages    │               │
  │                │─────────────────►│               │
  │                │◄─ history ───────│               │
  │                │ ainvoke(LLM)─────────────────────►│
  │                │◄─ reply ─────────────────────────│
  │                │ persist turns    │               │
  │                │─────────────────►│               │
  │◄─ reply JSON───│                  │               │
```
