import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * Hardware-backed credential storage (iOS Keychain / Android Keystore).
 *
 * Why not AsyncStorage:
 *   AsyncStorage is plaintext on disk. A rooted device or a malicious backup can
 *   read it. JWTs MUST live in SecureStore.
 *
 * Why not just keep tokens in memory:
 *   Cold-start UX. Users would have to log in every time the app is killed.
 *
 * Web note:
 *   expo-secure-store has no web backend, so on web (dev preview / PWA) we fall
 *   back to localStorage. Native builds (iOS/Android) always use the secure
 *   hardware-backed store below.
 */

const ACCESS_KEY = "nutshell.access";
const REFRESH_KEY = "nutshell.refresh";

const isWeb = Platform.OS === "web";

async function getItem(key: string): Promise<string | null> {
  if (isWeb) {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (isWeb) {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      /* storage unavailable (private mode) — tokens stay in memory only */
    }
    return;
  }
  await SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
  });
}

async function removeItem(key: string): Promise<void> {
  if (isWeb) {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      /* ignore */
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

/**
 * Generic persisted key/value access on the same platform-aware backend used for
 * tokens (SecureStore on native, localStorage on web). Used for low-sensitivity
 * values like the anonymous cart id that still need to survive cold starts.
 */
export const storageGet = getItem;
export const storageSet = setItem;
export const storageRemove = removeItem;

export type TokenPair = { access: string; refresh: string };

export async function loadTokens(): Promise<TokenPair | null> {
  const [access, refresh] = await Promise.all([getItem(ACCESS_KEY), getItem(REFRESH_KEY)]);
  if (!access || !refresh) return null;
  return { access, refresh };
}

export async function saveTokens(tokens: TokenPair): Promise<void> {
  await Promise.all([setItem(ACCESS_KEY, tokens.access), setItem(REFRESH_KEY, tokens.refresh)]);
}

export async function clearTokens(): Promise<void> {
  await Promise.all([removeItem(ACCESS_KEY), removeItem(REFRESH_KEY)]);
}
