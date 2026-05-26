import { NextResponse } from "next/server";
import { cartFetch, setAnonCartCookie } from "@/lib/cart";

export async function GET() {
  const res = await cartFetch("/cart");
  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

export async function POST(req: Request) {
  const body = await req.text();
  const res = await cartFetch("/cart/items", { method: "POST", body });
  const data = await res.json();
  if (data?.anon_id) await setAnonCartCookie(data.anon_id);
  return NextResponse.json(data, { status: res.status });
}

export async function PUT(req: Request) {
  const body = await req.text();
  const res = await cartFetch("/cart/items", { method: "PUT", body });
  return NextResponse.json(await res.json(), { status: res.status });
}
