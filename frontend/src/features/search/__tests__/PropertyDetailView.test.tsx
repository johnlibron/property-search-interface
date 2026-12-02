import { act, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { applyPropertyUpdate } from "@/features/realtime/apply-property-update";
import { recordChange } from "@/features/realtime/recent-changes";
import type { PropertyDetail, PropertyEvent } from "@/lib/api/schemas";
import { makeProperty } from "@/test/fixtures";
import { makeTestQueryClient, renderWithProviders } from "@/test/render";
import { API, server } from "@/test/server";
import { PropertyDetailView } from "../PropertyDetailView";
import { propertyDetailQueryOptions } from "../queries";

const drop: PropertyEvent = { id: 9, kind: "price_changed", from_value: "1100000", to_value: "1078000", created_at: "2026-12-03T01:00:00Z" };

function detail(overrides: Partial<PropertyDetail> = {}): PropertyDetail {
  return { ...makeProperty({ id: 7, price: 1_100_000 }), year_built: 1990, division: "residential", details: {}, events: [], ...overrides };
}

beforeEach(() => server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.json({ error: { code: "x", message: "x" } }, { status: 401 }))));

it("refetches when the listing changes live, showing the new price, the pill and the history", async () => {
  const queryClient = makeTestQueryClient();
  queryClient.setQueryData(propertyDetailQueryOptions(7).queryKey, detail());
  renderWithProviders(<PropertyDetailView id={7} />, { queryClient });
  expect(screen.getByTestId("price")).toHaveTextContent("$1,100,000");
  expect(screen.getByText("No changes since it was listed.")).toBeInTheDocument();

  // The server now has the new price; a broadcast arrives for this listing.
  const changed = detail({ price: 1_078_000, events: [drop] });
  server.use(http.get(`${API}/properties/7`, () => HttpResponse.json({ data: changed })));
  act(() => {
    recordChange(7, [drop]);
    applyPropertyUpdate(queryClient, changed);
  });

  expect(await screen.findByText("$1,078,000")).toHaveAttribute("data-testid", "price");
  expect(screen.getByRole("status")).toHaveTextContent("↓ $22,000");
  expect(screen.getByText(/Price \$1,078,000/)).toBeInTheDocument();
});
