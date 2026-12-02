import { http, HttpResponse } from "msw";
import type { Property } from "@/lib/api/schemas";
import { API } from "./server";

export const facets = {
  property_types: [
    { value: "house", count: 10 },
    { value: "apartment", count: 4 },
  ],
  statuses: ["active", "under_offer", "sold"],
  price: { min: 300000, max: 5000000 },
  bedrooms: { max: 6 },
  suburbs: [
    { id: 1, name: "Richmond", state: "VIC", postcode: "3121", count: 8 },
    { id: 2, name: "Chatswood", state: "NSW", postcode: "2067", count: 6 },
  ],
  sorts: ["newest", "price_asc", "price_desc"],
};

export const facetsHandler = http.get(`${API}/properties/facets`, () => HttpResponse.json({ data: facets }));

/** Type counts: 10 houses and 4 apartments, or what `counts` returns for the request URL. */
export function typeCountsHandler(counts: (url: URL) => Record<string, number> = () => ({ house: 10, apartment: 4 }), seen: URL[] = []) {
  return http.get(`${API}/properties/type_counts`, ({ request }) => {
    const url = new URL(request.url);
    seen.push(url);
    return HttpResponse.json({ data: Object.entries(counts(url)).map(([value, count]) => ({ value, count })) });
  });
}

/** Serves `pages` in order by cursor ("c1", "c2"…) and records every request URL. */
export function searchHandler(pages: Property[][], seen: URL[] = []) {
  return http.get(`${API}/properties`, ({ request }) => {
    const url = new URL(request.url);
    seen.push(url);
    const index = url.searchParams.get("cursor") ? Number(url.searchParams.get("cursor")!.slice(1)) : 0;
    const page = pages[index] ?? [];
    const hasMore = index + 1 < pages.length;
    return HttpResponse.json({
      data: page,
      meta: {
        next_cursor: hasMore ? `c${index + 1}` : null,
        limit: 20,
        sort: url.searchParams.get("sort") ?? "newest",
        ...(index === 0 ? { total: pages.flat().length } : {}),
      },
    });
  });
}
