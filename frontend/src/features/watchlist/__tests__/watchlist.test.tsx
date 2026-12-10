import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { makeProperty, session } from "@/test/fixtures";
import { rememberSearch } from "@/features/search/last-search";
import { navigationMock, router, setPathname } from "@/test/next-navigation";
import { renderWithProviders } from "@/test/render";
import { API, server } from "@/test/server";
import { WatchButton } from "../WatchButton";
import { WatchlistView } from "../WatchlistView";

jest.mock("next/navigation", () => navigationMock);

const signedIn = http.post(`${API}/auth/refresh`, () => HttpResponse.json(session()));
const signedOut = http.post(`${API}/auth/refresh`, () => HttpResponse.json({ error: { code: "refresh_invalid", message: "x" } }, { status: 401 }));

function watchlistServer(initial: ReturnType<typeof makeProperty>[]) {
  let items = initial.map((property, i) => ({ id: i + 1, property_id: property.id, created_at: "2026-12-01T00:00:00Z", property }));
  const handlers = {
    list: http.get(`${API}/watchlist_items`, () => HttpResponse.json({ data: items, meta: { count: items.length } })),
    add: http.post(`${API}/watchlist_items`, async ({ request }) => {
      const { property_id } = (await request.json()) as { property_id: number };
      const item = { id: 99, property_id, created_at: "2026-12-01T00:00:00Z", property: makeProperty({ id: property_id }) };
      items = [item, ...items];
      return HttpResponse.json({ data: item }, { status: 201 });
    }),
    remove: http.delete(`${API}/watchlist_items/:id`, ({ params }) => {
      items = items.filter((i) => i.property_id !== Number(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
  };
  server.use(...Object.values(handlers));
  return { items: () => items };
}

describe("WatchButton", () => {
  it("saves a property and shows it as watched", async () => {
    server.use(signedIn);
    const backend = watchlistServer([]);
    const property = makeProperty({ id: 5, address: "5 Rose Street" });
    renderWithProviders(<WatchButton property={property} />);

    const button = await screen.findByRole("button", { name: "Save 5 Rose Street to watchlist" });
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "false"));
    await userEvent.click(button);

    expect(screen.getByRole("button", { name: "Remove 5 Rose Street from watchlist" })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(backend.items().map((i) => i.property_id)).toEqual([5]));
  });

  it("rolls back and explains when the API refuses", async () => {
    server.use(
      signedIn,
      http.get(`${API}/watchlist_items`, () => HttpResponse.json({ data: [], meta: { count: 0 } })),
      http.post(`${API}/watchlist_items`, () =>
        HttpResponse.json({ error: { code: "validation_failed", message: "Watchlist is full (500 properties)" } }, { status: 422 }),
      ),
    );
    renderWithProviders(<WatchButton property={makeProperty({ id: 6, address: "6 Full Street" })} />);

    await userEvent.click(await screen.findByRole("button", { name: /Save 6 Full Street/ }));

    expect(await screen.findByText("Couldn't save property")).toBeInTheDocument();
    expect(screen.getByText("Watchlist is full (500 properties)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save 6 Full Street/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("sends signed-out users to sign in, then back", async () => {
    server.use(signedOut);
    setPathname("/");
    renderWithProviders(<WatchButton property={makeProperty()} />);
    await waitFor(() => expect(screen.getByRole("button")).toBeEnabled());

    await new Promise((r) => setTimeout(r, 20)); // let the session check settle
    await userEvent.click(screen.getByRole("button"));
    expect(router.push).toHaveBeenCalledWith("/login?next=%2F");
  });

  it("brings signed-out users back to the same search, filters included", async () => {
    server.use(signedOut);
    setPathname("/");
    rememberSearch("?min_bedrooms=3&property_types=house");
    renderWithProviders(<WatchButton property={makeProperty()} />);
    await waitFor(() => expect(screen.getByRole("button")).toBeEnabled());

    await new Promise((r) => setTimeout(r, 20)); // let the session check settle
    await userEvent.click(screen.getByRole("button"));
    expect(router.push).toHaveBeenCalledWith(`/login?next=${encodeURIComponent("/?min_bedrooms=3&property_types=house")}`);
    rememberSearch("");
  });
});

describe("WatchlistView", () => {
  it("lists watched properties and removes one", async () => {
    server.use(signedIn);
    watchlistServer([makeProperty({ id: 1, address: "1 Keep Street" }), makeProperty({ id: 2, address: "2 Drop Street" })]);
    renderWithProviders(<WatchlistView />);

    expect(await screen.findByText("1 Keep Street")).toBeInTheDocument();
    expect(screen.getByText(/2 saved properties/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Remove 2 Drop Street from watchlist" }));
    await waitFor(() => expect(screen.queryByText("2 Drop Street")).not.toBeInTheDocument());
    expect(screen.getByText(/1 saved property/)).toBeInTheDocument();
  });

  it("explains an empty watchlist", async () => {
    server.use(signedIn);
    watchlistServer([]);
    renderWithProviders(<WatchlistView />);
    expect(await screen.findByText("Your watchlist is empty")).toBeInTheDocument();
  });
});
