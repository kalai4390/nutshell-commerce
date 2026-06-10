import Constants from "expo-constants";

/**
 * Where the FastAPI lives. Resolution order:
 *   1. EXPO_PUBLIC_API_URL (set per build channel in eas.json, or via `.env`).
 *   2. `extra.apiUrl` baked into app.json (a fallback for local dev).
 *
 * NEVER put secrets here — anything reachable from this module ships in the bundle.
 */
const fromEnv = process.env.EXPO_PUBLIC_API_URL;
const fromExtra = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;

export const API_URL: string = (fromEnv || fromExtra || "http://localhost:8000").replace(/\/$/, "");

export const SENTRY_DSN: string | null =
  process.env.EXPO_PUBLIC_SENTRY_DSN ||
  ((Constants.expoConfig?.extra as { sentryDsn?: string } | undefined)?.sentryDsn ?? null);

/** Bumped each release; mirrors app.json `expo.version`. */
export const APP_VERSION: string = Constants.expoConfig?.version ?? "0.0.0";
