import { NextResponse } from "next/server";
import { cartFetch } from "@/lib/cart";

export async function POST(req: Request) {
  const body = await req.text();
  const res = await cartFetch("/dev/simulate-paid", { method: "POST", body });
  return NextResponse.json(await res.json(), { status: res.status });
}
