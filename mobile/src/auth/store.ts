import { create } from "zustand";
import { clearTokens, loadTokens, saveTokens, type TokenPair } from "./storage";

export type User = {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  role: "customer" | "farmer";
};

type AuthState = {
  ready: boolean;
  tokens: TokenPair | null;
  user: User | null;
  hydrate: () => Promise<void>;
  setSession: (tokens: TokenPair, user: User) => Promise<void>;
  updateTokens: (tokens: TokenPair) => Promise<void>;
  setUser: (user: User | null) => void;
  signOut: () => Promise<void>;
};

export const useAuth = create<AuthState>((set) => ({
  ready: false,
  tokens: null,
  user: null,

  async hydrate() {
    const tokens = await loadTokens();
    set({ tokens, ready: true });
  },

  async setSession(tokens, user) {
    await saveTokens(tokens);
    set({ tokens, user });
  },

  async updateTokens(tokens) {
    await saveTokens(tokens);
    set({ tokens });
  },

  setUser(user) {
    set({ user });
  },

  async signOut() {
    await clearTokens();
    set({ tokens: null, user: null });
  },
}));
