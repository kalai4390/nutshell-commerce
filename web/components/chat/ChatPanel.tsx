"use client";
import { useState, useRef, useEffect } from "react";

type Msg = { role: "user" | "assistant" | "tool"; content: string; tool?: { name: string; args: any } };

const TOOL_LABELS: Record<string, string> = {
  search_products: "🔍 Searching products…",
  get_product: "📦 Looking up product details…",
  get_my_orders: "🧾 Fetching your orders…",
  get_order_status: "🚚 Checking order status…",
  get_inventory_levels: "📊 Reading inventory…",
  list_orders: "🧾 Listing recent orders…",
  get_shipment: "🚚 Looking up shipment…",
  top_selling: "📈 Computing top sellers…",
};

function humanizeTool(name: string): string {
  return TOOL_LABELS[name] || `⚙️ Running ${name}…`;
}

export default function ChatPanel({ role }: { role: "guest" | "customer" | "farmer" }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string>("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [msgs, status]);

  async function send() {
    if (!input.trim() || busy) return;
    const text = input;
    setInput("");
    setMsgs((m) => [...m, { role: "user", content: text }, { role: "assistant", content: "" }]);
    setBusy(true);
    setStatus("connecting…");
    try {
      const res = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: text, session_id: sessionId }),
      });
      if (!res.ok || !res.body) {
        setMsgs((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { role: "assistant", content: `Sorry — chat error (HTTP ${res.status}). Please try again.` };
          return copy;
        });
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() ?? "";
        for (const part of parts) {
          const ev: any = {};
          for (const line of part.split("\n")) {
            const idx = line.indexOf(":");
            if (idx === -1) continue;
            const k = line.slice(0, idx);
            const v = line.slice(idx + 1).trim();
            if (k === "event") ev.event = v;
            else if (k === "data") ev.data = v;
          }
          if (!ev.event) continue;
          let payload: any = {};
          try { payload = JSON.parse(ev.data); } catch {}
          if (ev.event === "ack") setSessionId(payload.session_id);
          else if (ev.event === "status") setStatus(payload.text || "");
          else if (ev.event === "token") {
            setStatus("");
            setMsgs((m) => {
              const copy = [...m];
              copy[copy.length - 1] = { role: "assistant", content: copy[copy.length - 1].content + payload.t };
              return copy;
            });
          } else if (ev.event === "replace") {
            setMsgs((m) => {
              const copy = [...m];
              copy[copy.length - 1] = { role: "assistant", content: payload.text || "" };
              return copy;
            });
          } else if (ev.event === "tool") {
            const label = humanizeTool(payload.name);
            if (role === "farmer") {
              // Farmers see the raw audit bubble in addition to the status line.
              setStatus(label);
              setMsgs((m) => {
                const last = m[m.length - 1];
                return [...m.slice(0, -1), { role: "tool", content: `(called ${payload.name})`, tool: payload }, last];
              });
            } else {
              // Customers/guests just get a humanized transient status; no extra bubble.
              setStatus(label);
            }
          } else if (ev.event === "refusal") {
            setMsgs((m) => {
              const copy = [...m];
              copy[copy.length - 1] = { role: "assistant", content: `I can't help with that: ${payload.reason}` };
              return copy;
            });
          } else if (ev.event === "error") {
            setMsgs((m) => {
              const copy = [...m];
              copy[copy.length - 1] = { role: "assistant", content: `⚠️ ${payload.message || "chat error"}` };
              return copy;
            });
          } else if (ev.event === "done") {
            setStatus("");
          }
        }
      }
    } catch (e: any) {
      setMsgs((m) => {
        const copy = [...m];
        copy[copy.length - 1] = { role: "assistant", content: `Network error: ${e?.message || e}` };
        return copy;
      });
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-cashew-700 px-5 py-3 text-white shadow-lg hover:bg-cashew-800"
        aria-label="Open chat"
      >
        <span aria-hidden>💬</span>
        <span>{role === "farmer" ? "Farm console" : "Ask us"}</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-40 flex h-[32rem] w-96 flex-col rounded-2xl border border-cashew-200 bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-cashew-100 p-3">
        <p className="font-semibold text-cashew-800">Cashew assistant <span className="text-xs text-cashew-500">({role})</span></p>
        <button onClick={() => setOpen(false)} className="text-cashew-500">✕</button>
      </div>
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-3 text-sm">
        {msgs.length === 0 && (
          <p className="text-cashew-500">
            {role === "farmer"
              ? "Ask about inventory, recent orders, or top-sellers."
              : role === "customer"
              ? "Ask about products, your orders, or shipping."
              : "Hi! Ask me about grades, recipes, pack sizes, or shipping. Log in to check your orders."}
          </p>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : ""}>
            <div className={`inline-block max-w-[80%] rounded-xl px-3 py-2 whitespace-pre-wrap ${
              m.role === "user" ? "bg-cashew-700 text-white"
              : m.role === "tool" ? "bg-cashew-50 text-cashew-600 text-xs italic"
              : "bg-cashew-100 text-cashew-800"
            }`}>
              {m.content || (busy && i === msgs.length - 1 ? <span className="inline-flex gap-1"><span className="animate-pulse">•</span><span className="animate-pulse [animation-delay:120ms]">•</span><span className="animate-pulse [animation-delay:240ms]">•</span></span> : "")}
            </div>
          </div>
        ))}
        {busy && status && (
          <p className="text-xs italic text-cashew-500">{status}</p>
        )}
      </div>
      <div className="border-t border-cashew-100 p-3">
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
            placeholder="Type a message…"
            className="flex-1 rounded border border-cashew-200 px-3 py-2"
          />
          <button disabled={busy || !input.trim()} className="rounded bg-cashew-700 px-4 text-white disabled:opacity-50">
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
