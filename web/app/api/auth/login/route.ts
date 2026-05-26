import { NextResponse } from "next/server";
import { API_INTERNAL } from "@/lib/auth/config";
import { setAuthCookies } from "@/lib/auth/server";

export async function POST(req: Request) {
  const body = await req.json();
  const res = await fetch(`${API_INTERNAL}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    return NextResponse.json(await res.json().catch(() => ({})), { status: res.status });
  }
  const tokens = await res.json();
  await setAuthCookies(tokens);
  return NextResponse.json({ ok: true });
}
