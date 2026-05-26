import SiteNav from "@/components/SiteNav";
import CheckoutClient from "@/components/CheckoutClient";
import { getCurrentUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  return (
    <main className="min-h-screen bg-cashew-50">
      <SiteNav />
      <CheckoutClient user={user} />
    </main>
  );
}
