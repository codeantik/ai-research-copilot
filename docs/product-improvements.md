# Product Improvements

## 1. Weaknesses

1. **No authentication.** Any caller with the API URL can read, run, and chat with any session. The product is unusable in a shared or multi-tenant setting without an auth layer.
2. **Synchronous graph nodes block the event loop.** The `researcher` node calls Tavily and `httpx.get` synchronously inside an async FastAPI process, starving concurrent requests. At more than ~3 simultaneous sessions latency degrades sharply.
3. **No budget guardrail.** Each quality-check loop can consume 100–200k tokens. There is no per-session or per-user cap, so a pathological input (or a bug that forces max revisions) silently incurs unbounded API cost.
4. **Report quality is opaque to the user.** The quality-check loop runs internally; the user has no visibility into whether the report passed on the first attempt or needed two retries, or what the reviewer said. That feedback is valuable signal.
5. **No export.** Research reports are locked in the app. Users in the real workflows this targets (sales, M&A, partnerships) need a PDF or Markdown they can paste into a deck or share with colleagues.
6. **Chat is stateless across sessions.** Follow-up questions are answered from the current report only. Users who want to compare two companies must context-switch manually; there's no cross-session memory.
7. **Sources are unverified.** Tavily returns snippet-level extracts; the final report cites URLs the LLM has never fully read. There is no deduplication, freshness check, or authority signal on sources.

---

## 2. Top 3 Improvements for Next Iteration

### 2.1 — Async researcher + parallel search queries *(effort: medium, impact: high)*

Port the `researcher` node to `async def`, replace `httpx.get` with `httpx.AsyncClient`, and run all Tavily queries concurrently with `asyncio.gather`. This cuts per-session latency by ~60% (serial queries become a single parallel burst) and unblocks the FastAPI event loop for concurrent users. No change to the graph topology or any other node.

### 2.2 — Per-user auth + session ownership *(effort: medium, impact: critical for monetisation)*

Add a lightweight API-key layer (FastAPI dependency, key stored hashed in Postgres). Each session is owned by the creating key. This is the minimum viable multi-tenant boundary and the prerequisite for any billing model or team sharing feature.

### 2.3 — PDF/Markdown report export *(effort: low, impact: high for adoption)*

Add `GET /api/sessions/{id}/report.pdf` and `/report.md` endpoints. The structured `ReportSchema` maps cleanly to a Markdown template; `weasyprint` or `reportlab` can render it to PDF in under a second. This removes the biggest friction point for users who want to share findings — currently they must screenshot or manually copy text.

---

## 3. Who Buys / Who Uses / Why They Pay

**The product is domain-agnostic by design.** The objective field is the unlock: the same codebase serves radically different buyer personas without code changes.

| Persona | Objective example | Willingness to pay |
|---|---|---|
| **Sales teams (enterprise SaaS)** | "Research before a first call with ACME Corp" | High — saves 2–3 hours per account; AEs do 10+ calls/week |
| **Corp dev / M&A analysts** | "Evaluate as an acquisition target in the DevTools space" | Very high — due diligence prep is currently outsourced to expensive analysts |
| **Partnership managers** | "Assess as a technology partner for our marketplace" | Medium — replaces ad-hoc Googling; fits existing partner-vetting workflows |
| **Procurement / vendor teams** | "Assess as a vendor for cloud infrastructure" | Medium — compliance and risk teams currently use manual checklists |
| **VCs / investors** | "Competitive landscape — who is competing with our portfolio company?" | High — deal velocity matters; faster desk research = more deals reviewed |

**Why they pay:** The objective-steered report eliminates the 2–4 hour "pre-meeting research" task. The grounded chat turns a static document into an interactive analyst. The Unknowns section is a differentiator — it builds trust by being honest about gaps rather than hallucinating confidence.

**Positioning:** "The research brief that actually fits your goal" — not generic company profiles, but purpose-built intelligence anchored to the user's specific question.

---

## 4. Success Metrics

| Metric | Target (6 months) |
|---|---|
| Sessions run per user per week | ≥ 5 (signals habit formation) |
| Report generation P90 latency | < 90 seconds |
| Quality-check pass rate on first attempt | > 70% |
| Chat engagement rate (sessions with ≥ 1 chat turn) | > 40% |
| User-reported report usefulness (CSAT) | ≥ 4/5 |
| Cost per session (LLM + Tavily) | < $0.80 |

---

