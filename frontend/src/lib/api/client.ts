import type { z } from "zod";
import { config } from "@/lib/config";

/** Every API failure, in the shape the Rails error envelope uses. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, string[] | unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isUnauthorized() {
    return this.status === 401;
  }
}

type AuthHooks = {
  /** Current access token, or null when signed out. */
  getToken: () => string | null;
  /** Gets a fresh access token (single-flight), or null if the session ended. */
  refresh: () => Promise<string | null>;
};

let authHooks: AuthHooks = { getToken: () => null, refresh: async () => null };

/** Called once by AuthProvider so requests carry the token and retry on expiry. */
export function configureApiAuth(hooks: AuthHooks) {
  authHooks = hooks;
}

/** 401 codes that mean "try the refresh cookie" rather than a plain failure. */
const REFRESHABLE_CODES = new Set(["token_expired", "session_ended"]);

export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

type RequestOptions<S extends z.ZodType | undefined> = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  query?: Record<string, QueryValue>;
  body?: unknown;
  schema?: S;
  signal?: AbortSignal;
  /** Send the refresh-token cookie (auth endpoints only). */
  withCredentials?: boolean;
  /** Skip the Authorization header and the refresh-and-retry step. */
  anonymous?: boolean;
  /** Forwarded to fetch, e.g. { cache: "no-store" } on the server. */
  init?: RequestInit;
};

export function buildUrl(path: string, query?: Record<string, QueryValue>) {
  const url = new URL(`/api/v1${path}`, config.apiUrl);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length) url.searchParams.set(key, value.join(","));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

/**
 * fetch wrapper: JSON in and out, the access token attached, one transparent
 * refresh-and-retry when the token has expired, errors thrown as ApiError, and
 * the response validated against `schema` when given.
 */
export async function apiFetch<S extends z.ZodType | undefined = undefined>(
  path: string,
  options: RequestOptions<S> = {},
): Promise<S extends z.ZodType ? z.infer<S> : unknown> {
  const send = (token: string | null) => {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    if (token && !options.anonymous) headers.Authorization = `Bearer ${token}`;

    return fetch(buildUrl(path, options.query), {
      ...options.init,
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: options.withCredentials ? "include" : "omit",
      signal: options.signal,
    });
  };

  const sentToken = authHooks.getToken();
  let response = await send(sentToken);

  if (response.status === 401 && !options.anonymous && authHooks.getToken()) {
    const error = await readError(response);
    if (!REFRESHABLE_CODES.has(error.code)) throw error;

    // Expired: a refresh gets a new token. Ended (signed out in another tab):
    // the refresh fails too, which signs this tab out. If another request already
    // refreshed while this one was in flight, retry with that token instead.
    const current = authHooks.getToken();
    const fresh = current !== sentToken ? current : await authHooks.refresh();
    if (!fresh) throw error;
    response = await send(fresh);
  }

  if (!response.ok) throw await readError(response);
  if (response.status === 204) return undefined as never;

  const json: unknown = await response.json();
  return (options.schema ? options.schema.parse(json) : json) as never;
}

async function readError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as { error?: { code?: string; message?: string; details?: Record<string, unknown> } };
    if (body.error) {
      return new ApiError(response.status, body.error.code ?? "error", body.error.message ?? response.statusText, body.error.details);
    }
  } catch {
    // Not JSON (proxy error page, network hiccup): fall through.
  }
  return new ApiError(response.status, "http_error", response.statusText || "Request failed");
}

/** Human-readable message for any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "rate_limited") return rateLimitedMessage(Number(error.details?.retry_after));
    return error.message;
  }
  if (error instanceof TypeError) return "Can't reach the server. Check your connection and try again.";
  return "Something went wrong. Please try again.";
}

function rateLimitedMessage(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "Too many attempts. Please wait a moment and try again.";
  const wait = seconds < 60 ? `${seconds} seconds` : `${Math.ceil(seconds / 60)} minute${seconds > 60 ? "s" : ""}`;
  return `Too many attempts. Please wait ${wait} and try again.`;
}
