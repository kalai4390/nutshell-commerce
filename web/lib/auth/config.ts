// Cookie names used by the Next.js auth proxy. All httpOnly + sameSite=lax.
export const ACCESS_COOKIE = "cashew_access";
export const REFRESH_COOKIE = "cashew_refresh";
export const ANON_CART_COOKIE = "cashew_anon_cart";

export const ACCESS_TTL_SECONDS = 15 * 60;        // matches API ACCESS_TTL_MIN
export const REFRESH_TTL_SECONDS = 30 * 24 * 3600; // matches API REFRESH_TTL_DAYS
export const ANON_CART_TTL_SECONDS = 30 * 24 * 3600;

export const API_INTERNAL =
  process.env.API_URL_INTERNAL || "http://api:8000";
