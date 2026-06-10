import { api } from "./client";
import type { User } from "../auth/store";

export type TokenResponse = {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
};

export const authApi = {
  register: (input: { email: string; password: string; name?: string; phone?: string }) =>
    api<TokenResponse>("/auth/register", { method: "POST", anonymous: true, json: input }),

  login: (input: { email: string; password: string }) =>
    api<TokenResponse>("/auth/login", { method: "POST", anonymous: true, json: input }),

  me: () => api<User>("/auth/me"),

  logout: (refresh_token: string) =>
    api<void>("/auth/logout", { method: "POST", anonymous: true, json: { refresh_token } }),
};
