"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthModal } from "@/components/auth/AuthModal";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";

type Cart = { items: any[]; total_inr: number };

const stripePromise = (() => {
  const k = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  return k ? loadStripe(k) : null;
})();

export default function CheckoutClient({ user }: { user: any }) {
  const router = useRouter();
  const [cart, setCart] = useState<Cart | null>(null);
  const [address, setAddress] = useState({
    full_name: user?.name ?? "", phone: user?.phone ?? "", line1: "", line2: "",
    city: "", state: "", pincode: "",
  });
  const [showAuth, setShowAuth] = useState(false);
  const [guestEmail, setGuestEmail] = useState("");
  const [order, setOrder] = useState<{ order_id: string; order_token: string; payment_intent_client_secret: string | null; stripe_payment_intent_id: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/cart").then((r) => r.json()).then(setCart);
  }, []);

  async function placeOrder() {
    setBusy(true); setErr(null);
    try {
      const body: any = { address };
      if (!user) {
        if (!guestEmail) { setShowAuth(true); setBusy(false); return; }
        body.guest_email = guestEmail;
      }
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "checkout failed");
      setOrder(data);
      if (!data.payment_intent_client_secret) {
        // Mock-mode: simulate immediate paid webhook
        await fetch("/api/dev/simulate-paid", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ payment_intent_id: data.stripe_payment_intent_id }),
        });
        router.push(user ? `/orders/${data.order_id}` : `/orders/guest/${data.order_token}`);
      }
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!cart) return <p className="p-12 text-center text-cashew-600">Loading...</p>;
  if (cart.items.length === 0) return <p className="p-12 text-center text-cashew-600">Your cart is empty.</p>;

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="mb-6 text-2xl font-bold text-cashew-800">Checkout</h1>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="space-y-3 rounded-xl bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-cashew-700">Shipping address</h2>
          <Input label="Full name" value={address.full_name} onChange={(v) => setAddress({ ...address, full_name: v })} />
          <Input label="Phone" value={address.phone} onChange={(v) => setAddress({ ...address, phone: v })} />
          <Input label="Address line 1" value={address.line1} onChange={(v) => setAddress({ ...address, line1: v })} />
          <Input label="Address line 2" value={address.line2} onChange={(v) => setAddress({ ...address, line2: v })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="City" value={address.city} onChange={(v) => setAddress({ ...address, city: v })} />
            <Input label="State" value={address.state} onChange={(v) => setAddress({ ...address, state: v })} />
          </div>
          <Input label="PIN code" value={address.pincode} onChange={(v) => setAddress({ ...address, pincode: v })} />

          {!user && (
            <div className="space-y-2 rounded-lg border border-cashew-100 p-3">
              <p className="text-xs text-cashew-600">No account needed — order tracker link will be emailed.</p>
              <Input label="Email (for guest checkout)" value={guestEmail} onChange={setGuestEmail} />
              <button onClick={() => setShowAuth(true)} className="text-xs text-cashew-700 underline">
                Or log in / create account
              </button>
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-xl bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-cashew-700">Order summary</h2>
          <ul className="text-sm">
            {cart.items.map((i: any) => (
              <li key={i.variant_id} className="flex justify-between py-1">
                <span>{i.product_name} ({i.pack_size_g}g) × {i.qty}</span>
                <span>₹{i.line_total_inr.toFixed(2)}</span>
              </li>
            ))}
          </ul>
          <hr />
          <p className="text-right text-lg font-bold text-cashew-800">Total: ₹{cart.total_inr.toFixed(2)}</p>
          {err && <p className="text-sm text-red-600">{err}</p>}
          {!order && (
            <button
              onClick={placeOrder}
              disabled={busy}
              className="w-full rounded-lg bg-cashew-700 px-6 py-2.5 text-white disabled:opacity-50"
            >
              {busy ? "Placing order..." : "Place order & pay"}
            </button>
          )}
          {order?.payment_intent_client_secret && stripePromise && (
            <Elements stripe={stripePromise} options={{ clientSecret: order.payment_intent_client_secret }}>
              <PaymentForm orderId={order.order_id} orderToken={order.order_token} isGuest={!user} />
            </Elements>
          )}
          {order && !order.payment_intent_client_secret && (
            <p className="text-sm text-cashew-600">Mock payment captured — redirecting to your order...</p>
          )}
        </section>
      </div>

      <AuthModal
        open={showAuth}
        onClose={() => setShowAuth(false)}
        onAuthenticated={async () => {
          await fetch("/api/cart/merge", { method: "POST" });
          setShowAuth(false);
          router.refresh();
        }}
        onGuestContinue={({ email }) => {
          setGuestEmail(email);
          setShowAuth(false);
        }}
      />
    </div>
  );
}

function PaymentForm({ orderId, orderToken, isGuest }: { orderId: string; orderToken: string; isGuest: boolean }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true); setErr(null);
    const returnUrl = `${window.location.origin}${isGuest ? `/orders/guest/${orderToken}` : `/orders/${orderId}`}`;
    const { error } = await stripe.confirmPayment({ elements, confirmParams: { return_url: returnUrl } });
    if (error) setErr(error.message || "Payment failed");
    setBusy(false);
  }

  return (
    <form onSubmit={pay} className="space-y-3">
      <PaymentElement />
      <button disabled={busy} className="w-full rounded-lg bg-cashew-700 px-6 py-2.5 text-white disabled:opacity-50">
        {busy ? "Processing..." : "Pay now"}
      </button>
      {err && <p className="text-sm text-red-600">{err}</p>}
    </form>
  );
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-xs uppercase text-cashew-600">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded border border-cashew-200 px-3 py-2"
      />
    </label>
  );
}
