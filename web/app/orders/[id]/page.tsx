import SiteNav from "@/components/SiteNav";
import OrderTracker from "@/components/OrderTracker";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="min-h-screen bg-cashew-50">
      <SiteNav />
      <OrderTracker endpoint={`/api/orders/${id}`} />
    </main>
  );
}
