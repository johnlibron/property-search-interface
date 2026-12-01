import { z } from "zod";
import { apiFetch } from "./client";
import { watchlistItemSchema } from "./schemas";

export const watchlistApi = {
  list: (signal?: AbortSignal) =>
    apiFetch("/watchlist_items", { schema: z.object({ data: z.array(watchlistItemSchema) }), signal }).then((r) => r.data),
  add: (propertyId: number) =>
    apiFetch("/watchlist_items", { method: "POST", body: { property_id: propertyId }, schema: z.object({ data: watchlistItemSchema }) }).then((r) => r.data),
  remove: (propertyId: number) => apiFetch(`/watchlist_items/${propertyId}`, { method: "DELETE" }),
};
