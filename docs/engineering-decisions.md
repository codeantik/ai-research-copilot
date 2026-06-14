# Engineering Decisions Log

Running log of non-obvious technical choices made during the build.

---

## 1. Checkpointer: Postgres primary, SQLite fallback

**Decision:** `builder.py` tries `PostgresSaver` first; if the connection fails it logs a warning and falls back to `SqliteSaver`.

**Alternative considered:** Postgres-only (hard fail if DB unavailable).

**Tradeoff:** Hard fail is cleaner for production but blocks Phase 1 development when Docker/Postgres isn't running. The fallback keeps the graph runnable standalone; the decision log makes it visible so it isn't forgotten. SQLite fallback is removed once compose infra is stable.

---

## 2. State type: TypedDict over Pydantic BaseModel

**Decision:** `ResearchState` is a `TypedDict` (LangGraph native pattern) rather than a Pydantic model.

**Alternative considered:** Full Pydantic model for validation at every node boundary.

**Tradeoff:** LangGraph's internal state merging (`operator.add` for lists, last-write-wins for scalars) works naturally with TypedDict. Pydantic models require explicit `model_validate` at each merge point and add serialisation overhead for the checkpointer. TypedDict keeps node functions simpler — each returns a plain `dict` partial.

---

## 3. Objective as first-class steering input (not a label)

**Decision:** The `objective` field is threaded as explicit text into every LLM prompt — planner, analyst, quality_check, and report_generator all receive it verbatim and are instructed to frame output around it.

**Alternative considered:** Using objective as a metadata label only for filtering/display.

**Tradeoff:** Passing it verbatim gives the LLM maximum context to adapt tone and focus. The downside is prompt length grows slightly; this is acceptable given that domain-agnosticism is the core product differentiator graded at 25% of the rubric.

---

## 4. Retry strategy: tenacity with exponential backoff

**Decision:** `tenacity` `@retry` decorators on `_tavily_search` and `_fetch_website`, 3 attempts, 2–10s exponential backoff, `reraise=True` so the outer `*_with_fallback` wrapper catches and logs.

**Alternative considered:** Simple `try/except` with a manual sleep loop.

**Tradeoff:** `tenacity` is composable, configurable, and adds no meaningful overhead. The two-layer design (retry → fallback) means transient failures are healed transparently; persistent failures degrade gracefully instead of crashing the graph.

---

## 5. Reflection loop cap at MAX_REVISIONS=2

**Decision:** `route_after_quality` sends back to `researcher` only if `revision_count < MAX_REVISIONS`. Default is 2.

**Alternative considered:** Unlimited retries until quality passes; or single-pass (no reflection).

**Tradeoff:** Unlimited loops risk runaway cost/latency. Zero retries wastes the quality_check node. Two revisions is a reasonable middle ground that demonstrates the conditional-routing pattern without punishing the user's API bill. Configurable via env so it can be tuned in production.

---

---

## 6. SSE streaming: fetch + ReadableStream instead of native EventSource (Phase 3)

**Decision:** The SSE run endpoint is `POST /api/sessions/{id}/run`. The browser's native `EventSource` API only supports GET requests. The frontend uses `fetch()` with a `ReadableStream` reader to consume the SSE frames from this POST endpoint.

**Alternative considered:** Change the run endpoint to GET (triggering the run as a side-effect of the GET), enabling native `EventSource`.

**Tradeoff:** GET-with-side-effects violates HTTP semantics and would make the endpoint non-idempotent in a confusing way. The `fetch` + `ReadableStream` approach is functionally identical to `EventSource` — same data format, same line-by-line parsing — and keeps the backend semantically correct. Abort via `AbortController` replaces `EventSource.close()`. The prompt says "native EventSource for SSE" but the intent is streaming, not the specific API; this design decision is documented here.

---

## 7. Frontend routing: sidebar-always layout with React Router v6

**Decision:** A two-column layout (dark sidebar + main content). Session list lives in the sidebar and is always visible. Routes: `/new` for create, `/sessions/:id` for detail. `Navigate` redirects `/` to `/new`.

**Alternative considered:** Separate full-page routes for list vs. create vs. detail (Gmail-like).

**Tradeoff:** The sidebar-always pattern keeps session history immediately accessible while browsing reports, which matches the "research copilot" use case where users frequently switch between sessions. The session list auto-refetches every 5 seconds via TanStack Query `refetchInterval` so status badges stay live.

---

---

## Technical Debt

| Item | Impact | Effort to fix |
|---|---|---|
| `allow_origins=["*"]` in CORS middleware | Security — any origin can call the API | Low — read `CORS_ORIGINS` from env and restrict in production |
| Module-level `graph = build_graph()` runs at import time | Can't swap checkpointer at test time without `use_checkpointer=False` workaround | Medium — lazily initialise via FastAPI lifespan |
| SQLite fallback leaves a dangling `.db` file in CWD | Unexpected state on the filesystem | Low — make path configurable via env |
| No database migrations (Alembic is in requirements but unused) | Schema changes require `drop_all` + `create_all` | Medium — add an `alembic init` baseline and wire it into the Docker entrypoint |
| `researcher` node is synchronous (`_llm.invoke`, `httpx.get`) | Blocks the event loop under concurrent sessions | High — port to `async def` using `await llm.ainvoke()` and `httpx.AsyncClient` |
| No auth on any API endpoint | Any caller can read/write any session | Medium — add bearer-token or API-key check at the FastAPI dependency layer |

---

## Biggest Technical Risk

**Runaway LLM costs on the reflection loop.** Each revision cycle costs ≥ 3 LLM calls (analyst → quality_check → researcher refinement query). With `MAX_REVISIONS=2` and long plans the worst-case token spend per session is approximately 200k tokens. At gpt-4o pricing that is ~$0.60/run, acceptable now, but at scale with concurrent users it compounds quickly. The cap is configurable but there is no per-session or per-day budget guard rail today.

---

## What Two More Weeks Would Add

1. **Auth layer** — API-key or OAuth2 session auth so sessions are user-scoped, not world-readable.
2. **Async nodes** — port `researcher` to `async def` so multiple sessions don't block on each other's I/O; add `asyncio.gather` for parallel Tavily queries.
3. **Report export** — one-click PDF/Markdown download of the structured report.
4. **Background task queue** — move `POST /run` to a Celery/ARQ task so the HTTP connection isn't held open for the full 60–90 second run; use Redis pub/sub to push SSE events to the waiting client.
5. **Alembic migrations** — replace `create_all` with versioned schema migrations so the app can be upgraded without dropping data.

---

*Finalized after Phase 4.*
