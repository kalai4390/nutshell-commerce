import SiteNav from "@/components/SiteNav";
import FarmerTabs from "@/components/FarmerTabs";
import { getCurrentUser } from "@/lib/auth/server";
import { redirect } from "next/navigation";

export default async function FarmerLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "farmer") redirect("/login");
  return (
    <main className="min-h-screen bg-cashew-50">
      <SiteNav />
      <FarmerTabs />
      <div className="mx-auto max-w-6xl px-6 py-8">{children}</div>
    </main>
  );
}
