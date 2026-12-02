import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { EMPTY_FILTERS } from "@/lib/search-params";
import { makeProperty } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { facetsHandler, searchHandler } from "@/test/search-handlers";
import { API, server } from "@/test/server";
import { PropertyResults } from "../PropertyResults";

const noSession = http.post(`${API}/auth/refresh`, () => HttpResponse.json({ error: { code: "refresh_invalid", message: "x" } }, { status: 401 }));

beforeEach(() => server.use(noSession, facetsHandler));

it("shows a loading skeleton, then the results with the total", async () => {
  server.use(searchHandler([[makeProperty({ address: "1 Swan Street, Richmond VIC 3121", price: 950000 })]]));
  renderWithProviders(<PropertyResults filters={EMPTY_FILTERS} onClearFilters={jest.fn()} />);

  expect(screen.getByRole("status", { name: "Loading properties" })).toBeInTheDocument();
  expect(await screen.findByText("1 Swan Street, Richmond VIC 3121")).toBeInTheDocument();
  expect(screen.getByText("$950,000")).toBeInTheDocument();
  expect(screen.getByText(/property$/)).toHaveTextContent("1 property");
});

it("sends the filters to the API", async () => {
  const seen: URL[] = [];
  server.use(searchHandler([[makeProperty()]], seen));
  const filters = { ...EMPTY_FILTERS, minPrice: 500000, propertyTypes: ["house" as const, "townhouse" as const], sort: "price_asc" as const };
  renderWithProviders(<PropertyResults filters={filters} onClearFilters={jest.fn()} />);

  await screen.findByRole("article");
  expect(Object.fromEntries(seen[0]!.searchParams)).toEqual({ min_price: "500000", property_types: "house,townhouse", sort: "price_asc", limit: "20" });
});

it("loads the next page with the cursor", async () => {
  const seen: URL[] = [];
  server.use(searchHandler([[makeProperty({ address: "Page one" })], [makeProperty({ address: "Page two" })]], seen));
  renderWithProviders(<PropertyResults filters={EMPTY_FILTERS} onClearFilters={jest.fn()} />);

  await screen.findByText("Page one");
  await userEvent.click(screen.getByRole("button", { name: "Load more" }));

  expect(await screen.findByText("Page two")).toBeInTheDocument();
  expect(seen.at(-1)!.searchParams.get("cursor")).toBe("c1");
  expect(screen.getByText("You've reached the end of the results.")).toBeInTheDocument();
});

it("offers to clear filters when nothing matches", async () => {
  server.use(searchHandler([[]]));
  const onClear = jest.fn();
  renderWithProviders(<PropertyResults filters={EMPTY_FILTERS} onClearFilters={onClear} />);

  expect(await screen.findByText("No properties match these filters")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(onClear).toHaveBeenCalled();
});

it("shows an error with a retry that recovers", async () => {
  let fail = true;
  server.use(
    http.get(`${API}/properties`, () =>
      fail
        ? HttpResponse.json({ error: { code: "http_error", message: "Service unavailable" } }, { status: 503 })
        : HttpResponse.json({ data: [makeProperty({ address: "Back online" })], meta: { next_cursor: null, limit: 20, sort: "newest", total: 1 } }),
    ),
  );
  renderWithProviders(<PropertyResults filters={EMPTY_FILTERS} onClearFilters={jest.fn()} />);

  // 5xx is retried twice before the error shows.
  expect(await screen.findByRole("alert", {}, { timeout: 8000 })).toHaveTextContent("Service unavailable");
  fail = false;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Back online")).toBeInTheDocument();
}, 15000);

it("explains invalid filters without retrying", async () => {
  let calls = 0;
  server.use(
    http.get(`${API}/properties`, () => {
      calls += 1;
      return HttpResponse.json({ error: { code: "invalid_search", message: "Some search filters are invalid" } }, { status: 422 });
    }),
  );
  renderWithProviders(<PropertyResults filters={EMPTY_FILTERS} onClearFilters={jest.fn()} />);

  expect(await screen.findByRole("alert")).toHaveTextContent("Some search filters are invalid");
  await waitFor(() => expect(calls).toBe(1));
});

it("doesn't re-render cards when the parent re-renders", async () => {
  server.use(searchHandler([[makeProperty({ id: 101 }), makeProperty({ id: 102 })]]));
  const renders = new Map<number, number>();
  const renderAction = (property: { id: number }) => {
    renders.set(property.id, (renders.get(property.id) ?? 0) + 1);
    return null;
  };
  const { rerender } = renderWithProviders(<PropertyResults filters={EMPTY_FILTERS} onClearFilters={jest.fn()} renderAction={renderAction} />);
  await screen.findAllByRole("article");
  const before = new Map(renders);

  rerender(<PropertyResults filters={EMPTY_FILTERS} onClearFilters={jest.fn()} renderAction={renderAction} />);

  expect(renders).toEqual(before);
});
