import { api } from "./client";
import { getAnonCartId, setAnonCartId } from "./anonCart";

export type CartLine = {
  variant_id: string;
  product_sku: string;
  product_name: string;
  image_url: string | null;
  pack_size_g: number;
  unit_price_inr: number;
  qty: number;
  line_total_inr: number;
  in_stock: boolean;
  stock_qty: number;
};

export type Cart = {
  items: CartLine[];
  subtotal_inr: number;
  shipping_inr: number;
  tax_inr: number;
  total_inr: number;
  /** Present for guest carts; the client must echo it back via X-Anon-Cart-Id. */
  anon_id?: string | null;
};

/** Attach the persisted guest cart id so the API resolves the same cart. */
function anonHeaders(): Record<string, string> {
  const id = getAnonCartId();
  return id ? { "X-Anon-Cart-Id": id } : {};
}

/** Persist any anon cart id the API hands back so later requests stay bound. */
async function track(req: Promise<Cart>): Promise<Cart> {
  const cart = await req;
  if (cart && "anon_id" in cart) await setAnonCartId(cart.anon_id ?? null);
  return cart;
}

export const cartApi = {
  get: () => track(api<Cart>("/cart", { headers: anonHeaders() })),
  addItem: (variant_id: string, qty: number) =>
    track(api<Cart>("/cart/items", { method: "POST", json: { variant_id, qty }, headers: anonHeaders() })),
  setQty: (variant_id: string, qty: number) =>
    track(api<Cart>("/cart/items", { method: "PUT", json: { variant_id, qty }, headers: anonHeaders() })),
  removeItem: (variant_id: string) =>
    track(api<Cart>(`/cart/items/${variant_id}`, { method: "DELETE", headers: anonHeaders() })),
  /** Fold the guest cart into the signed-in user's cart. Call right after login. */
  merge: () => track(api<Cart>("/cart/merge", { method: "POST", headers: anonHeaders() })),
};
