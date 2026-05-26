"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type CartItem = {
  variant_id: string; product_sku: string; product_name: string; image_url: string;
  pack_size_g: number; qty: number; unit_price_inr: number; line_total_inr: number;
  in_stock: boolean;
};
type Cart = {
  items: CartItem[];
  subtotal_inr: number; shipping_inr: number; tax_inr: number; total_inr: number;
};

export default function CartView() {
  const router = useRouter();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setLoading(true);
    const res = await fetch("/api/cart", { cache: "no-store" });
    const data = await res.json();
    setCart(data);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function setQty(variant_id: string, qty: number) {
    await fetch("/api/cart", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ variant_id, qty }),
    });
    await refresh();
  }

  async function remove(variant_id: string) {
    await fetch(`/api/cart/items/${variant_id}`, { method: "DELETE" });
    await refresh();
  }

  if (loading) return <p className="p-12 text-center text-cashew-600">Loading cart...</p>;
  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-12 text-center">
        <p className="text-cashew-700">Your cart is empty.</p>
        <Link href="/" className="mt-4 inline-block rounded bg-cashew-700 px-4 py-2 text-white">
          Continue shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="mb-6 text-2xl font-bold text-cashew-800">Your cart</h1>
      <ul className="divide-y divide-cashew-100 overflow-hidden rounded-xl bg-white shadow-sm">
        {cart.items.map((it) => (
          <li key={it.variant_id} className="flex items-center gap-4 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.image_url} alt={it.product_name} className="h-16 w-16 rounded object-cover" />
            <div className="flex-1">
              <p className="font-semibold text-cashew-800">{it.product_name}</p>
              <p className="text-xs text-cashew-500">{it.product_sku} · {it.pack_size_g}g · ₹{it.unit_price_inr}/pack</p>
              {!it.in_stock && <p className="text-xs text-red-600">Not enough stock</p>}
            </div>
            <input
              type="number"
              min={1}
              value={it.qty}
              onChange={(e) => setQty(it.variant_id, Math.max(1, parseInt(e.target.value || "1", 10)))}
              className="w-16 rounded border-cashew-200 px-2 py-1 text-center"
            />
            <p className="w-20 text-right font-semibold text-cashew-700">₹{it.line_total_inr.toFixed(2)}</p>
            <button onClick={() => remove(it.variant_id)} className="text-xs text-red-600 hover:underline">
              remove
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-6 space-y-1 rounded-xl bg-white p-5 text-right shadow-sm">
        <p className="text-cashew-600">Subtotal: ₹{cart.subtotal_inr.toFixed(2)}</p>
        <p className="text-cashew-600">
          Shipping: {cart.shipping_inr === 0 ? <span className="text-green-700">FREE</span> : `₹${cart.shipping_inr.toFixed(2)}`}
        </p>
        <p className="text-cashew-600">Tax: ₹{cart.tax_inr.toFixed(2)}</p>
        <p className="text-xl font-bold text-cashew-800">Total: ₹{cart.total_inr.toFixed(2)}</p>
        <button
          onClick={() => router.push("/checkout")}
          className="mt-3 rounded-lg bg-cashew-700 px-6 py-2.5 text-white"
        >
          Proceed to checkout
        </button>
      </div>
    </div>
  );
}
