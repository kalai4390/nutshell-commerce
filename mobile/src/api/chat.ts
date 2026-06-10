import { API_URL } from "../config";
import { useAuth } from "../auth/store";

/**
 * Streams a chat reply over Server-Sent Events from `/chat/stream`.
 *
 * React Native's `fetch` returns a ReadableStream on Hermes/RN 0.74+, so we
 * read it ourselves and parse the `data:` lines into the same event shape the
 * web client uses. The web has `EventSource`; RN does not.
 */
export type ChatEvent =
  | { type: "ack"; session_id: string }
  | { type: "status"; phase: string }
  | { type: "tool"; name: string; args?: unknown }
  | { type: "token"; text: string }
  | { type: "replace"; text: string }
  | { type: "refusal"; category?: string }
  | { type: "error"; message: string }
  | { type: "done" };

export async function* streamChat(
  message: string,
  opts: { signal?: AbortSignal; sessionId?: string } = {},
): AsyncGenerator<ChatEvent> {
  const access = useAuth.getState().tokens?.access;
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "text/event-stream",
  };
  if (access) headers.authorization = `Bearer ${access}`;

  const res = await fetch(`${API_URL}/chat/stream`, {
    method: "POST",
    headers,
    body: JSON.stringify({ message, session_id: opts.sessionId }),
    signal: opts.signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`chat stream ${res.status}`);
  }

  const reader = (res.body as ReadableStream<Uint8Array>).getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // SSE messages are separated by a blank line.
    let idx: number;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      const raw = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const parsed = parseSseBlock(raw);
      if (parsed) yield parsed;
    }
  }
}

function parseSseBlock(block: string): ChatEvent | null {
  let event = "message";
  let dataLine = "";
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) dataLine += line.slice(5).trim();
  }
  if (!dataLine) return null;
  try {
    const payload = JSON.parse(dataLine) as Record<string, unknown>;
    return { type: event as ChatEvent["type"], ...payload } as ChatEvent;
  } catch {
    return null;
  }
}
