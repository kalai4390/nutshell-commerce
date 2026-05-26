import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { apiFetch } from "@/lib/auth/server";

type Variant = { id: string; pack_size_g: number; price_inr: string; in_stock: boolean };
type Product = {
  id: string; sku: string; name: string; grade: string; variant: string;
  description: string; image_url: string; variants: Variant[];
};

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const res = await apiFetch("/catalog/products");
  const products: Product[] = res.ok ? await res.json() : [];
  const hasCatalogError = !res.ok;

  return (
    <main className="min-h-screen">
      <SiteNav />
      <section className="mx-auto max-w-6xl px-6 pb-8 pt-12 sm:pb-10 sm:pt-16">
        <div className="fade-up rounded-3xl border border-cashew-200/70 bg-[linear-gradient(130deg,#fffaf2_0%,#f5e6d0_55%,#efd8b8_100%)] p-8 shadow-sm sm:p-12">
          <p className="inline-block rounded-full border border-cashew-300 bg-white/70 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-cashew-700">
            Single-Origin Cashews
          </p>
          <h2 className="mt-5 max-w-3xl text-4xl font-semibold leading-tight text-cashew-900 sm:text-5xl">
            Freshly graded kernels with farmhouse character, crafted for everyday indulgence.
          </h2>
          <p className="mt-4 max-w-2xl text-cashew-700 sm:text-lg">
            W180, W240, W320, W400 and specialty flavors. Batch-roasted, carefully packed, and shipped directly from the grower.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 text-sm">
            <span className="rounded-full bg-cashew-900 px-4 py-2 text-white">From ₹200</span>
            <span className="rounded-full border border-cashew-300 bg-white/70 px-4 py-2 text-cashew-800">Free shipping over ₹1000</span>
            <span className="rounded-full border border-cashew-300 bg-white/70 px-4 py-2 text-cashew-800">10 curated SKUs</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-6">
        <div className="fade-up grid grid-cols-2 gap-4 rounded-2xl border border-cashew-200/70 bg-white/70 p-4 shadow-sm sm:grid-cols-4 sm:p-5">
          <div className="rounded-xl bg-[var(--paper)] p-4 text-center">
            <p className="text-xs uppercase tracking-wide text-cashew-500">Grades</p>
            <p className="mt-2 text-2xl font-semibold text-cashew-900">4+</p>
          </div>
          <div className="rounded-xl bg-[var(--paper)] p-4 text-center">
            <p className="text-xs uppercase tracking-wide text-cashew-500">Variants</p>
            <p className="mt-2 text-2xl font-semibold text-cashew-900">Raw to Masala</p>
          </div>
          <div className="rounded-xl bg-[var(--paper)] p-4 text-center">
            <p className="text-xs uppercase tracking-wide text-cashew-500">Pack Sizes</p>
            <p className="mt-2 text-2xl font-semibold text-cashew-900">250g-1kg</p>
          </div>
          <div className="rounded-xl bg-[var(--paper)] p-4 text-center">
            <p className="text-xs uppercase tracking-wide text-cashew-500">Dispatch</p>
            <p className="mt-2 text-2xl font-semibold text-cashew-900">24h</p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-6 pb-16 sm:grid-cols-2 lg:grid-cols-3">
        {hasCatalogError && (
          <p className="col-span-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-700">
            Catalog failed to load from API. Please wait a moment and refresh.
          </p>
        )}
        {products.length === 0 && (
          <p className="col-span-full text-center text-cashew-700">Catalog is loading. Fresh stock is being prepared.</p>
        )}
        {products.map((p) => {
          const min = p.variants.reduce((a, v) => (parseFloat(v.price_inr) < a ? parseFloat(v.price_inr) : a), Infinity);
          return (
            <Link
              key={p.id}
              href={`/product/${p.sku}`}
              className="group fade-up overflow-hidden rounded-3xl border border-cashew-200/70 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-xl"
            >
              <div className="relative aspect-square w-full overflow-hidden bg-cashew-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.image_url}
                  alt={p.name}
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/45 to-transparent p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-white/90">{p.grade}</p>
                </div>
              </div>
              <div className="space-y-2 p-5">
                <p className="text-xs uppercase tracking-wide text-cashew-500">
                  {p.variant}
                </p>
                <h3 className="text-xl font-semibold text-cashew-900">{p.name}</h3>
                <p className="text-sm text-cashew-600 line-clamp-2">{p.description}</p>
                <div className="pt-2 flex items-center justify-between">
                  <p className="text-cashew-800">
                    From <span className="font-bold">₹{Number.isFinite(min) ? min.toFixed(0) : "-"}</span>
                  </p>
                  <span className="rounded-full border border-cashew-300 px-3 py-1 text-xs font-semibold text-cashew-700">View</span>
                </div>
              </div>
            </Link>
          );
        })}
      </section>
    </main>
  );
}
