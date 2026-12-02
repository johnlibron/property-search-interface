import { apiFetch, type QueryValue } from "./client";
import { facetsSchema, propertyDetailSchema, searchPageSchema, typeCountsSchema } from "./schemas";
import { toApiQuery, type SearchFilters } from "@/lib/search-params";
import { z } from "zod";

export const PAGE_SIZE = 20;

// Search is public: no token, so responses are the same for everyone and cacheable.
export const propertiesApi = {
  search: (filters: SearchFilters, cursor: string | null, signal?: AbortSignal, init?: RequestInit) =>
    apiFetch("/properties", {
      query: { ...toApiQuery(filters), limit: PAGE_SIZE, cursor },
      schema: searchPageSchema,
      anonymous: true,
      signal,
      init,
    }),

  facets: (signal?: AbortSignal, init?: RequestInit) =>
    apiFetch("/properties/facets", { schema: facetsSchema, anonymous: true, signal, init }).then((r) => r.data),

  /** Listings per type for these filters; the API ignores the type filter itself. */
  typeCounts: (query: Record<string, QueryValue>, signal?: AbortSignal, init?: RequestInit) =>
    apiFetch("/properties/type_counts", { query, schema: typeCountsSchema, anonymous: true, signal, init }).then((r) => r.data),

  get: (id: number, init?: RequestInit) =>
    apiFetch(`/properties/${id}`, { schema: z.object({ data: propertyDetailSchema }), anonymous: true, init }).then((r) => r.data),
};
