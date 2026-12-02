import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { EMPTY_FILTERS, type SearchFilters as Filters } from "@/lib/search-params";
import { renderWithProviders } from "@/test/render";
import { facetsHandler, typeCountsHandler } from "@/test/search-handlers";
import { API, server } from "@/test/server";
import { SearchFilters } from "../SearchFilters";

const lastResult = (fn: jest.Mock) => fn.mock.results.at(-1)?.value;

/** What the last onChange call does to `filters` (onChange may get an updater). */
const lastUpdateOf = (fn: jest.Mock, filters: Filters) => {
  const update = fn.mock.calls.at(-1)![0] as Filters | ((current: Filters) => Filters);
  return typeof update === "function" ? update(filters) : update;
};

/** Opens the dropdown labelled `label` and clicks the option named `option`. */
async function pick(label: string, option: string) {
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.click(within(screen.getByRole("listbox", { name: label })).getByRole("option", { name: option }));
}

beforeEach(() =>
  server.use(facetsHandler, typeCountsHandler(), http.post(`${API}/auth/refresh`, () => HttpResponse.json({ error: { code: "x", message: "x" } }, { status: 401 }))),
);

// onChange receives either new filters or an updater; record what they resolve to.
function setup(filters: Filters = EMPTY_FILTERS) {
  const onChange = jest.fn((update: Filters | ((current: Filters) => Filters)) => (typeof update === "function" ? update(filters) : update));
  const utils = renderWithProviders(<SearchFilters filters={filters} onChange={onChange} />);
  return { onChange, ...utils };
}

it("toggles property types and shows their counts", async () => {
  const { onChange } = setup({ ...EMPTY_FILTERS, propertyTypes: ["apartment"] });
  expect(await screen.findByText("10")).toBeInTheDocument();

  await userEvent.click(screen.getByLabelText(/House/));
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ propertyTypes: ["apartment", "house"] }));

  await userEvent.click(screen.getByLabelText(/Apartment/));
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ propertyTypes: [] }));
});

it("searches a typed price range, reading 500k and 1.5m", async () => {
  const { onChange } = setup();
  const min = screen.getByLabelText("Minimum price");
  await userEvent.type(min, "500k");
  await userEvent.tab();
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ minPrice: 500_000, maxPrice: undefined }));
  expect(min).toHaveValue("500,000");

  await userEvent.type(screen.getByLabelText("Maximum price"), "1.5m{Enter}");
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ minPrice: 500_000, maxPrice: 1_500_000 }));
});

it("searches half a second after a price stops changing", async () => {
  jest.useFakeTimers();
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  const { onChange } = setup();

  await user.type(screen.getByLabelText("Maximum price"), "900000");
  act(() => jest.advanceTimersByTime(499));
  expect(onChange).not.toHaveBeenCalled();
  act(() => jest.advanceTimersByTime(1));
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ maxPrice: 900_000 }));
  jest.useRealTimers();
});

it("doesn't search with an invalid or reversed price range", async () => {
  const { onChange } = setup();
  const min = screen.getByLabelText("Minimum price");
  await userEvent.type(min, "lots{Enter}");
  expect(screen.getByText("Enter a price such as 750000, 750k or 1.5m.")).toBeInTheDocument();
  expect(min).toHaveAttribute("aria-invalid", "true");

  await userEvent.clear(min);
  await userEvent.type(min, "2m");
  await userEvent.type(screen.getByLabelText("Maximum price"), "1m{Enter}");
  expect(screen.getByText("The minimum is above the maximum.")).toBeInTheDocument();
  // Leaving the minimum searched for "2m" alone; the reversed range never goes out.
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ minPrice: 2_000_000, maxPrice: undefined }));
});

it("counts each type against the other filters, not the ticked types or the sort", async () => {
  const seen: URL[] = [];
  server.use(typeCountsHandler((url) => (url.searchParams.get("max_price") ? { house: 3, apartment: 1 } : { house: 10, apartment: 4 }), seen));
  const filters = { ...EMPTY_FILTERS, propertyTypes: ["house" as const], sort: "price_asc" as const };
  const { rerender, onChange } = setup(filters);
  expect(await screen.findByText("10")).toBeInTheDocument();
  expect(seen.at(-1)!.search).toBe("");

  rerender(<SearchFilters filters={{ ...filters, maxPrice: 600_000 }} onChange={onChange} />);
  expect(await screen.findByText("3")).toBeInTheDocument();
  expect(screen.getByLabelText(/Apartment/)).toHaveAccessibleName("Apartment 1");
  expect(seen.at(-1)!.search).toBe("?max_price=600000");
});


it("sets the minimum bedrooms", async () => {
  const { onChange } = setup();
  await pick("Bedrooms", "3+");
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ minBedrooms: 3 }));
});

