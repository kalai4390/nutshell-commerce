import { storageGet, storageRemove, storageSet } from "../auth/storage";

/**
 * Anonymous cart identity.
 *
 * The API is intentionally cookie-free so it can serve mobile clients. For guests
 * it returns an `anon_id` on every cart response; the client must persist that id
 * and echo it back via the `X-Anon-Cart-Id` header so the same cart is found on
 * later requests (and across cold starts). Browsers get this for free via the
 * Next.js httpOnly cookie proxy — on mobile we manage it ourselves here.
 */
const ANON_CART_KEY = "nutshell.anonCart";

let anonCartId: string | null = null;
let hydrated = false;

/** Load the persisted anon cart id once at app start. */
export async function hydrateAnonCart(): Promise<void> {
  if (hydrated) return;
  try {
    anonCartId = await storageGet(ANON_CART_KEY);
  } catch {
    anonCartId = null;
  }
  hydrated = true;
}

export function getAnonCartId(): string | null {
  return anonCartId;
}

/** Persist (or clear) the anon cart id returned by the API. */
export async function setAnonCartId(id: string | null): Promise<void> {
  anonCartId = id;
  try {
    if (id) await storageSet(ANON_CART_KEY, id);
    else await storageRemove(ANON_CART_KEY);
  } catch {
    /* persistence is best-effort; the in-memory value still works this session */
  }
}
