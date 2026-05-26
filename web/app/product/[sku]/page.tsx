import { notFound } from "next/navigation";
import SiteNav from "@/components/SiteNav";
import AddToCart from "@/components/AddToCart";
import { apiFetch } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function PDP({ params }: { params: Promise<{ sku: string }> }) {
  const { sku } = await params;
  const res = await apiFetch(`/catalog/products/${sku}`);
  if (!res.ok) return notFound();
  const p = await res.json();

  return (
    <main className="min-h-screen bg-cashew-50">
      <SiteNav />
      <section className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-6 py-12 md:grid-cols-2">
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.image_url} alt={p.name} className="aspect-square w-full object-cover" />
        </div>
        <div className="space-y-5">
          <div>
            <p className="text-xs uppercase tracking-wide text-cashew-500">{p.grade} · {p.variant}</p>
            <h1 className="text-3xl font-bold text-cashew-800">{p.name}</h1>
            <p className="mt-1 text-xs text-cashew-500">SKU: {p.sku}</p>
          </div>
          <p className="text-cashew-700">{p.description}</p>
          <AddToCart variants={p.variants} />
          <div className="rounded-lg bg-cashew-100 p-4 text-xs text-cashew-700">
            <p className="font-semibold">About grading</p>
            <p className="mt-1">
              The "W" prefix is "Whole", followed by approx. nuts per pound. W180 has the largest kernels;
              W320 and W400 are the everyday-eating staples.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
