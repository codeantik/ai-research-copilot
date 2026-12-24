import html
import ipaddress
import re
import socket

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type
from tavily import TavilyClient

from app.config import settings
from app.logging import get_logger

logger = get_logger(__name__)

_tavily = TavilyClient(api_key=settings.tavily_api_key)


@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    retry=retry_if_exception_type(Exception),
    reraise=True,
)
def _tavily_search(query: str, max_results: int = 5) -> list[dict]:
    response = _tavily.search(query=query, max_results=max_results, include_raw_content=False)
    return response.get("results", [])


def _require_public_host(request: httpx.Request) -> None:
    """Block SSRF: a user-supplied URL, or its redirects, must not reach internal hosts."""
    # shortcut: DNS is resolved again on connect, so rebinding is not covered; pin the IP if that matters.
    for *_, address in socket.getaddrinfo(request.url.host, None):
        if not ipaddress.ip_address(address[0]).is_global:
            raise ValueError(f"{request.url.host} is not a public address")


def _html_to_text(markup: str) -> str:
    markup = re.sub(r"(?is)<(script|style|noscript|svg)\b.*?</\1\s*>|<!--.*?-->", " ", markup)
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", markup)).split())


@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    retry=retry_if_exception_type(httpx.HTTPError),
    reraise=True,
)
def _fetch_website(url: str, timeout: int = 10) -> str:
    with httpx.Client(
        timeout=timeout,
        follow_redirects=True,
        event_hooks={"request": [_require_public_host]},  # also runs for each redirect
    ) as client:
        resp = client.get(url, headers={"User-Agent": "Mozilla/5.0 (research-copilot/1.0)"})
        resp.raise_for_status()
        return _html_to_text(resp.text)[:8000]  # cap to avoid token overflow


def search_with_fallback(query: str, errors: list[str]) -> list[dict]:
    """Run Tavily search; on failure log error and return empty list."""
    try:
        results = _tavily_search(query)
        return [
            {
                "source_url": r.get("url", ""),
                "title": r.get("title", ""),
                "snippet": r.get("content", ""),
            }
            for r in results
        ]
    except Exception as exc:
        msg = f"Tavily search failed for query '{query}': {exc}"
        logger.warning("tavily_search_failed", query=query, error=str(exc))
        errors.append(msg)
        return []


def fetch_website_with_fallback(url: str, errors: list[str]) -> str:
    """Fetch a website; on failure log and return empty string."""
    try:
        return _fetch_website(url)
    except Exception as exc:
        msg = f"Website fetch failed for '{url}': {exc}"
        logger.warning("website_fetch_failed", url=url, error=str(exc))
        errors.append(msg)
        return ""
