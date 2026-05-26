import { NextResponse } from "next/server";
import { cartFetch } from "@/lib/cart";

export async function DELETE(_req: Request, { params }: { params: Promise<{ variant_id: string }> }) {
  const { variant_id } = await params;
  const res = await cartFetch(`/cart/items/${variant_id}`, { method: "DELETE" });
  return NextResponse.json(await res.json(), { status: res.status });
}
