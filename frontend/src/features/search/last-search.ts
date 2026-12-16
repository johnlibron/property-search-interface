import { useSyncExternalStore } from "react";

/**
 * The search the user last looked at (its query string, e.g. "?min_price=…"),
 * so every way back to the search page (the header, "Back to search" on a
 * listing, signing in) returns to it rather than to an empty search. Kept in
 * sessionStorage: it survives a reload of the listing page but stays per tab,
 * like the history it stands in for.
 */
const STORAGE_KEY = "property-search:last-search";
const listeners = new Set<() => void>();
// Fallback for when sessionStorage is unavailable (blocked storage, private modes).
let memory = "";

function read(): string {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) ?? memory;
  } catch {
    return memory;
  }
}

export function rememberSearch(search: string) {
  memory = search;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, search);
  } catch {
    // Keep the in-memory copy.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The last search's URL ("/?…"), or the plain search page when there is none. */
export function lastSearchHref(): string {
  return typeof window === "undefined" ? "/" : `/${read()}`;
}

/** The last search's URL, kept current as the search changes. "/" on the server. */
export function useLastSearchHref(): string {
  return useSyncExternalStore(subscribe, lastSearchHref, () => "/");
}

/**
 * Where to come back to after signing in from `pathname`: on the search page,
 * the search with its filters (the path alone would drop them).
 */
export function returnPath(pathname: string | null): string {
  if (!pathname || pathname === "/") return lastSearchHref();
  return pathname;
}
