from unittest.mock import MagicMock, patch

import httpx
import pytest

from app.graph.nodes import _link_citations, planner, quality_check
from app.services.research import _html_to_text, _require_public_host

STATE = {"company_name": "Acme", "website": "https://acme.com", "objective": "o"}


@patch("app.graph.nodes._llm")
def test_fenced_json_is_parsed(mock_llm):
    mock_llm.invoke.return_value = MagicMock(content='```json\n["a", "b"]\n```')
    assert planner(STATE)["plan"] == ["a", "b"]

    # Used to count as a pass because the fences broke parsing
    mock_llm.invoke.return_value = MagicMock(content='```json\n{"passed": false, "feedback": "more"}\n```')
    result = quality_check(STATE)
    assert (result["quality_passed"], result["quality_feedback"]) == (False, "more")


@patch("app.graph.nodes._llm")
def test_planner_falls_back_to_lines(mock_llm):
    mock_llm.invoke.return_value = MagicMock(content="- first query\n- second query")
    assert planner(STATE)["plan"] == ["first query", "second query"]


def test_citations_point_at_their_source():
    research = [{"source_url": u, "title": u.upper(), "snippet": ""} for u in ("a", "b", "c", "b")]
    report = {
        "company_overview": "X [3]. Y [2, 4]. Z [9].",
        "points_for": ["P [3]"],
        "unknowns": ["U [1]"],
        "sources": [{"title": "made up", "url": "z"}],
        "section_confidence": None,
    }
    linked = _link_citations(report, research)
    assert linked["company_overview"] == "X [1]. Y [2][2]. Z [9]."
    assert linked["points_for"] == ["P [1]"]
    assert linked["unknowns"] == ["U [3]"]
    assert [s["url"] for s in linked["sources"]] == ["c", "b", "a"]


def test_html_to_text():
    page = "<head><title>Acme</title><style>p{}</style></head><script>x<1</script><p>A &amp; B</p>"
    assert _html_to_text(page) == "Acme A & B"


@pytest.mark.parametrize("host", ["127.0.0.1", "169.254.169.254", "10.0.0.1", "[::1]", "localhost"])
def test_internal_hosts_are_blocked(host):
    with pytest.raises(ValueError):
        _require_public_host(httpx.Request("GET", f"http://{host}/"))


def test_public_host_is_allowed():
    _require_public_host(httpx.Request("GET", "http://1.1.1.1/"))
