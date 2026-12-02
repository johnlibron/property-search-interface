"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useToast } from "@/components/ui/toast/ToastProvider";
import { errorMessage } from "@/lib/api/client";
import type { Property, WatchlistItem } from "@/lib/api/schemas";
import { watchlistApi } from "@/lib/api/watchlist";
import { useAuth } from "@/features/auth/AuthProvider";

export const watchlistKey = ["watchlist"] as const;

export function useWatchlist() {
  const { status } = useAuth();
  return useQuery({
    queryKey: watchlistKey,
    queryFn: ({ signal }) => watchlistApi.list(signal),
    enabled: status === "authenticated",
  });
}

/**
 * Whether one property is watched. The `select` narrows the watchlist to a
 * boolean, so a card only re-renders when its own answer changes.
 */
export function useIsWatched(propertyId: number) {
  const { status } = useAuth();
  const select = useCallback((items: WatchlistItem[]) => items.some((item) => item.property_id === propertyId), [propertyId]);
  const { data } = useQuery({
    queryKey: watchlistKey,
    queryFn: ({ signal }) => watchlistApi.list(signal),
    enabled: status === "authenticated",
    select,
  });
  return data ?? false;
}

type ToggleVars = { property: Property; watch: boolean };

/** Adds or removes optimistically; rolls back and explains if the API refuses. */
export function useToggleWatch() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: ({ property, watch }: ToggleVars) => (watch ? watchlistApi.add(property.id) : watchlistApi.remove(property.id)),

    onMutate: async ({ property, watch }) => {
      await queryClient.cancelQueries({ queryKey: watchlistKey });
      const previous = queryClient.getQueryData<WatchlistItem[]>(watchlistKey);
      queryClient.setQueryData<WatchlistItem[]>(watchlistKey, (items = []) =>
        watch
          ? [{ id: -property.id, property_id: property.id, created_at: new Date().toISOString(), property }, ...items.filter((i) => i.property_id !== property.id)]
          : items.filter((i) => i.property_id !== property.id),
      );
      return { previous };
    },

    onError: (error, { watch }, context) => {
      queryClient.setQueryData(watchlistKey, context?.previous);
      toast({ tone: "error", title: watch ? "Couldn't save property" : "Couldn't remove property", body: errorMessage(error) });
    },

    onSettled: () => queryClient.invalidateQueries({ queryKey: watchlistKey }),
  });
}
