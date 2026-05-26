"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Variant = {
  id: string;
  pack_size_g: number;
  price_inr: string;
  in_stock: boolean;
};

export default function AddToCart({ variants }: { variants: Variant[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState(variants[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function add() {
    if (!selected) return;
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/cart", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ variant_id: selected, qty }),
    });
    setBusy(false);
    if (!res.ok) {
      const e = await res.json().catch(() => ({}));
      setMsg(e.detail || "Failed to add");
      return;
    }
    setMsg("Added to cart");
    router.refresh();
  }

  return (
    <div className="space-y-3 rounded-xl border border-cashew-100 p-5">
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase text-cashew-600">Pack size</label>
        <select
          className="w-full rounded border-cashew-200 bg-white px-3 py-2"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
        >
          {variants.map((v) => (
            <option key={v.id} value={v.id} disabled={!v.in_stock}>
              {v.pack_size_g}g — ₹{v.price_inr}{!v.in_stock ? " (out of stock)" : ""}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-3">
        <label className="text-xs font-semibold uppercase text-cashew-600">Qty</label>
        <input
          type="number"
          min={1}
          max={20}
          value={qty}
          onChange={(e) => setQty(Math.max(1, parseInt(e.target.value || "1", 10)))}
          className="w-20 rounded border-cashew-200 px-2 py-1"
        />
        <button
          onClick={add}
          disabled={busy || !selected}
          className="ml-auto rounded-lg bg-cashew-700 px-5 py-2 text-white disabled:opacity-50"
        >
          {busy ? "Adding..." : "Add to cart"}
        </button>
      </div>
      {msg && <p className="text-sm text-cashew-700">{msg}</p>}
    </div>
  );
}
