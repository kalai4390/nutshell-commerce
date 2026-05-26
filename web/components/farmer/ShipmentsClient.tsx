"use client";
import useSWR from "swr";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

export default function ShipmentsClient() {
  const { data } = useSWR("/api/farmer/shipments", fetcher, { refreshInterval: 10000 });
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-cashew-50 text-left text-xs uppercase text-cashew-600">
          <tr>
            <th className="p-3">AWB</th><th className="p-3">Order</th><th className="p-3">Customer</th>
            <th className="p-3">Status</th><th className="p-3">ETA</th><th className="p-3">Last update</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-cashew-100">
          {(data || []).map((s: any) => (
            <tr key={s.order_id}>
              <td className="p-3 font-mono text-xs">{s.awb}</td>
              <td className="p-3 font-mono text-xs">{s.order_id.slice(0, 8)}</td>
              <td className="p-3">{s.customer}</td>
              <td className="p-3"><span className="rounded bg-cashew-100 px-2 py-0.5 text-xs">{s.current_status}</span></td>
              <td className="p-3 text-cashew-500">{s.eta ? new Date(s.eta).toLocaleString() : "—"}</td>
              <td className="p-3 text-cashew-500">{s.last_event_at ? new Date(s.last_event_at).toLocaleString() : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
