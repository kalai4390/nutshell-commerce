import { API_URL } from "../config";
import { useAuth } from "../auth/store";
import { clearTokens, saveTokens, type TokenPair } from "../auth/storage";

export class ApiError extends Error {
  constructor(public status: number, public body: unknown, message?: string) {
    super(message ?? `API ${status}`);
  }
}

type Options = RequestInit & {
  /** Skip the Authorization header even if a token is available (used by /auth/*). */
  anonymous?: boolean;
  /** JSON body shorthand — sets content-type and stringifies. */
  json?: unknown;
};

/**
 * Single in-flight refresh promise so concurrent 401s don't all hit /auth/refresh.
 */
let refreshing: Promise<TokenPair | null> | null = null;

async function refreshTokens(): Promise<TokenPair | null> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const current = useAuth.getState().tokens;
    if (!current?.refresh) return null;
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ refresh_token: current.refresh }),
      });
      if (!res.ok) {
        // Either expired/reused/revoked. Force re-login.
        await clearTokens();
        useAuth.setState({ tokens: null, user: null });
        return null;
      }
      const data = (await res.json()) as { access_token: string; refresh_token: string };
      const next: TokenPair = { access: data.access_token, refresh: data.refresh_token };
      await saveTokens(next);
      useAuth.setState({ tokens: next });
      return next;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/**
 * Thin fetch wrapper:
 *   - Prepends API_URL
 *   - Attaches Bearer access token (unless `anonymous`)
 *   - On 401, transparently refreshes once and retries the request
 *   - Throws ApiError on non-2xx so React Query handles error state
 *   - Propagates a trace id so server logs can be correlated to the mobile session
 */
export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const headers = new Headers(opts.headers);
  if (opts.json !== undefined) {
    headers.set("content-type", "application/json");
  }
  // Trace correlation: each request gets a fresh id.
  headers.set("x-request-id", randomId());
  if (!opts.anonymous) {
    const access = useAuth.getState().tokens?.access;
    if (access) headers.set("authorization", `Bearer ${access}`);
  }

  const init: RequestInit = {
    ...opts,
    headers,
    body: opts.json !== undefined ? JSON.stringify(opts.json) : opts.body,
  };

  let res = await fetch(`${API_URL}${path}`, init);

  if (res.status === 401 && !opts.anonymous) {
    const refreshed = await refreshTokens();
    if (refreshed) {
      headers.set("authorization", `Bearer ${refreshed.access}`);
      res = await fetch(`${API_URL}${path}`, { ...init, headers });
    }
  }

  if (!res.ok) {
    const body = await safeJson(res);
    throw new ApiError(res.status, body, `${res.status} ${res.statusText}`);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

async function safeJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function randomId(): string {
  // Lightweight uuid-v4-ish; collision-safe enough for trace correlation.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
