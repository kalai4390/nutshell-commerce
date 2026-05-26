import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/auth/server";

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const url = new URL(req.url);
  const res = await apiFetch(`/farmer/${path.join("/")}${url.search}`);
  return NextResponse.json(await res.json(), { status: res.status });
}

export async function POST(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const body = await req.text();
  const res = await apiFetch(`/farmer/${path.join("/")}`, { method: "POST", body });
  return NextResponse.json(await res.json(), { status: res.status });
}