it("debounces the text search", async () => {
  jest.useFakeTimers();
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  const { onChange } = setup();

  await user.type(screen.getByLabelText("Address, suburb or postcode"), "Richmond");
  expect(onChange).not.toHaveBeenCalled();

  act(() => jest.advanceTimersByTime(300));
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ q: "Richmond" }));
  jest.useRealTimers();
});

it("includes sold properties when ticked", async () => {
  const { onChange } = setup();
  await userEvent.click(screen.getByLabelText("Include sold properties"));
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ statuses: ["active", "under_offer", "sold"] }));
});

it("clears filters but keeps the sort", async () => {
  const { onChange } = setup({ ...EMPTY_FILTERS, minBedrooms: 2, propertyTypes: ["land"], sort: "price_desc" });
  await userEvent.click(screen.getByRole("button", { name: "Clear filters (2)" }));
  expect(lastResult(onChange)).toEqual({ ...EMPTY_FILTERS, sort: "price_desc" });
});

it("searches near a suburb with a default 10 km radius, then a typed one", async () => {
  const { onChange, rerender } = setup();
  expect(screen.getByLabelText("Search radius")).toBeDisabled();

  await userEvent.type(screen.getByRole("combobox", { name: "Near suburb" }), "rich");
  await userEvent.click(await screen.findByRole("option", { name: /Richmond/ }));
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ nearSuburbId: 1, radiusKm: 10 }));

  const nearRichmond = { ...EMPTY_FILTERS, nearSuburbId: 1, radiusKm: 10 };
  rerender(<SearchFilters filters={nearRichmond} onChange={onChange} />);
  const radius = screen.getByLabelText("Search radius");
  expect(radius).toBeEnabled();
  expect(radius).toHaveValue("10");

  await userEvent.clear(radius);
  await userEvent.type(radius, "25{Enter}");
  expect(lastUpdateOf(onChange, nearRichmond)).toEqual(expect.objectContaining({ nearSuburbId: 1, radiusKm: 25 }));
});

it("rejects a radius outside 1–100 km and puts the current one back", async () => {
  const { onChange } = setup({ ...EMPTY_FILTERS, nearSuburbId: 1, radiusKm: 10 });
  const radius = screen.getByLabelText("Search radius");
  await userEvent.clear(radius);
  await userEvent.type(radius, "250");
  expect(screen.getByText("Enter 1–100 km.")).toBeInTheDocument();

  await userEvent.tab();
  expect(radius).toHaveValue("10");
  expect(onChange).not.toHaveBeenCalled();
});

it("narrows the suburb list as you type a name or postcode", async () => {
  const { onChange } = setup();
  const field = screen.getByRole("combobox", { name: "Near suburb" });
  await userEvent.click(field);
  const list = await screen.findByRole("listbox", { name: "Suburbs" });
  await waitFor(() => expect(within(list).getAllByRole("option")).toHaveLength(3));
  const groups = within(list).getAllByRole("group");
  expect(groups[0]).toHaveAccessibleName("New South Wales");
  expect(groups[1]).toHaveAccessibleName("Victoria");
  expect(groups[0]).toHaveTextContent("Chatswood");
  expect(groups[1]).toHaveTextContent("Richmond");

  await userEvent.type(field, "206");
  expect(within(list).getAllByRole("option")).toHaveLength(1);
  expect(within(list).getByRole("option")).toHaveTextContent("Chatswood2067");

  await userEvent.clear(field);
  await userEvent.type(field, "zzz");
  expect(within(list).queryAllByRole("option")).toHaveLength(0);
  expect(within(list).getByText("No suburbs match “zzz”")).toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});

it("picks a suburb with the keyboard and clears it", async () => {
  const { onChange, rerender } = setup();
  await screen.findByText("10"); // facets loaded
  const field = screen.getByRole("combobox", { name: "Near suburb" });
  await userEvent.type(field, "chats{ArrowDown}{ArrowUp}{Enter}");
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ nearSuburbId: 2 }));
  expect(field).toHaveAttribute("aria-expanded", "false");

  const nearChatswood = { ...EMPTY_FILTERS, nearSuburbId: 2, radiusKm: 10 };
  rerender(<SearchFilters filters={nearChatswood} onChange={onChange} />);
  expect(field).toHaveValue("Chatswood NSW");
  await userEvent.click(screen.getByRole("button", { name: "Clear suburb" }));
  expect(lastUpdateOf(onChange, nearChatswood)).toEqual(expect.objectContaining({ nearSuburbId: undefined }));

  // Escape gives up on what was typed and shows the chosen suburb again.
  await userEvent.type(field, "box{Escape}");
  expect(field).toHaveValue("Chatswood NSW");
});
