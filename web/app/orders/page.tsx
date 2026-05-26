import Link from "next/link";
import { redirect } from "next/navigation";
import SiteNav from "@/components/SiteNav";
import { apiFetch, getCurrentUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function OrdersList() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const res = await apiFetch("/orders");
  const orders = res.ok ? await res.json() : [];

  return (
    <main className="min-h-screen bg-cashew-50">
      <SiteNav />
      <div className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="mb-6 text-2xl font-bold text-cashew-800">My orders</h1>
        {orders.length === 0 ? (
          <p className="text-cashew-600">You haven't placed any orders yet.</p>
        ) : (
          <ul className="space-y-3">
            {orders.map((o: any) => (
              <li key={o.id}>
                <Link
                  href={`/orders/${o.id}`}
                  className="block rounded-xl bg-white p-4 shadow-sm hover:shadow-md"
                >
                  <div className="flex justify-between">
                    <div>
                      <p className="font-semibold text-cashew-800">Order #{o.id.slice(0, 8)}</p>
                      <p className="text-xs text-cashew-500">
                        {new Date(o.created_at).toLocaleString()} · {o.items.length} item(s)
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="rounded bg-cashew-100 px-2 py-0.5 text-xs text-cashew-700">{o.status}</span>
                      <p className="mt-1 font-bold text-cashew-800">₹{Number(o.total_inr).toFixed(2)}</p>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
