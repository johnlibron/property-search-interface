"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { authApi } from "@/lib/api/auth";
import { configureApiAuth } from "@/lib/api/client";
import type { Session, User } from "@/lib/api/schemas";

type Status = "loading" | "authenticated" | "anonymous";
type SessionState = { status: Status; user: User | null; accessToken: string | null };

type Actions = {
  login: (email: string, password: string) => Promise<User>;
  register: (input: { name: string; email: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
};

const INITIAL: SessionState = { status: "loading", user: null, accessToken: null };

/**
 * The session lives in a small external store rather than in context state.
 *
 * When a context value changes, React has to look for consumers inside every
 * server-rendered Suspense boundary, including ones still waiting to hydrate,
 * and it gives up on hydrating those and re-renders them on the client. The
 * session check finishes while the search results are still streaming, so
 * that threw the server-rendered results away (docs/ISSUES.md #20).
 *
 * With a store, the context value never changes. Mounted components subscribe
 * through useSyncExternalStore and update on their own, while components that
 * are still hydrating start from the server snapshot (loading) and catch up
 * afterwards.
 */
function createSessionStore() {
  let state = INITIAL;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(next: SessionState) {
      state = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

type SessionStore = ReturnType<typeof createSessionStore>;
const AuthContext = createContext<{ store: SessionStore; actions: Actions } | null>(null);

/** Tabs of the app tell each other about sign-ins and sign-outs on this channel. */
const AUTH_CHANNEL = "property-search:auth";
type AuthBroadcast = { type: "login" } | { type: "logout" };

/**
 * Runs a refresh while holding a lock shared by every tab (Web Locks API), so
 * two tabs never send the same refresh cookie at once. The server treats a
 * reused refresh token as theft and revokes the whole sign-in.
 */
function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) return task();
  return navigator.locks.request("property-search:refresh", task);
}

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
  const [store] = useState(createSessionStore);
  const refreshing = useRef<Promise<string | null> | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Only touches queries that hold data, so the first anonymous load doesn't
  // notify every watch button for nothing.
  const clearUserData = useCallback(() => {
    for (const queryKey of USER_QUERY_KEYS) {
      if (queryClient.getQueryData(queryKey) !== undefined) queryClient.removeQueries({ queryKey });
    }
  }, [queryClient]);

  const endSession = useCallback(() => {
    clearTimeout(refreshTimer.current);
    store.set({ status: "anonymous", user: null, accessToken: null });
    clearUserData();
  }, [store, clearUserData]);

  // Lets the renewal timer call the latest refresh(); set in an effect below.
  const refreshRef = useRef<() => Promise<string | null>>(async () => null);

  const applySession = useCallback(
    (session: Session) => {
      store.set({ status: "authenticated", user: session.user, accessToken: session.access_token });
      clearTimeout(refreshTimer.current);
      const delay = Math.max(session.expires_in * 1000 - REFRESH_LEEWAY_MS, 5_000);
      refreshTimer.current = setTimeout(() => void refreshRef.current(), delay);
    },
    [store],
  );

  /** One refresh at a time: concurrent callers share the same request. */
  const refresh = useCallback(() => {
    refreshing.current ??= withRefreshLock(() => authApi.refresh())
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
    configureApiAuth({ getToken: () => store.get().accessToken, refresh });
  }, [refresh, store]);

  // Restore the session from the refresh cookie on first load.
  useEffect(() => {
    void refresh();
    return () => clearTimeout(refreshTimer.current);
  }, [refresh]);

  // Other tabs share the refresh cookie but not this tab's access token. When
  // one signs out, end the session here too; when one signs in, pick it up.
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const bc = new BroadcastChannel(AUTH_CHANNEL);
    bc.onmessage = (event: MessageEvent<AuthBroadcast>) => {
      if (event.data?.type === "logout") endSession();
      if (event.data?.type === "login") void refresh();
    };
    channel.current = bc;
    return () => {
      bc.close();
      channel.current = null;
    };
  }, [endSession, refresh]);
  const broadcast = useCallback((message: AuthBroadcast) => channel.current?.postMessage(message), []);

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await authApi.login(email, password);
      clearUserData();
      applySession(session);
      broadcast({ type: "login" });
      return session.user;
    },
    [applySession, clearUserData, broadcast],
  );

  const register = useCallback(
    async (input: { name: string; email: string; password: string }) => {
      const session = await authApi.register(input);
      clearUserData();
      applySession(session);
      broadcast({ type: "login" });
      return session.user;
    },
    [applySession, clearUserData, broadcast],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      endSession();
      broadcast({ type: "logout" });
    }
  }, [endSession, broadcast]);

  // Stable for the life of the app: only subscribers re-render on session changes.
  const value = useMemo(() => ({ store, actions: { login, register, logout } }), [store, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): SessionState & Actions {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  const session = useSyncExternalStore(context.store.subscribe, context.store.get, () => INITIAL);
  return { ...session, ...context.actions };
}
