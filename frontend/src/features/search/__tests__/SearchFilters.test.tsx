import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { EMPTY_FILTERS, type SearchFilters as Filters } from "@/lib/search-params";
import { renderWithProviders } from "@/test/render";
import { facetsHandler } from "@/test/search-handlers";
import { API, server } from "@/test/server";
import { SearchFilters } from "../SearchFilters";

const lastResult = (fn: jest.Mock) => fn.mock.results.at(-1)?.value;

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
  await userEvent.selectOptions(screen.getByLabelText("Minimum price"), "500000");
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ minPrice: 500000 }));

  await userEvent.selectOptions(screen.getByLabelText("Bedrooms"), "3");
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ minBedrooms: 3 }));
});

it("disables max prices below the chosen minimum", () => {
  setup({ ...EMPTY_FILTERS, minPrice: 1_000_000 });
  const [inMinList, inMaxList] = screen.getAllByRole("option", { name: "$750K" });
  expect(inMinList).toBeEnabled();
  expect(inMaxList).toBeDisabled();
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
  await screen.findByRole("option", { name: "Richmond" });
  expect(screen.getByLabelText("Search radius")).toBeDisabled();

  await userEvent.selectOptions(screen.getByLabelText("Near suburb"), "Richmond");
  expect(lastResult(onChange)).toEqual(expect.objectContaining({ nearSuburbId: 1, radiusKm: 10 }));

  const nearRichmond = { ...EMPTY_FILTERS, nearSuburbId: 1, radiusKm: 10 };
  rerender(<SearchFilters filters={nearRichmond} onChange={onChange} />);
  await userEvent.selectOptions(screen.getByLabelText("Search radius"), "5 km");
  const update = onChange.mock.calls.at(-1)![0] as (f: Filters) => Filters;
  expect(update(nearRichmond)).toEqual(expect.objectContaining({ nearSuburbId: 1, radiusKm: 5 }));
});

it("groups the suburbs under their states, NSW first", async () => {
  setup();
  await screen.findByRole("option", { name: "Richmond" });
  const groups = screen.getAllByRole("group").filter((el) => el.tagName === "OPTGROUP");
  expect(groups.map((g) => g.getAttribute("label"))).toEqual(["New South Wales", "Victoria"]);
  expect(groups[0]).toHaveTextContent("Chatswood");
  expect(groups[1]).toHaveTextContent("Richmond");
});
