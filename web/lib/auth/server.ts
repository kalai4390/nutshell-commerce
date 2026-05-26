import { cookies } from "next/headers";
import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  API_INTERNAL,
  REFRESH_COOKIE,
  REFRESH_TTL_SECONDS,
} from "./config";

type TokenPair = { access_token: string; refresh_token: string };

const cookieOpts = (maxAge: number) =>
  ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  });

export async function setAuthCookies(tokens: TokenPair) {
  const c = await cookies();
  c.set(ACCESS_COOKIE, tokens.access_token, cookieOpts(ACCESS_TTL_SECONDS));
  c.set(REFRESH_COOKIE, tokens.refresh_token, cookieOpts(REFRESH_TTL_SECONDS));
}

export async function clearAuthCookies() {
  const c = await cookies();
  c.delete(ACCESS_COOKIE);
  c.delete(REFRESH_COOKIE);
}

export async function getAccessToken(): Promise<string | null> {
  const c = await cookies();
  return c.get(ACCESS_COOKIE)?.value ?? null;
}

/**
 * Server-side fetch helper that forwards the user's access token to the API.
 * Use this from Server Components and Route Handlers.
 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const access = await getAccessToken();
  const headers = new Headers(init.headers);
  if (access) headers.set("Authorization", `Bearer ${access}`);
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  return fetch(`${API_INTERNAL}${path}`, { ...init, headers, cache: "no-store" });
}

export async function getCurrentUser(): Promise<
  { id: string; email: string; name: string | null; phone: string | null; role: "customer" | "farmer" } | null
> {
  const access = await getAccessToken();
  if (!access) return null;
  const res = await apiFetch("/auth/me");
  if (!res.ok) return null;
  return res.json();
}
