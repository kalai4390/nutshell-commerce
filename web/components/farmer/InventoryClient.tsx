"use client";
import useSWR from "swr";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

export default function InventoryClient() {
  const { data, mutate, isLoading } = useSWR("/api/farmer/inventory", fetcher);

  async function adjust(variant_id: string, delta: number) {
    await fetch(`/api/farmer/inventory/${variant_id}/adjust`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ delta, reason: "adjust" }),
    });
    mutate();
  }

  if (isLoading) return <p>Loading...</p>;
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-cashew-50 text-left text-xs uppercase text-cashew-600">
          <tr>
            <th className="p-3">SKU</th><th className="p-3">Name</th><th className="p-3">Grade</th>
            <th className="p-3">Pack</th><th className="p-3">Price</th><th className="p-3">Stock</th>
            <th className="p-3">Reorder</th><th className="p-3">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-cashew-100">
          {(data || []).map((r: any) => (
            <tr key={r.variant_id} className={r.low ? "bg-red-50" : ""}>
              <td className="p-3 font-mono text-xs">{r.sku}</td>
              <td className="p-3">{r.name}</td>
              <td className="p-3">{r.grade} {r.variant}</td>
              <td className="p-3">{r.pack_size_g}g</td>
              <td className="p-3">₹{r.price_inr}</td>
              <td className={`p-3 font-semibold ${r.low ? "text-red-700" : "text-cashew-800"}`}>{r.stock_qty}</td>
              <td className="p-3 text-cashew-500">{r.reorder_level}</td>
              <td className="p-3 space-x-1">
                <button onClick={() => adjust(r.variant_id, -1)} className="rounded bg-cashew-100 px-2 py-0.5">-1</button>
                <button onClick={() => adjust(r.variant_id, +10)} className="rounded bg-cashew-700 px-2 py-0.5 text-white">+10</button>
                <button onClick={() => adjust(r.variant_id, +50)} className="rounded bg-cashew-700 px-2 py-0.5 text-white">+50</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
