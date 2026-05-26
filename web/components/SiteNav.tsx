import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/server";

export default async function SiteNav() {
  const user = await getCurrentUser();
  return (
    <nav className="sticky top-0 z-30 border-b border-cashew-200/70 bg-white/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-6">
        <Link href="/" className="text-2xl font-semibold text-cashew-800">
          Cashew Atelier
        </Link>
        <div className="flex items-center gap-4 text-sm sm:gap-5">
          <Link href="/" className="text-cashew-700 transition hover:text-cashew-900">Shop</Link>
          <Link href="/cart" className="text-cashew-700 transition hover:text-cashew-900">Cart</Link>
          {user ? (
            <>
              <Link href="/orders" className="text-cashew-700 transition hover:text-cashew-900">My orders</Link>
              {user.role === "farmer" && (
                <Link href="/farmer" className="rounded-full bg-cashew-800 px-3.5 py-1.5 text-white">Dashboard</Link>
              )}
              <span className="hidden text-cashew-600 sm:inline">{user.name || user.email}</span>
              <form action="/api/auth/logout" method="POST">
                <button className="rounded-full border border-cashew-200 px-3 py-1 text-cashew-700 transition hover:bg-cashew-50">Log out</button>
              </form>
            </>
          ) : (
            <Link href="/login" className="rounded-full bg-cashew-800 px-4 py-1.5 text-white shadow-sm">Log in</Link>
          )}
        </div>
      </div>
    </nav>
  );
}
