import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { EMPTY_FILTERS, type SearchFilters as Filters } from "@/lib/search-params";
import { renderWithProviders } from "@/test/render";
import { facetsHandler } from "@/test/search-handlers";
import { API, server } from "@/test/server";
import { SearchFilters } from "../SearchFilters";

const lastResult = (fn: jest.Mock) => fn.mock.results.at(-1)?.value;

/** Opens the dropdown labelled `label` and clicks the option named `option`. */
async function pick(label: string, option: string) {
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.click(within(screen.getByRole("listbox", { name: label })).getByRole("option", { name: option }));
}

beforeEach(() =>
  server.use(facetsHandler, http.post(`${API}/auth/refresh`, () => HttpResponse.json({ error: { code: "x", message: "x" } }, { status: 401 }))),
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

it("sets price range and bedrooms", async () => {
  const { onChange } = setup();
  await pick("Minimum price", "$500K");
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ minPrice: 500000 }));

  await pick("Bedrooms", "3+");
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ minBedrooms: 3 }));
});

it("disables max prices below the chosen minimum", async () => {
  const { onChange } = setup({ ...EMPTY_FILTERS, minPrice: 1_000_000 });
  await userEvent.click(screen.getByLabelText("Maximum price"));
  const maxList = screen.getByRole("listbox", { name: "Maximum price" });
  expect(within(maxList).getByRole("option", { name: "$750K" })).toHaveAttribute("aria-disabled", "true");
  expect(within(maxList).getByRole("option", { name: "$1.5M" })).not.toHaveAttribute("aria-disabled");

  await userEvent.click(within(maxList).getByRole("option", { name: "$750K" }));
  expect(onChange).not.toHaveBeenCalled();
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

it("searches near a suburb with a default 10 km radius, then a chosen one", async () => {
  const { onChange, rerender } = setup();
  await screen.findByText("10"); // facets (suburbs and type counts) have loaded
  expect(screen.getByLabelText("Search radius")).toBeDisabled();

  await pick("Near suburb", "Richmond");
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ nearSuburbId: 1, radiusKm: 10 }));

  const nearRichmond = { ...EMPTY_FILTERS, nearSuburbId: 1, radiusKm: 10 };
  rerender(<SearchFilters filters={nearRichmond} onChange={onChange} />);
  await pick("Search radius", "5 km");
  const update = onChange.mock.calls.at(-1)![0] as (f: Filters) => Filters;
  expect(update(nearRichmond)).toEqual(expect.objectContaining({ nearSuburbId: 1, radiusKm: 5 }));
});

it("groups the suburbs under their states, NSW first", async () => {
  setup();
  await screen.findByText("10");
  await userEvent.click(screen.getByLabelText("Near suburb"));
  const groups = within(screen.getByRole("listbox", { name: "Near suburb" })).getAllByRole("group");
  expect(groups).toHaveLength(2);
  expect(groups[0]).toHaveAccessibleName("New South Wales");
  expect(groups[1]).toHaveAccessibleName("Victoria");
  expect(within(groups[0]).getByRole("option", { name: "Chatswood" })).toBeInTheDocument();
  expect(within(groups[1]).getByRole("option", { name: "Richmond" })).toBeInTheDocument();
});
