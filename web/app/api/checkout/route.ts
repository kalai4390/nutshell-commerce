import { NextResponse } from "next/server";
import { cartFetch, clearAnonCartCookie } from "@/lib/cart";

export async function POST(req: Request) {
  const body = await req.text();
  const res = await cartFetch("/checkout", { method: "POST", body });
  const data = await res.json();
  if (res.ok) await clearAnonCartCookie();
  return NextResponse.json(data, { status: res.status });
}
