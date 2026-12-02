import { act, renderHook } from "@testing-library/react";
import { EMPTY_FILTERS } from "@/lib/search-params";
import { navigationMock, router, setSearchParams } from "@/test/next-navigation";
import { useSearchFilters } from "../useSearchFilters";

jest.mock("next/navigation", () => navigationMock);

it("reads filters from the URL", () => {
  setSearchParams("min_bedrooms=3&property_types=house");
  const { result } = renderHook(() => useSearchFilters());
  expect(result.current.filters).toMatchObject({ minBedrooms: 3, propertyTypes: ["house"] });
});

it("writes each filter change to the URL as a new history entry, without scrolling", () => {
  const { result } = renderHook(() => useSearchFilters());
  act(() => result.current.setFilters({ ...EMPTY_FILTERS, maxPrice: 900000 }));
  expect(router.push).toHaveBeenCalledWith("/?max_price=900000", { scroll: false });
});

it("adds no history entry when a change leaves the search as it was", () => {
  setSearchParams("min_bedrooms=3");
  const { result } = renderHook(() => useSearchFilters());
  act(() => result.current.setFilters((f) => ({ ...f, minBedrooms: 3 })));
  expect(router.push).not.toHaveBeenCalled();
});

it("applies quick successive updates on top of each other, before the URL catches up", () => {
  const { result } = renderHook(() => useSearchFilters());
  act(() => {
    result.current.setFilters((f) => ({ ...f, nearSuburbIds: [4], radiusKm: 10 }));
    result.current.setFilters((f) => ({ ...f, radiusKm: 5 }));
  });
  expect(router.push).toHaveBeenLastCalledWith("/?near_suburb_ids=4&radius_km=5", { scroll: false });
});
