import { act, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { apiFetch } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";
import { session } from "@/test/fixtures";
import { API, server } from "@/test/server";
import { useAuth } from "../AuthProvider";

function Probe() {
  const { status, user, login, logout } = useAuth();
  return (
    <div>
      <p data-testid="status">{status}</p>
      <p data-testid="user">{user?.name ?? "none"}</p>
      <button onClick={() => void login("demo@example.com", "password123")}>login</button>
      <button onClick={() => void logout()}>logout</button>
    </div>
  );
}

const noSession = http.post(`${API}/auth/refresh`, () =>
  HttpResponse.json({ error: { code: "refresh_invalid", message: "Session expired" } }, { status: 401 }),
);

it("restores the session from the refresh cookie on load", async () => {
  server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.json(session())));
  renderWithProviders(<Probe />);

  expect(screen.getByTestId("status")).toHaveTextContent("loading");
  await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("authenticated"));
  expect(screen.getByTestId("user")).toHaveTextContent("Demo Buyer");
});

it("is anonymous when there is no session", async () => {
  server.use(noSession);
  renderWithProviders(<Probe />);
  await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("anonymous"));
});

it("logs in, attaches the token to API calls, and logs out", async () => {
  let seenAuth: string | null = null;
  server.use(
    noSession,
    http.post(`${API}/auth/login`, () => HttpResponse.json(session("token-abc"))),
    http.get(`${API}/me`, ({ request }) => {
      seenAuth = request.headers.get("authorization");
      return HttpResponse.json({ ok: true });
    }),
    http.delete(`${API}/auth/logout`, () => new HttpResponse(null, { status: 204 })),
  );
  renderWithProviders(<Probe />);
  await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("anonymous"));

  await act(() => screen.getByText("login").click());
  await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("authenticated"));

  await apiFetch("/me");
  expect(seenAuth).toBe("Bearer token-abc");

  await act(() => screen.getByText("logout").click());
  await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("anonymous"));
});

it("shares one refresh between concurrent expired requests", async () => {
  let refreshCalls = 0;
  server.use(
    http.post(`${API}/auth/refresh`, () => {
      refreshCalls += 1;
      return HttpResponse.json(session(refreshCalls === 1 ? "stale" : "fresh"));
    }),
    http.get(`${API}/me`, ({ request }) =>
      request.headers.get("authorization") === "Bearer fresh"
        ? HttpResponse.json({ ok: true })
        : HttpResponse.json({ error: { code: "token_expired", message: "Token expired" } }, { status: 401 }),
    ),
  );
  renderWithProviders(<Probe />);
  await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("authenticated"));

  await Promise.all([apiFetch("/me"), apiFetch("/me"), apiFetch("/me")]);
  expect(refreshCalls).toBe(2); // the initial restore + one shared refresh
});

it("signs out when another tab signs out, and back in when another tab signs in", async () => {
  let signedIn = true;
  server.use(
    http.post(`${API}/auth/refresh`, () =>
      signedIn
        ? HttpResponse.json(session())
        : HttpResponse.json({ error: { code: "refresh_invalid", message: "Session expired" } }, { status: 401 }),
    ),
  );
  renderWithProviders(<Probe />);
  await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("authenticated"));

  const otherTab = new BroadcastChannel("property-search:auth");
  signedIn = false;
  otherTab.postMessage({ type: "logout" });
  await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("anonymous"));

  signedIn = true;
  otherTab.postMessage({ type: "login" });
  await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("authenticated"));
  otherTab.close();
});
