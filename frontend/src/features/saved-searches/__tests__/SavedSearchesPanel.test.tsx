import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { EMPTY_FILTERS } from "@/lib/search-params";
import { session } from "@/test/fixtures";
import { navigationMock } from "@/test/next-navigation";
import { renderWithProviders } from "@/test/render";
import { API, server } from "@/test/server";
import { SavedSearchesPanel } from "../SavedSearchesPanel";

jest.mock("next/navigation", () => navigationMock);

const filters = { ...EMPTY_FILTERS, propertyTypes: ["house" as const], minBedrooms: 3, nearSuburbIds: [1, 2], radiusKm: 5 };

function backend() {
  let searches: { id: number; name: string; filters: Record<string, string | number | number[]>; created_at: string; updated_at: string }[] = [
    { id: 1, name: "Cheap units", filters: { property_types: "apartment", max_price: 500000 }, created_at: "", updated_at: "" },
    // Saved before several suburbs could be chosen.
    { id: 3, name: "Near Richmond", filters: { near_suburb_id: 1, radius_km: 5 }, created_at: "", updated_at: "" },
  ];
  const posted: unknown[] = [];
  server.use(
    http.post(`${API}/auth/refresh`, () => HttpResponse.json(session())),
    http.get(`${API}/saved_searches`, () => HttpResponse.json({ data: searches })),
    http.post(`${API}/saved_searches`, async ({ request }) => {
      const body = (await request.json()) as { saved_search: { name: string; filters: Record<string, string | number | number[]> } };
      posted.push(body);
      const created = { id: 2, ...body.saved_search, created_at: "", updated_at: "" };
      searches = [created, ...searches];
      return HttpResponse.json({ data: created }, { status: 201 });
    }),
    http.delete(`${API}/saved_searches/:id`, ({ params }) => {
      searches = searches.filter((s) => s.id !== Number(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return { posted };
}

it("links each saved search to its results", async () => {
  backend();
  renderWithProviders(<SavedSearchesPanel filters={EMPTY_FILTERS} />);
  expect(await screen.findByRole("link", { name: "Cheap units" })).toHaveAttribute("href", "/?max_price=500000&property_types=apartment");
  expect(screen.getByRole("link", { name: "Near Richmond" })).toHaveAttribute("href", "/?near_suburb_ids=1&radius_km=5");
});

it("saves the current filters under a name", async () => {
  const { posted } = backend();
  renderWithProviders(<SavedSearchesPanel filters={filters} />);

  await userEvent.click(await screen.findByRole("button", { name: "Save this search" }));
  await userEvent.type(screen.getByLabelText("Name this search"), "Family homes near Richmond");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByRole("link", { name: "Family homes near Richmond" })).toBeInTheDocument();
  expect(posted[0]).toEqual({
    saved_search: {
      name: "Family homes near Richmond",
      filters: { min_bedrooms: 3, property_types: ["house"], near_suburb_ids: [1, 2], radius_km: 5 },
    },
  });
  expect(screen.getByText("Search saved")).toBeInTheDocument();
});

it("shows the API's reason when saving fails", async () => {
  backend();
  server.use(
    http.post(`${API}/saved_searches`, () =>
      HttpResponse.json({ error: { code: "validation_failed", message: "Name has already been taken" } }, { status: 422 }),
    ),
  );
  renderWithProviders(<SavedSearchesPanel filters={filters} />);

  await userEvent.click(await screen.findByRole("button", { name: "Save this search" }));
  await userEvent.type(screen.getByLabelText("Name this search"), "Cheap units");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Name has already been taken");
});

it("deletes a saved search", async () => {
  backend();
  renderWithProviders(<SavedSearchesPanel filters={EMPTY_FILTERS} />);

  await userEvent.click(await screen.findByRole("button", { name: "Delete saved search Cheap units" }));
  await waitFor(() => expect(screen.queryByRole("link", { name: "Cheap units" })).not.toBeInTheDocument());
});

it("can't save without filters", async () => {
  backend();
  renderWithProviders(<SavedSearchesPanel filters={EMPTY_FILTERS} />);
  expect(await screen.findByRole("button", { name: "Save this search" })).toBeDisabled();
});

it("asks signed-out users to sign in", async () => {
  server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.json({ error: { code: "x", message: "x" } }, { status: 401 })));
  renderWithProviders(<SavedSearchesPanel filters={filters} />);
  expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute("href", expect.stringContaining("/login?next="));
});
