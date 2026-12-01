"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { authApi } from "@/lib/api/auth";
import { configureApiAuth } from "@/lib/api/client";
import type { Session, User } from "@/lib/api/schemas";

type Status = "loading" | "authenticated" | "anonymous";

type AuthContextValue = {
  status: Status;
  user: User | null;
  /** Current access token, for the WebSocket handshake. */
  accessToken: string | null;
  login: (email: string, password: string) => Promise<User>;
  register: (input: { name: string; email: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** Renew this long before the access token expires. */
const REFRESH_LEEWAY_MS = 60_000;
/** Queries that belong to the signed-in user and must not outlive the session. */
export const USER_QUERY_KEYS = [["watchlist"], ["saved-searches"]] as const;

/**
 * Holds the session. The access token lives only in memory (never in
 * localStorage), so injected scripts can't read it from storage. A page reload
 * restores the session through the httpOnly refresh cookie.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const refreshing = useRef<Promise<string | null> | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const clearUserData = useCallback(() => {
    for (const queryKey of USER_QUERY_KEYS) queryClient.removeQueries({ queryKey });
  }, [queryClient]);

  const endSession = useCallback(() => {
    clearTimeout(refreshTimer.current);
    tokenRef.current = null;
    setAccessToken(null);
    setUser(null);
    setStatus("anonymous");
    clearUserData();
  }, [clearUserData]);

  // Declared before applySession so the timer can call it; assigned below.
  const refreshRef = useRef<() => Promise<string | null>>(async () => null);

  const applySession = useCallback((session: Session) => {
    tokenRef.current = session.access_token;
    setAccessToken(session.access_token);
    setUser(session.user);
    setStatus("authenticated");

    clearTimeout(refreshTimer.current);
    const delay = Math.max(session.expires_in * 1000 - REFRESH_LEEWAY_MS, 5_000);
    refreshTimer.current = setTimeout(() => void refreshRef.current(), delay);
  }, []);

  /** One refresh at a time: concurrent callers share the same request. */
  const refresh = useCallback(() => {
    refreshing.current ??= authApi
      .refresh()
      .then((session) => {
        applySession(session);
        return session.access_token;
      })
      .catch(() => {
        endSession();
        return null;
      })
      .finally(() => {
        refreshing.current = null;
      });
    return refreshing.current;
  }, [applySession, endSession]);

  useEffect(() => {
    refreshRef.current = refresh;
    configureApiAuth({ getToken: () => tokenRef.current, refresh });
  }, [refresh]);

  // Restore the session from the refresh cookie on first load.
  useEffect(() => {
    void refresh();
    return () => clearTimeout(refreshTimer.current);
  }, [refresh]);

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await authApi.login(email, password);
      clearUserData();
      applySession(session);
      return session.user;
    },
    [applySession, clearUserData],
  );

  const register = useCallback(
    async (input: { name: string; email: string; password: string }) => {
      const session = await authApi.register(input);
      clearUserData();
      applySession(session);
      return session.user;
    },
    [applySession, clearUserData],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      endSession();
    }
  }, [endSession]);

  const value = useMemo(
    () => ({ status, user, accessToken, login, register, logout }),
    [status, user, accessToken, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
