import { act, render, renderHook, screen } from "@testing-library/react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { navigationMock, setSearchParams } from "@/test/next-navigation";
import { lastSearchHref, rememberSearch, returnPath } from "../last-search";
import { SearchLink } from "../SearchLink";
import { useSearchFilters } from "../useSearchFilters";

jest.mock("next/navigation", () => navigationMock);

beforeEach(() => {
  window.sessionStorage.clear();
  rememberSearch("");
});

const searchLink = () => screen.getByRole("link", { name: "Back to search" });

it("goes to the plain search page when no search has been made", () => {
  render(<SearchLink>Back to search</SearchLink>);
  expect(searchLink()).toHaveAttribute("href", "/");
});

it("returns to the last search, filters and sort included", () => {
  setSearchParams("min_price=500000&property_types=house&sort=price_asc");
  renderHook(() => useSearchFilters());

  render(<SearchLink>Back to search</SearchLink>);
  expect(searchLink()).toHaveAttribute("href", "/?min_price=500000&property_types=house&sort=price_asc");
});

it("follows the search as it changes, and clearing the filters clears it", () => {
  render(<SearchLink>Back to search</SearchLink>);
  setSearchParams("min_bedrooms=3");
  const { rerender } = renderHook(() => useSearchFilters());
  expect(searchLink()).toHaveAttribute("href", "/?min_bedrooms=3");

  setSearchParams("");
  rerender();
  expect(searchLink()).toHaveAttribute("href", "/");
});

it("remembers the search as the app reads it, without unknown or invalid params", () => {
  setSearchParams("min_bedrooms=abc&utm_source=mail&property_types=house,castle");
  renderHook(() => useSearchFilters());
  expect(lastSearchHref()).toBe("/?property_types=house");
});

it("keeps the last search in sessionStorage, so it survives reloading another page", () => {
  rememberSearch("?min_bedrooms=3");
  expect(window.sessionStorage.getItem("property-search:last-search")).toBe("?min_bedrooms=3");
});

it("still works when sessionStorage is unavailable", () => {
  const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("SecurityError");
  });
  const getItem = jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("SecurityError");
  });
  act(() => rememberSearch("?q=Box+Hill"));
  expect(lastSearchHref()).toBe("/?q=Box+Hill");
  setItem.mockRestore();
  getItem.mockRestore();
});

it("signing in from the search page returns to the search; from other pages, to that page", () => {
  rememberSearch("?min_bedrooms=3");
  expect(returnPath("/")).toBe("/?min_bedrooms=3");
  expect(returnPath("/watchlist")).toBe("/watchlist");
  expect(returnPath("/properties/7")).toBe("/properties/7");
});

it("the header's logo and Search link both return to the last search", () => {
  rememberSearch("?min_bedrooms=3");
  render(<SiteHeader />);
  expect(screen.getByRole("link", { name: "Search" })).toHaveAttribute("href", "/?min_bedrooms=3");
  expect(screen.getByRole("link", { name: /^Property/ })).toHaveAttribute("href", "/?min_bedrooms=3");
  expect(screen.getByRole("link", { name: "Watchlist" })).toHaveAttribute("href", "/watchlist");
});
