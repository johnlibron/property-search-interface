"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { savedSearchesApi } from "@/lib/api/saved-searches";
import type { SearchFilters } from "@/lib/search-params";

export const savedSearchesKey = ["saved-searches"] as const;

export function useSavedSearches() {
  const { status } = useAuth();
  return useQuery({
    queryKey: savedSearchesKey,
    queryFn: ({ signal }) => savedSearchesApi.list(signal),
    enabled: status === "authenticated",
  });
}

export function useSaveSearch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ name, filters }: { name: string; filters: SearchFilters }) => savedSearchesApi.create(name, filters),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: savedSearchesKey }),
  });
}

export function useDeleteSavedSearch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => savedSearchesApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: savedSearchesKey }),
  });
}
