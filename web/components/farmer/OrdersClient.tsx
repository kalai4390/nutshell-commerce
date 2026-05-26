"use client";
import useSWR from "swr";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

export default function OrdersClient() {
  const { data, mutate } = useSWR("/api/farmer/orders", fetcher, { refreshInterval: 10000 });
  async function advance(id: string) {
    await fetch(`/api/farmer/orders/${id}/advance`, { method: "POST" });
    mutate();
  }
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-cashew-50 text-left text-xs uppercase text-cashew-600">
          <tr>
            <th className="p-3">Order</th><th className="p-3">Customer</th>
            <th className="p-3">Items</th><th className="p-3">Total</th>
            <th className="p-3">Status</th><th className="p-3">Created</th>
            <th className="p-3">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-cashew-100">
          {(data || []).map((o: any) => (
            <tr key={o.id}>
              <td className="p-3 font-mono text-xs">{o.id.slice(0, 8)}</td>
              <td className="p-3">{o.customer}</td>
              <td className="p-3">{o.item_count}</td>
              <td className="p-3">₹{Number(o.total_inr).toFixed(2)}</td>
              <td className="p-3"><span className="rounded bg-cashew-100 px-2 py-0.5 text-xs">{o.status}</span></td>
              <td className="p-3 text-cashew-500">{new Date(o.created_at).toLocaleString()}</td>
              <td className="p-3">
                <button onClick={() => advance(o.id)} className="rounded bg-cashew-700 px-3 py-1 text-xs text-white">Advance</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
