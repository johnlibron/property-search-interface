"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { Consumer } from "@rails/actioncable";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useToast } from "@/components/ui/toast/ToastProvider";
import { useAuth } from "@/features/auth/AuthProvider";
import { cableMessageSchema } from "@/lib/api/schemas";
import { config } from "@/lib/config";
import { applyPropertyUpdate } from "./apply-property-update";
import { describeChanges } from "./describe-change";
import { recordChange } from "./recent-changes";

export type ConnectionState = "connecting" | "live" | "offline";

// Connection state lives in a tiny module-level store, not context: a changing
// context value would force server-rendered content that's still hydrating to
// re-render on the client (docs/ISSUES.md #20). Only LiveIndicator subscribes.
let connectionState: ConnectionState = "connecting";
const connectionListeners = new Set<() => void>();

function setConnection(next: ConnectionState) {
  if (next === connectionState) return;
  connectionState = next;
  connectionListeners.forEach((listener) => listener());
}

function subscribeConnection(listener: () => void) {
  connectionListeners.add(listener);
  return () => connectionListeners.delete(listener);
}

/**
 * One ActionCable connection for the app.
 *
 * - PropertyUpdatesChannel (everyone): patches the changed listing into the
 *   cached search results and watchlist, and flags its card for a moment.
 * - WatchlistChannel (signed in): a toast for changes to watched properties.
 *
 * The socket URL is read on every (re)connect, so it always carries the
 * latest access token. Signing in or out opens a new connection with the new
 * identity.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { status, user, accessToken } = useAuth();

  const tokenRef = useRef(accessToken);
  useEffect(() => {
    tokenRef.current = accessToken;
  }, [accessToken]);

  const userId = user?.id;
  useEffect(() => {
    if (status === "loading") return;

    let consumer: Consumer | undefined;
    let cancelled = false;

    // Imported in the browser only: the library touches `window` when loaded.
    void import("@rails/actioncable").then(({ createConsumer }) => {
      if (cancelled) return;
      consumer = createConsumer(() =>
        tokenRef.current ? `${config.cableUrl}?token=${encodeURIComponent(tokenRef.current)}` : config.cableUrl,
      );

      consumer.subscriptions.create("PropertyUpdatesChannel", {
        connected: () => setConnection("live"),
        disconnected: () => setConnection("offline"),
        received: (raw: unknown) => {
          const message = cableMessageSchema.safeParse(raw);
          if (!message.success) return;
          applyPropertyUpdate(queryClient, message.data.property);
          recordChange(message.data.property.id, message.data.changes);
        },
      });

      if (userId) {
        consumer.subscriptions.create("WatchlistChannel", {
          received: (raw: unknown) => {
            const message = cableMessageSchema.safeParse(raw);
            const summary = message.success && describeChanges(message.data.changes);
            if (!message.success || !summary) return;
            toast({
              tone: summary.tone === "status" ? "info" : "success",
              title: "Watched property updated",
              body: `${message.data.property.address} ${summary.long}.`,
            });
          },
        });
      }
    });

    return () => {
      cancelled = true;
      consumer?.disconnect();
      setConnection("connecting");
    };
  }, [status, userId, queryClient, toast]);

  return children;
}

export function useConnectionState() {
  return useSyncExternalStore(subscribeConnection, () => connectionState, () => "connecting" as const);
}
