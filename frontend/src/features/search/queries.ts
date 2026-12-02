import { infiniteQueryOptions, keepPreviousData, queryOptions } from "@tanstack/react-query";
import { propertiesApi } from "@/lib/api/properties";
import { DEFAULT_SORT, toApiQuery, type SearchFilters } from "@/lib/search-params";

export const propertyKeys = {
  all: ["properties"] as const,
  searches: () => [...propertyKeys.all, "search"] as const,
  // Keyed by the normalised API query, so equivalent filters share one cache entry.
  search: (filters: SearchFilters) => [...propertyKeys.searches(), toApiQuery(filters)] as const,
  facets: () => [...propertyKeys.all, "facets"] as const,
  typeCounts: (filters: SearchFilters) => [...propertyKeys.all, "type-counts", typeCountsQuery(filters)] as const,
  detail: (id: number) => [...propertyKeys.all, "detail", id] as const,
};

/** The type counts don't depend on the ticked types or the sort, so leave them out of the key and request. */
const typeCountsQuery = (filters: SearchFilters) => toApiQuery({ ...filters, propertyTypes: [], sort: DEFAULT_SORT });

export const searchQueryOptions = (filters: SearchFilters, init?: RequestInit) =>
  infiniteQueryOptions({
    queryKey: propertyKeys.search(filters),
    queryFn: ({ pageParam, signal }) => propertiesApi.search(filters, pageParam, signal, init),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.next_cursor,
  });

/** One listing with its history. Live updates invalidate it, so an open detail page refetches. */
export const propertyDetailQueryOptions = (id: number, init?: RequestInit) =>
  queryOptions({
    queryKey: propertyKeys.detail(id),
    queryFn: () => propertiesApi.get(id, init),
  });

export const facetsQueryOptions = (init?: RequestInit) =>
  queryOptions({
    queryKey: propertyKeys.facets(),
    queryFn: ({ signal }) => propertiesApi.facets(signal, init),
    staleTime: 5 * 60_000,
  });

export const typeCountsQueryOptions = (filters: SearchFilters, init?: RequestInit) =>
  queryOptions({
    queryKey: propertyKeys.typeCounts(filters),
    queryFn: ({ signal }) => propertiesApi.typeCounts(typeCountsQuery(filters), signal, init),
    // Keep showing the last counts while the next ones load, instead of blanking them.
    placeholderData: keepPreviousData,
  });
