import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { API_INTERNAL, REFRESH_COOKIE } from "@/lib/auth/config";
import { clearAuthCookies } from "@/lib/auth/server";

export async function POST() {
  // Best-effort server-side revoke so the refresh jti can never be reused.
  const c = await cookies();
  const refresh = c.get(REFRESH_COOKIE)?.value;
  if (refresh) {
    try {
      await fetch(`${API_INTERNAL}/auth/logout`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ refresh_token: refresh }),
        cache: "no-store",
      });
    } catch {
      // Network failure should not block local cookie clear.
    }
  }
  await clearAuthCookies();
  return NextResponse.json({ ok: true });
}
