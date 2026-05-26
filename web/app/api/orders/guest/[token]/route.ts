import { NextResponse } from "next/server";
import { API_INTERNAL } from "@/lib/auth/config";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const res = await fetch(`${API_INTERNAL}/orders/guest/${token}`, { cache: "no-store" });
  return NextResponse.json(await res.json(), { status: res.status });
}
