"""API tests: real app, lifespan and database; only the LLM and network are mocked."""
import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.db.models import Session
from app.db.session import AsyncSessionLocal
from app.graph.schemas import ComparisonSchema
from tests.test_graph import MOCK_REPORT, MOCK_TAVILY_RESULT

REPORT = MOCK_REPORT.model_dump()


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    from app.main import app

    with pytest.MonkeyPatch.context() as mp:
        mp.chdir(tmp_path_factory.mktemp("cwd"))  # the SQLite checkpointer writes to the CWD
        with TestClient(app) as c:
            yield c


def _create(client, company="Acme", **fields) -> str:
    body = {"company_name": company, "website": "acme.com", "objective": "Evaluate — “fit”", **fields}
    res = client.post("/api/sessions", json=body)
    assert res.status_code == 201, res.text
    return res.json()["id"]


def _set(client, session_id: str, **values) -> None:
    async def go():
        async with AsyncSessionLocal() as db:
            session = await db.get(Session, session_id)
            for key, value in values.items():
                setattr(session, key, value)
            await db.commit()

    client.portal.call(go)


def _run(client, session_id: str) -> list[dict]:
    res = client.post(f"/api/sessions/{session_id}/run")
    assert res.status_code == 200
    return [json.loads(line[6:]) for line in res.text.splitlines() if line.startswith("data: ")]


@patch("app.services.research._tavily_search", return_value=MOCK_TAVILY_RESULT)
@patch("app.services.research._fetch_website", return_value="Acme homepage")
@patch("app.graph.nodes._llm")
def test_run_stores_report(mock_llm, mock_fetch, mock_tavily, client):
    replies = ['["q1"]', '{"company_overview": "Acme"}', '{"passed": true}']
    mock_llm.invoke.side_effect = [MagicMock(content=r) for r in replies]
    mock_llm.with_structured_output.return_value.invoke.return_value = MOCK_REPORT
    session_id = _create(client)

    assert _run(client, session_id)[-1]["status"] == "complete"
    session = client.get(f"/api/sessions/{session_id}").json()
    assert session["status"] == "complete"
    assert session["report"]["company_overview"] == "A great company."
    mock_fetch.assert_called_once_with("https://acme.com")  # scheme added to a bare domain


@patch("app.graph.nodes._llm")
def test_failed_run_reports_error_and_keeps_old_report(mock_llm, client):
    mock_llm.invoke.side_effect = RuntimeError("LLM down")
    session_id = _create(client)
    _set(client, session_id, status="complete", report=REPORT)

    events = _run(client, session_id)
    assert events[-2] == {"node": "error", "status": "failed", "message": "LLM down"}
    assert events[-1]["status"] == "failed"
    session = client.get(f"/api/sessions/{session_id}").json()
    assert session["status"] == "failed"
    assert session["report"] == REPORT


def test_run_rejects_running_session(client):
    session_id = _create(client)
    _set(client, session_id, status="running")
    assert client.post(f"/api/sessions/{session_id}/run").status_code == 409


@pytest.mark.parametrize("ext", ["md", "pdf"])
def test_export_handles_unicode(client, ext):
    session_id = _create(client, company='楽天 "R"')
    _set(client, session_id, report={**REPORT, "company_overview": "Dash — quote ’ 楽天"})
    res = client.get(f"/api/sessions/{session_id}/report.{ext}")
    assert res.status_code == 200
    assert f"_report.{ext}" in res.headers["content-disposition"]


def test_export_includes_verdict_only_when_present(client):
    session_id = _create(client)
    url = f"/api/sessions/{session_id}/report"
    _set(client, session_id, report=REPORT)
    text = client.get(f"{url}.md").text
    assert "## Verdict\n\nTake the call." in text
    assert "## For\n\n- Customers overlap." in text
    assert "## Against" not in text

    old = {k: v for k, v in REPORT.items() if k not in ("verdict", "points_for", "points_against")}
    _set(client, session_id, report=old)
    assert "## Verdict" not in client.get(f"{url}.md").text
    assert client.get(f"{url}.pdf").status_code == 200


def test_server_error_has_cors_headers(client):
    session_id = _create(client)
    _set(client, session_id, report=REPORT)
    with patch("app.api.chat._chat_llm", ainvoke=AsyncMock(side_effect=RuntimeError("boom"))):
        res = client.post(
            f"/api/sessions/{session_id}/chat", json={"message": "hi"}, headers={"Origin": "https://ui.example"}
        )
    assert res.status_code == 500
    assert res.json() == {"detail": "Internal server error"}
    assert "access-control-allow-origin" in res.headers


def test_chat_history_is_ordered(client):
    session_id = _create(client)
    _set(client, session_id, report=REPORT)
    with patch("app.api.chat._chat_llm", ainvoke=AsyncMock(return_value=MagicMock(content="answer"))):
        assert client.post(f"/api/sessions/{session_id}/chat", json={"message": "q"}).status_code == 200
    messages = client.get(f"/api/sessions/{session_id}/messages").json()
    assert [m["role"] for m in messages] == ["user", "assistant"]
    assert messages[0]["created_at"] < messages[1]["created_at"]
    assert messages[0]["created_at"].endswith("Z")


@pytest.mark.parametrize("field,value", [("company_name", "  "), ("company_name", "x" * 256), ("website", "x" * 513)])
def test_create_rejects_invalid_input(client, field, value):
    body = {"company_name": "a", "website": "b", "objective": "c", field: value}
    assert client.post("/api/sessions", json=body).status_code == 422


def test_compare(client):
    ids = [_create(client, company=name) for name in ("A", "B")]
    for session_id in ids:
        _set(client, session_id, status="complete", report=REPORT)
    result = ComparisonSchema(companies=["A", "B"], summary="s", rows=[], recommendation="r")
    with patch("app.services.compare._llm") as llm:
        llm.with_structured_output.return_value.ainvoke = AsyncMock(return_value=result)
        assert client.post("/api/compare", json={"session_ids": ids}).status_code == 201
    assert client.post("/api/compare", json={"session_ids": [ids[0], ids[0]]}).status_code == 400
