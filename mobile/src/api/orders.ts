import { api } from "./client";

export type OrderStatus =
  | "PLACED"
  | "CONFIRMED"
  | "PACKED"
  | "MANIFESTED"
  | "IN_TRANSIT"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED"
  | "RTO_INITIATED"
  | "RTO_DELIVERED"
  | "UNDELIVERED"
  | "REFUNDED";

export type OrderItem = {
  id: string;
  sku_snapshot: string;
  name_snapshot: string;
  pack_size_g: number;
  qty: number;
  unit_price_inr: string;
};

export type Order = {
  id: string;
  order_token: string;
  status: OrderStatus;
  subtotal_inr: string;
  shipping_inr: string;
  tax_inr: string;
  total_inr: string;
  items: OrderItem[];
  shipment?: {
    awb: string;
    current_status: OrderStatus;
    events: { status: OrderStatus; note: string; occurred_at: string }[];
  } | null;
  created_at: string;
};

export type CheckoutInput = {
  full_name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  guest_email?: string;
};

export type CheckoutResponse = {
  order_id: string;
  order_token: string;
  client_secret: string;
  payment_intent_id: string;
};

export const ordersApi = {
  list: () => api<Order[]>("/orders"),
  get: (id: string) => api<Order>(`/orders/${id}`),
  getByToken: (token: string) => api<Order>(`/orders/guest/${token}`, { anonymous: true }),
  checkout: (input: CheckoutInput) =>
    api<CheckoutResponse>("/checkout", { method: "POST", json: input }),
  /** Dev-only fallback when running against the mock-PI flow. */
  simulatePaid: (payment_intent_id: string) =>
    api<{ ok: true }>("/dev/simulate-paid", { method: "POST", json: { payment_intent_id } }),
};
