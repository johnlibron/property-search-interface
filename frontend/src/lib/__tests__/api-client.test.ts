import { http, HttpResponse } from "msw";
import { z } from "zod";
import { apiFetch, ApiError, buildUrl, configureApiAuth, errorMessage } from "@/lib/api/client";
import { API, server } from "@/test/server";

afterEach(() => configureApiAuth({ getToken: () => null, refresh: async () => null }));

describe("buildUrl", () => {
  it("joins arrays with commas and drops empty values", () => {
    const url = buildUrl("/properties", { property_types: ["house", "land"], q: "", min_price: 5, sort: undefined });
    expect(url).toBe(`${API}/properties?property_types=house%2Cland&min_price=5`);
  });
});

describe("apiFetch", () => {
  it("parses the response with the schema", async () => {
    server.use(http.get(`${API}/ping`, () => HttpResponse.json({ ok: true, extra: 1 })));
    await expect(apiFetch("/ping", { schema: z.object({ ok: z.boolean() }) })).resolves.toEqual({ ok: true });
  });

  it("throws ApiError with the server's code, message and details", async () => {
    server.use(
      http.get(`${API}/properties`, () =>
        HttpResponse.json(
          { error: { code: "invalid_search", message: "Some search filters are invalid", details: { min_price: ["must be a whole number"] } } },
          { status: 422 },
        ),
      ),
    );

    const error = await apiFetch("/properties").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 422, code: "invalid_search", details: { min_price: ["must be a whole number"] } });
  });

  it("copes with a non-JSON error page", async () => {
    server.use(http.get(`${API}/ping`, () => new HttpResponse("<html>Bad gateway</html>", { status: 502, statusText: "Bad Gateway" })));
    await expect(apiFetch("/ping")).rejects.toMatchObject({ status: 502, code: "http_error" });
  });

  it("sends the access token and JSON body", async () => {
    let seen: { auth: string | null; body: unknown } | undefined;
    server.use(
      http.post(`${API}/watchlist_items`, async ({ request }) => {
        seen = { auth: request.headers.get("authorization"), body: await request.json() };
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    configureApiAuth({ getToken: () => "token-1", refresh: async () => null });

    await apiFetch("/watchlist_items", { method: "POST", body: { property_id: 7 } });
    expect(seen).toEqual({ auth: "Bearer token-1", body: { property_id: 7 } });
  });

  it("refreshes an expired token once and retries", async () => {
    let token = "expired";
    const refresh = jest.fn(async () => (token = "fresh"));
    configureApiAuth({ getToken: () => token, refresh });
    server.use(
      http.get(`${API}/me`, ({ request }) =>
        request.headers.get("authorization") === "Bearer fresh"
          ? HttpResponse.json({ ok: true })
          : HttpResponse.json({ error: { code: "token_expired", message: "Token expired" } }, { status: 401 }),
      ),
    );

    await expect(apiFetch("/me")).resolves.toEqual({ ok: true });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("tries the refresh cookie when the session ended in another tab, and gives up when that fails too", async () => {
    const refresh = jest.fn(async () => null);
    configureApiAuth({ getToken: () => "signed-out-elsewhere", refresh });
    server.use(
      http.get(`${API}/watchlist_items`, () =>
        HttpResponse.json({ error: { code: "session_ended", message: "Your session has ended. Please sign in again." } }, { status: 401 }),
      ),
    );

    await expect(apiFetch("/watchlist_items")).rejects.toMatchObject({ code: "session_ended" });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("does not refresh for other 401s", async () => {
    const refresh = jest.fn(async () => "fresh");
    configureApiAuth({ getToken: () => "bad", refresh });
    server.use(http.get(`${API}/me`, () => HttpResponse.json({ error: { code: "token_invalid", message: "Invalid token" } }, { status: 401 })));

    await expect(apiFetch("/me")).rejects.toMatchObject({ code: "token_invalid" });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("returns undefined for 204", async () => {
    server.use(http.delete(`${API}/watchlist_items/1`, () => new HttpResponse(null, { status: 204 })));
    await expect(apiFetch("/watchlist_items/1", { method: "DELETE" })).resolves.toBeUndefined();
  });
});

describe("errorMessage", () => {
  it("explains rate limits and network failures in plain words", () => {
    expect(errorMessage(new ApiError(429, "rate_limited", "Too many"))).toMatch(/wait a moment/);
    expect(errorMessage(new ApiError(429, "rate_limited", "Too many", { retry_after: 30 }))).toBe(
      "Too many attempts. Please wait 30 seconds and try again.",
    );
    expect(errorMessage(new ApiError(429, "rate_limited", "Too many", { retry_after: 600 }))).toBe(
      "Too many attempts. Please wait 10 minutes and try again.",
    );
    expect(errorMessage(new TypeError("Failed to fetch"))).toMatch(/Can't reach the server/);
  });
});
