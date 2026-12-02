import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { Property, SearchPage, WatchlistItem } from "@/lib/api/schemas";
import { propertyKeys } from "@/features/search/queries";
import { watchlistKey } from "@/features/watchlist/queries";

/** Copies the fresh fields onto a listing, keeping search-only ones (distance). */
function merge(current: Property, fresh: Property): Property {
  return { ...fresh, distance_km: current.distance_km };
}

/**
 * Patches one changed listing into every cached search page and the
 * watchlist. Untouched pages and listings keep their identity, so memoised
 * cards for other listings don't re-render.
 */
export function applyPropertyUpdate(queryClient: QueryClient, fresh: Property) {
  queryClient.setQueriesData<InfiniteData<SearchPage>>({ queryKey: propertyKeys.searches() }, (data) => {
    if (!data) return data;
    let changed = false;
    const pages = data.pages.map((page) => {
      const index = page.data.findIndex((p) => p.id === fresh.id);
      if (index === -1) return page;
      changed = true;
      const next = page.data.slice();
      next[index] = merge(page.data[index]!, fresh);
      return { ...page, data: next };
    });
    return changed ? { ...data, pages } : data;
  });

  queryClient.setQueryData<WatchlistItem[]>(watchlistKey, (items) => {
    if (!items?.some((item) => item.property_id === fresh.id)) return items;
    return items.map((item) => (item.property_id === fresh.id ? { ...item, property: merge(item.property, fresh) } : item));
  });

  // The detail page shows history too; refetch it next time it's viewed.
  void queryClient.invalidateQueries({ queryKey: propertyKeys.detail(fresh.id) });
}
