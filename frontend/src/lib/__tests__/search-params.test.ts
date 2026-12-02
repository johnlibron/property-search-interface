import { activeFilterCount, EMPTY_FILTERS, parseFilters, toApiQuery, toSearchString } from "@/lib/search-params";

describe("search params", () => {
  it("round-trips filters through the URL", () => {
    const filters = {
      ...EMPTY_FILTERS,
      q: "richmond",
      minPrice: 500000,
      maxPrice: 900000,
      minBedrooms: 3,
      maxBedrooms: 4,
      propertyTypes: ["house" as const, "townhouse" as const],
      sort: "price_asc" as const,
      nearSuburbIds: [4, 2],
      radiusKm: 5,
    };
    expect(parseFilters(new URLSearchParams(toSearchString(filters)))).toEqual({ ...filters, statuses: [], minBathrooms: undefined });
  });

  it("drops invalid values instead of failing", () => {
    const filters = parseFilters({ min_price: "lots", property_types: "house,castle", sort: "random", radius_km: "-1" });
    expect(filters).toMatchObject({ minPrice: undefined, propertyTypes: ["house"], sort: "newest", radiusKm: undefined });
  });

  it("drops values the API would reject: reversed ranges, a radius or bedrooms out of range", () => {
    expect(parseFilters({ min_price: "900000", max_price: "500000" })).toMatchObject({ minPrice: 900000, maxPrice: undefined });
    expect(parseFilters({ min_bedrooms: "4", max_bedrooms: "2" })).toMatchObject({ minBedrooms: 4, maxBedrooms: undefined });
    expect(parseFilters({ max_bedrooms: "21" }).maxBedrooms).toBeUndefined();
    expect(parseFilters({ near_suburb_ids: "4", radius_km: "500" }).radiusKm).toBeUndefined();
    expect(parseFilters({ near_suburb_ids: "4", radius_km: "0" }).radiusKm).toBeUndefined();
    expect(parseFilters({ min_bedrooms: "0" }).minBedrooms).toBeUndefined();
    expect(parseFilters({ min_bedrooms: "50" }).minBedrooms).toBeUndefined();
    expect(parseFilters({ min_bedrooms: "20", radius_km: "100" })).toMatchObject({ minBedrooms: 20, radiusKm: 100 });
  });

  it("reads several suburbs, skipping bad and repeated ids, and older single-suburb links", () => {
    expect(parseFilters({ near_suburb_ids: "3,x,0,3,7" }).nearSuburbIds).toEqual([3, 7]);
    expect(parseFilters({ near_suburb_ids: "1,2,3,4,5,6,7,8,9,10,11" }).nearSuburbIds).toHaveLength(10);
    expect(parseFilters({ near_suburb_id: "4" }).nearSuburbIds).toEqual([4]);
    expect(toSearchString({ ...EMPTY_FILTERS, nearSuburbIds: [4, 2], radiusKm: 10 })).toBe("?near_suburb_ids=4%2C2&radius_km=10");
  });

  it("serialises equal filters identically regardless of order", () => {
    const a = toSearchString(parseFilters({ property_types: "land,house" }));
    const b = toSearchString(parseFilters({ property_types: "house,land" }));
    expect(a).toBe(b);
  });

  it("leaves defaults out of the API query and the URL", () => {
    expect(toApiQuery(EMPTY_FILTERS)).toEqual({});
    expect(toSearchString(EMPTY_FILTERS)).toBe("");
  });

  it("only sends a radius together with a location", () => {
    expect(toApiQuery({ ...EMPTY_FILTERS, radiusKm: 5 })).toEqual({});
  });

  it("counts active filters, ignoring sort", () => {
    expect(activeFilterCount({ ...EMPTY_FILTERS, sort: "price_desc", minBedrooms: 2, propertyTypes: ["land"] })).toBe(2);
  });
});
