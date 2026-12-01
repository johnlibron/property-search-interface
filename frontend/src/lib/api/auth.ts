import { apiFetch } from "./client";
import { sessionSchema, userSchema } from "./schemas";
import { z } from "zod";

// Auth endpoints send the refresh-token cookie (withCredentials) and never
// carry a Bearer token themselves.
export const authApi = {
  login: (email: string, password: string) =>
    apiFetch("/auth/login", { method: "POST", body: { email, password }, schema: sessionSchema, withCredentials: true, anonymous: true }),

  register: (user: { name: string; email: string; password: string }) =>
    apiFetch("/auth/register", { method: "POST", body: { user }, schema: sessionSchema, withCredentials: true, anonymous: true }),

  refresh: () => apiFetch("/auth/refresh", { method: "POST", schema: sessionSchema, withCredentials: true, anonymous: true }),

  logout: () => apiFetch("/auth/logout", { method: "DELETE", withCredentials: true, anonymous: true }),

  me: () => apiFetch("/me", { schema: z.object({ user: userSchema }) }),
};
