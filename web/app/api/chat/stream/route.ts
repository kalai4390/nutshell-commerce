import { API_INTERNAL } from "@/lib/auth/config";
import { getAccessToken } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const access = await getAccessToken();
  const body = await req.text();
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (access) headers.Authorization = `Bearer ${access}`;
  const upstream = await fetch(`${API_INTERNAL}/chat/stream`, {
    method: "POST",
    headers,
    body,
    cache: "no-store",
  });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
      connection: "keep-alive",
    },
  });
}
