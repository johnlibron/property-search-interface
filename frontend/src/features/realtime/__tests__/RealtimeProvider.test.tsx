import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { ToastProvider } from "@/components/ui/toast/ToastProvider";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { PropertyCard } from "@/features/search/PropertyCard";
import { propertyKeys } from "@/features/search/queries";
import { EMPTY_FILTERS } from "@/lib/search-params";
import { makeProperty, session } from "@/test/fixtures";
import { makeTestQueryClient } from "@/test/render";
import { API, server } from "@/test/server";
import { LiveIndicator } from "../LiveIndicator";
import { RealtimeProvider } from "../RealtimeProvider";
import { clearRecentChanges } from "../recent-changes";

type Mixin = { connected?: () => void; disconnected?: () => void; received?: (data: unknown) => void };
const subscriptions = new Map<string, Mixin>();
const urls: string[] = [];
const disconnect = jest.fn();

jest.mock("@rails/actioncable", () => ({
  createConsumer: (url: () => string) => {
    urls.push(url());
    return {
      disconnect,
      subscriptions: { create: (channel: string, mixin: Mixin) => (subscriptions.set(channel, mixin), mixin) },
    };
  },
}));

beforeEach(() => {
  subscriptions.clear();
  urls.length = 0;
  clearRecentChanges();
});

function renderApp(children: React.ReactNode) {
  const queryClient = makeTestQueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <RealtimeProvider>{children}</RealtimeProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return queryClient;
}

const message = (overrides: Partial<ReturnType<typeof makeProperty>>, changes: object[]) => ({
  type: "property.changed",
  property: makeProperty(overrides),
  changes,
});

it("connects anonymously, shows Live, and patches a listing on a public change", async () => {
  server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.json({ error: { code: "x", message: "x" } }, { status: 401 })));
  const listing = makeProperty({ id: 42, address: "42 Live Street", price: 1_100_000 });
  const queryClient = renderApp(
    <>
      <LiveIndicator />
      <PropertyCard property={listing} />
    </>,
  );
  queryClient.setQueryData(propertyKeys.search(EMPTY_FILTERS), {
    pages: [{ data: [listing], meta: { next_cursor: null, limit: 20, sort: "newest" } }],
    pageParams: [null],
  });

  await waitFor(() => expect(subscriptions.has("PropertyUpdatesChannel")).toBe(true));
  expect(urls[0]).toBe("ws://localhost:4000/cable");
  expect(subscriptions.has("WatchlistChannel")).toBe(false);

  act(() => subscriptions.get("PropertyUpdatesChannel")!.connected!());
  expect(screen.getByText("Live")).toBeInTheDocument();

  act(() =>
    subscriptions.get("PropertyUpdatesChannel")!.received!(
      message({ id: 42, address: "42 Live Street", price: 1_078_000 }, [
        { id: 1, kind: "price_changed", from_value: "1100000", to_value: "1078000", created_at: "2026-12-01T00:00:00Z" },
      ]),
    ),
  );

  const cached = queryClient.getQueryData<{ pages: { data: { price: number }[] }[] }>(propertyKeys.search(EMPTY_FILTERS));
  expect(cached!.pages[0]!.data[0]!.price).toBe(1_078_000);
  expect(screen.getByRole("status")).toHaveTextContent("↓ $22,000");
});

it("subscribes to the watchlist when signed in and toasts its changes", async () => {
  server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.json(session("tok-1"))));
  renderApp(null);

  await waitFor(() => expect(subscriptions.has("WatchlistChannel")).toBe(true));
  expect(urls.at(-1)).toBe("ws://localhost:4000/cable?token=tok-1");

  act(() =>
    subscriptions.get("WatchlistChannel")!.received!(
      message({ id: 7, address: "7 Watched Road" }, [{ id: 2, kind: "status_changed", from_value: "active", to_value: "sold", created_at: "2026-12-01T00:00:00Z" }]),
    ),
  );

  expect(await screen.findByText("Watched property updated")).toBeInTheDocument();
  expect(screen.getByText("7 Watched Road is now sold.")).toBeInTheDocument();
});

it("ignores malformed messages", async () => {
  server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.json({ error: { code: "x", message: "x" } }, { status: 401 })));
  renderApp(null);
  await waitFor(() => expect(subscriptions.has("PropertyUpdatesChannel")).toBe(true));

  expect(() => act(() => subscriptions.get("PropertyUpdatesChannel")!.received!({ type: "nonsense" }))).not.toThrow();
});
