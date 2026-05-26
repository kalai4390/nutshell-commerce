/**
 * Server-only cart helpers. Proxies the anon cart cookie to the API as a header,
 * so the API stays cookie-free.
 */
import { cookies } from "next/headers";
import { ANON_CART_COOKIE, ANON_CART_TTL_SECONDS, API_INTERNAL } from "./auth/config";
import { getAccessToken } from "./auth/server";

export async function cartFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const c = await cookies();
  const access = await getAccessToken();
  const anon = c.get(ANON_CART_COOKIE)?.value;
  const headers = new Headers(init.headers);
  if (access) headers.set("Authorization", `Bearer ${access}`);
  if (anon) headers.set("X-Anon-Cart-Id", anon);
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  return fetch(`${API_INTERNAL}${path}`, { ...init, headers, cache: "no-store" });
}

export async function setAnonCartCookie(anonId: string | null) {
  const c = await cookies();
  if (!anonId) return;
  c.set(ANON_CART_COOKIE, anonId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ANON_CART_TTL_SECONDS,
  });
}

export async function clearAnonCartCookie() {
  const c = await cookies();
  c.delete(ANON_CART_COOKIE);
}
