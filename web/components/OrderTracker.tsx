"use client";
import useSWR from "swr";

const STAGE_LABELS: Record<string, string> = {
  PLACED: "Placed", CONFIRMED: "Confirmed", PACKED: "Packed",
  MANIFESTED: "Manifested", IN_TRANSIT: "In transit",
  OUT_FOR_DELIVERY: "Out for delivery", DELIVERED: "Delivered",
};
const STAGE_ORDER = ["PLACED", "CONFIRMED", "PACKED", "MANIFESTED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"];

const fetcher = (u: string) => fetch(u).then((r) => {
  if (!r.ok) throw new Error("not found");
  return r.json();
});

export default function OrderTracker({ endpoint }: { endpoint: string }) {
  const { data: order, error, isLoading } = useSWR(endpoint, fetcher, { refreshInterval: 5000 });

  if (isLoading) return <p className="p-12 text-center text-cashew-600">Loading order...</p>;
  if (error) return <p className="p-12 text-center text-red-600">Order not found.</p>;

  const currentIdx = STAGE_ORDER.indexOf(order.shipment?.current_status || order.status);

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-cashew-800">Order #{order.id.slice(0, 8)}</h1>
            <p className="text-sm text-cashew-500">{new Date(order.created_at).toLocaleString()}</p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase text-cashew-500">Total paid</p>
            <p className="text-xl font-bold text-cashew-800">₹{Number(order.total_inr).toFixed(2)}</p>
          </div>
        </div>
        {order.shipment && (
          <p className="mt-2 text-xs text-cashew-500">AWB: {order.shipment.awb}</p>
        )}
      </div>

      <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-cashew-700">Tracking</h2>
        <ol className="mt-4 space-y-3">
          {STAGE_ORDER.map((s, i) => {
            const done = currentIdx >= i;
            const current = currentIdx === i;
            return (
              <li key={s} className="flex items-center gap-3">
                <span className={`h-3 w-3 rounded-full ${done ? "bg-cashew-700" : "bg-cashew-200"} ${current ? "ring-4 ring-cashew-200" : ""}`} />
                <span className={done ? "text-cashew-800" : "text-cashew-400"}>{STAGE_LABELS[s]}</span>
              </li>
            );
          })}
        </ol>
        {order.shipment?.events?.length > 0 && (
          <div className="mt-6 border-t border-cashew-100 pt-4 text-sm">
            <h3 className="mb-2 font-semibold text-cashew-700">History</h3>
            <ul className="space-y-1 text-cashew-600">
              {[...order.shipment.events].reverse().map((e: any, i: number) => (
                <li key={i}>
                  <span className="text-cashew-400">{new Date(e.occurred_at).toLocaleString()}</span> — {e.note}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="mb-3 font-semibold text-cashew-700">Items</h2>
        <ul className="divide-y divide-cashew-100 text-sm">
          {order.items.map((it: any) => (
            <li key={it.sku} className="flex justify-between py-2">
              <span>{it.name} ({it.pack_size_g}g) × {it.qty}</span>
              <span>₹{Number(it.line_total_inr).toFixed(2)}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 rounded-2xl bg-white p-6 text-sm shadow-sm">
        <h2 className="mb-2 font-semibold text-cashew-700">Ship to</h2>
        <p>{order.address.full_name}</p>
        <p>{order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ""}</p>
        <p>{order.address.city}, {order.address.state} — {order.address.pincode}</p>
        <p>{order.address.phone}</p>
      </div>
    </div>
  );
}
