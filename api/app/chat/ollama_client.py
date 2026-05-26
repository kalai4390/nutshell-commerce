"""Thin async wrapper around the Ollama HTTP API.
Used for chat completions, tool calls, embeddings, and Llama Guard safety classification.
"""
import logging
from typing import Any, AsyncIterator

import httpx

from app.core.config import settings

log = logging.getLogger("ollama")


class OllamaClient:
    def __init__(self, host: str | None = None):
        self.host = (host or settings.OLLAMA_HOST).rstrip("/")
        self._client = httpx.AsyncClient(timeout=httpx.Timeout(120.0, connect=10.0))

    async def aclose(self):
        await self._client.aclose()

    async def embed(self, text: str, model: str | None = None) -> list[float]:
        model = model or settings.OLLAMA_EMBED_MODEL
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
            r = await self._client.post(f"{self.host}/api/chat", json=body)
            r.raise_for_status()
            return r.json()
        return self._stream_chat(body)

    async def _stream_chat(self, body: dict) -> AsyncIterator[dict]:
        import json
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
