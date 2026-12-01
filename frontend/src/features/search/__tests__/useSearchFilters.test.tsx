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

it("writes filter changes to the URL without scrolling", () => {
  const { result } = renderHook(() => useSearchFilters());
  act(() => result.current.setFilters({ ...EMPTY_FILTERS, maxPrice: 900000 }));
  expect(router.replace).toHaveBeenCalledWith("/?max_price=900000", { scroll: false });
});

it("applies quick successive updates on top of each other, before the URL catches up", () => {
  const { result } = renderHook(() => useSearchFilters());
  act(() => {
    result.current.setFilters((f) => ({ ...f, nearSuburbId: 4, radiusKm: 10 }));
    result.current.setFilters((f) => ({ ...f, radiusKm: 5 }));
  });
  expect(router.replace).toHaveBeenLastCalledWith("/?near_suburb_id=4&radius_km=5", { scroll: false });
});
