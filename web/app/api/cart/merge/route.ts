import { NextResponse } from "next/server";
import { cartFetch, clearAnonCartCookie } from "@/lib/cart";

export async function POST() {
  const res = await cartFetch("/cart/merge", { method: "POST" });
  const data = await res.json();
  if (res.ok) await clearAnonCartCookie();
  return NextResponse.json(data, { status: res.status });
}
