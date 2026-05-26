import { apiFetch } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function FarmerOverview() {
  const res = await apiFetch("/farmer/stats");
  const s = res.ok ? await res.json() : { orders_today: 0, revenue_today_inr: 0, pending_shipments: 0, low_stock_count: 0 };
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat label="Orders today" value={s.orders_today} />
      <Stat label="Revenue today" value={`₹${Number(s.revenue_today_inr).toFixed(2)}`} />
      <Stat label="Pending shipments" value={s.pending_shipments} />
      <Stat label="Low stock SKUs" value={s.low_stock_count} accent={s.low_stock_count > 0} />
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: any; accent?: boolean }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <p className="text-xs uppercase text-cashew-500">{label}</p>
      <p className={`mt-2 text-3xl font-bold ${accent ? "text-red-600" : "text-cashew-800"}`}>{value}</p>
    </div>
  );
}