## 5. 4-Week AI Roadmap

**Week 1 — Speed & reliability**
Async researcher node, parallel Tavily queries, `asyncio.gather`. Add a per-session token-usage counter logged to `sessions` table. Introduce a `RESEARCHER_TIMEOUT_S` env var.

**Week 2 — Quality visibility**
Surface the quality-check verdict and feedback in the `ProgressTimeline` UI. Show "Research refined (attempt 2 of 2)" if the loop triggered. Add a "Sources confidence" badge (number of unique domains cited).

**Week 3 — Structured output hardening**
Add a JSON-schema validator step after `report_generator` that checks all required fields are non-empty before persisting. If the structured-output call produces a malformed schema, fall back to a prompt-based repair pass rather than returning a broken report.

**Week 4 — Export + sharing**
`GET /api/sessions/{id}/report.md` and `/report.pdf` endpoints. Shareable read-only link (public session view, no auth required) so users can forward a URL to colleagues without needing app accounts.

---

## 6. Biggest Cost / Scaling / Reliability Risks

**Cost:** `gpt-4o` is used for all 5 LLM calls including the quality-check loop. A session with 2 revision cycles can reach ~$1.00 in model costs. At 1,000 sessions/day that is $1,000/day in LLM spend alone, with no budget guard. **Fix:** route `planner` and `quality_check` to `gpt-4o-mini` (same structured-output support, ~20x cheaper); only `report_generator` needs gpt-4o quality.

**Scaling:** The synchronous researcher node creates a thread-blocking bottleneck per LangGraph invocation. The module-level graph singleton is not thread-safe for concurrent `astream_events` calls without careful checkpointer connection management under Postgres. **Fix:** async nodes + a connection pool (`asyncpg`) for the checkpointer.

**Reliability:** Tavily free tier rate-limits at 1,000 calls/month. In production each session consumes 6–10 searches; the free tier is exhausted in ~120 sessions. There is no fallback search provider. **Fix:** add a secondary search provider (e.g. Brave Search API) as a fallback, mirroring the pattern already used for the Postgres/SQLite checkpointer.

---

## 7. One Feature to Remove

**The SQLite fallback checkpointer.** It silently writes a second database file (`research_copilot_checkpoints.db`) to the CWD, creates confusion about where state lives, and produces a false sense of recoverability (SQLite checkpoints are not safe under concurrent processes). In production, Postgres is always available. The fallback was useful during Phase 1 development; it should not ship. Removing it forces a clean Postgres dependency and simplifies `builder.py` by ~20 lines.

---

## 8. One Feature to Add

**Multi-company comparison report.** Let the user select 2–3 sessions and generate a side-by-side matrix that highlights differences in the same report sections (e.g. "compare Stripe, Adyen, and Braintree as potential payments partners"). This reuses the existing `ReportSchema`, requires only a new `comparison_generator` node and a `POST /api/compare` endpoint, and addresses the #1 use case that the current product doesn't serve (competitive analysis / shortlist evaluation). It is a 1-week add that dramatically expands the addressable workflows.

---

## 9. 90-Day Roadmap

| Weeks | Theme | Key deliverables |
|---|---|---|
| 1–2 | **Foundation hardening** | Auth (API keys), async nodes, token budget guard, Alembic migrations |
| 3–4 | **Quality & UX** | Quality-check visibility in UI, source confidence badges, export (MD + PDF) |
| 5–6 | **Cost optimisation** | Route cheap nodes to gpt-4o-mini; Tavily fallback provider; cost-per-session dashboard |
| 7–8 | **Growth surface** | Shareable read-only report links; team workspaces (shared session history) |
| 9–10 | **Intelligence expansion** | Multi-company comparison; saved objective templates; report versioning (re-run with updated data) |
| 11–12 | **Scale & reliability** | Background task queue (ARQ/Celery), Redis pub/sub SSE, horizontal API scaling, SLO monitoring |

---

## 10. What I'd Change First If I Owned It

**Remove the synchronous researcher node and add per-user auth — in that order.**

The async fix is purely technical and unblocks everything else: concurrent users, load testing, realistic performance numbers. Without it the product cannot be evaluated at scale.

Auth is the business unlock. Until sessions are user-scoped, there is no monetisation surface, no usage analytics per customer, and no safe way to store sensitive company research for enterprise buyers. It is the shortest path from "demo" to "product."

Everything else — export, comparison, cost optimisation — is valuable but builds on these two foundations.
