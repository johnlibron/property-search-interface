import { activeFilterCount, EMPTY_FILTERS, parseFilters, toApiQuery, toSearchString } from "@/lib/search-params";

describe("search params", () => {
  it("round-trips filters through the URL", () => {
    const filters = {
      ...EMPTY_FILTERS,
      q: "richmond",
      minPrice: 500000,
      maxPrice: 900000,
      minBedrooms: 3,
      propertyTypes: ["house" as const, "townhouse" as const],
      sort: "price_asc" as const,
      nearSuburbId: 4,
      radiusKm: 5,
    };
    expect(parseFilters(new URLSearchParams(toSearchString(filters)))).toEqual({ ...filters, statuses: [], minBathrooms: undefined });
  });

  it("drops invalid values instead of failing", () => {
    const filters = parseFilters({ min_price: "lots", property_types: "house,castle", sort: "random", radius_km: "-1" });
    expect(filters).toMatchObject({ minPrice: undefined, propertyTypes: ["house"], sort: "newest", radiusKm: undefined });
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
