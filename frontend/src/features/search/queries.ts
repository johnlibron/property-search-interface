import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { propertiesApi } from "@/lib/api/properties";
import { toApiQuery, type SearchFilters } from "@/lib/search-params";

export const propertyKeys = {
  all: ["properties"] as const,
  searches: () => [...propertyKeys.all, "search"] as const,
  // Keyed by the normalised API query, so equivalent filters share one cache entry.
  search: (filters: SearchFilters) => [...propertyKeys.searches(), toApiQuery(filters)] as const,
  facets: () => [...propertyKeys.all, "facets"] as const,
  detail: (id: number) => [...propertyKeys.all, "detail", id] as const,
};

export const searchQueryOptions = (filters: SearchFilters, init?: RequestInit) =>
  infiniteQueryOptions({
    queryKey: propertyKeys.search(filters),
    queryFn: ({ pageParam, signal }) => propertiesApi.search(filters, pageParam, signal, init),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.next_cursor,
  });

export const facetsQueryOptions = (init?: RequestInit) =>
  queryOptions({
    queryKey: propertyKeys.facets(),
    queryFn: ({ signal }) => propertiesApi.facets(signal, init),
    staleTime: 5 * 60_000,
  });
