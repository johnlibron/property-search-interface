import { z } from "zod";
import { apiFetch } from "./client";
import { savedSearchSchema } from "./schemas";
import { toApiQuery, type SearchFilters } from "@/lib/search-params";

export const savedSearchesApi = {
  list: (signal?: AbortSignal) =>
    apiFetch("/saved_searches", { schema: z.object({ data: z.array(savedSearchSchema) }), signal }).then((r) => r.data),
  create: (name: string, filters: SearchFilters) =>
    apiFetch("/saved_searches", {
      method: "POST",
      body: { saved_search: { name, filters: toApiQuery(filters) } },
      schema: z.object({ data: savedSearchSchema }),
    }).then((r) => r.data),
  remove: (id: number) => apiFetch(`/saved_searches/${id}`, { method: "DELETE" }),
};
