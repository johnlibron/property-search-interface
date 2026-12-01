import type { InfiniteData } from "@tanstack/react-query";
import { EMPTY_FILTERS } from "@/lib/search-params";
import type { SearchPage, WatchlistItem } from "@/lib/api/schemas";
import { propertyKeys } from "@/features/search/queries";
import { watchlistKey } from "@/features/watchlist/queries";
import { makeProperty } from "@/test/fixtures";
import { makeTestQueryClient } from "@/test/render";
import { applyPropertyUpdate } from "../apply-property-update";

const page = (data: ReturnType<typeof makeProperty>[]): SearchPage => ({ data, meta: { next_cursor: null, limit: 20, sort: "newest" } });

it("patches the changed listing everywhere it's cached and leaves the rest untouched", () => {
  const qc = makeTestQueryClient();
  const a = makeProperty({ id: 1, price: 900_000, distance_km: 1.2 });
  const b = makeProperty({ id: 2 });
  const c = makeProperty({ id: 3 });
  const pageOne = page([a, b]);
  const pageTwo = page([c]);
  qc.setQueryData<InfiniteData<SearchPage>>(propertyKeys.search(EMPTY_FILTERS), { pages: [pageOne, pageTwo], pageParams: [null, "c1"] });
  qc.setQueryData<WatchlistItem[]>(watchlistKey, [{ id: 9, property_id: 1, created_at: "", property: a }]);

  applyPropertyUpdate(qc, { ...a, price: 850_000, distance_km: undefined });

  const data = qc.getQueryData<InfiniteData<SearchPage>>(propertyKeys.search(EMPTY_FILTERS))!;
  expect(data.pages[0]!.data[0]).toMatchObject({ id: 1, price: 850_000, distance_km: 1.2 });
  expect(data.pages[0]!.data[1]).toBe(b); // same object: its card won't re-render
  expect(data.pages[1]).toBe(pageTwo); // untouched page kept as is
  expect(qc.getQueryData<WatchlistItem[]>(watchlistKey)![0]!.property.price).toBe(850_000);
});

it("leaves caches alone when the listing isn't in them", () => {
  const qc = makeTestQueryClient();
  const cached = { pages: [page([makeProperty({ id: 1 })])], pageParams: [null] };
  qc.setQueryData(propertyKeys.search(EMPTY_FILTERS), cached);

  applyPropertyUpdate(qc, makeProperty({ id: 999 }));

  expect(qc.getQueryData(propertyKeys.search(EMPTY_FILTERS))).toBe(cached);
});
