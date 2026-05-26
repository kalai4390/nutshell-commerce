import SiteNav from "@/components/SiteNav";
import OrderTracker from "@/components/OrderTracker";

export default async function GuestOrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <main className="min-h-screen bg-cashew-50">
      <SiteNav />
      <OrderTracker endpoint={`/api/orders/guest/${token}`} />
    </main>
  );
}
