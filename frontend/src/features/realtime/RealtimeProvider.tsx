"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { Consumer } from "@rails/actioncable";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useToast } from "@/components/ui/toast/ToastProvider";
import { useAuth } from "@/features/auth/AuthProvider";
import { cableMessageSchema } from "@/lib/api/schemas";
import { config } from "@/lib/config";
import { applyPropertyUpdate } from "./apply-property-update";
import { describeChanges } from "./describe-change";
import { recordChange } from "./recent-changes";

export type ConnectionState = "connecting" | "live" | "offline";

const ConnectionContext = createContext<ConnectionState>("connecting");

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
  const [connection, setConnection] = useState<ConnectionState>("connecting");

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

  return <ConnectionContext.Provider value={connection}>{children}</ConnectionContext.Provider>;
}

export function useConnectionState() {
  return useContext(ConnectionContext);
}
