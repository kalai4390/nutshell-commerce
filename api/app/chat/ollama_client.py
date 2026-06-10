"""Thin async wrapper around the Ollama HTTP API.
Used for chat completions, tool calls, embeddings, and Llama Guard safety classification.

A single-node Ollama can only run a handful of inferences at once. To keep the
service from collapsing under a traffic spike we cap concurrent in-flight calls
with a global semaphore; callers that can't get a slot quickly are rejected so
the request fails fast (503) instead of piling up.
"""
import asyncio
import logging
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator

import httpx

from app.core.config import settings

log = logging.getLogger("ollama")


class OllamaOverloaded(Exception):
    """Raised when no inference slot is available within the wait budget."""


class OllamaClient:
    def __init__(self, host: str | None = None):
        self.host = (host or settings.OLLAMA_HOST).rstrip("/")
        self._client = httpx.AsyncClient(
            timeout=httpx.Timeout(settings.OLLAMA_TIMEOUT_S, connect=10.0),
            limits=httpx.Limits(
                max_connections=settings.OLLAMA_MAX_CONCURRENCY * 2,
                max_keepalive_connections=settings.OLLAMA_MAX_CONCURRENCY,
            ),
        )
        self._sem = asyncio.Semaphore(settings.OLLAMA_MAX_CONCURRENCY)

    async def aclose(self):
        await self._client.aclose()

    async def health(self) -> dict[str, Any]:
        """Lightweight readiness probe: confirm Ollama is reachable and report
        which configured models are present. Never raises."""
        wanted = {
            settings.OLLAMA_CHAT_MODEL,
            settings.OLLAMA_GUARD_MODEL,
            settings.OLLAMA_EMBED_MODEL,
        }
        try:
            r = await self._client.get(f"{self.host}/api/tags", timeout=5.0)
            r.raise_for_status()
            present = {m.get("name", "").split(":")[0] for m in r.json().get("models", [])}
            have = {w for w in wanted if w.split(":")[0] in present}
            return {
                "reachable": True,
                "models_ready": sorted(have) == sorted(wanted),
                "missing": sorted(wanted - have),
                "in_flight": settings.OLLAMA_MAX_CONCURRENCY - self._sem._value,
                "max_concurrency": settings.OLLAMA_MAX_CONCURRENCY,
            }
        except Exception as e:
            return {"reachable": False, "error": str(e)}

    @asynccontextmanager
    async def slot(self, *, wait_s: float = 2.0) -> AsyncIterator[None]:
        """Acquire one inference slot, or raise OllamaOverloaded if the pool is
        saturated for longer than ``wait_s``."""
        try:
            await asyncio.wait_for(self._sem.acquire(), timeout=wait_s)
        except asyncio.TimeoutError as e:
            raise OllamaOverloaded("inference pool saturated") from e
        try:
            yield
        finally:
            self._sem.release()

    async def embed(self, text: str, model: str | None = None) -> list[float]:
        model = model or settings.OLLAMA_EMBED_MODEL
        async with self.slot():
            r = await self._client.post(
                f"{self.host}/api/embeddings",
                json={"model": model, "prompt": text},
            )
            r.raise_for_status()
            return r.json()["embedding"]

    async def chat(
        self,
        messages: list[dict],
        *,
        model: str | None = None,
        tools: list[dict] | None = None,
        stream: bool = False,
        options: dict | None = None,
    ) -> dict | AsyncIterator[dict]:
        model = model or settings.OLLAMA_CHAT_MODEL
        body: dict[str, Any] = {"model": model, "messages": messages, "stream": stream}
        if tools:
            body["tools"] = tools
        if options:
            body["options"] = options
        if not stream:
            async with self.slot():
                r = await self._client.post(f"{self.host}/api/chat", json=body)
                r.raise_for_status()
                return r.json()
        return self._stream_chat(body)

    async def _stream_chat(self, body: dict) -> AsyncIterator[dict]:
        import json
        # Hold an inference slot for the whole streamed response.
        async with self.slot():
            async with self._client.stream("POST", f"{self.host}/api/chat", json=body) as r:
                r.raise_for_status()
                async for line in r.aiter_lines():
                    if not line:
                        continue
                    try:
                        yield json.loads(line)
                    except json.JSONDecodeError:
                        continue


_singleton: OllamaClient | None = None


def get_ollama() -> OllamaClient:
    global _singleton
    if _singleton is None:
        _singleton = OllamaClient()
    return _singleton
