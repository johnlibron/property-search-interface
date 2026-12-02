import { useSyncExternalStore } from "react";

// Cards per row at each breakpoint (Tailwind sm / xl). The virtualised list
// renders rows, so it needs the column count in JS, not just in CSS.
const QUERIES = [
  { query: "(min-width: 1280px)", columns: 3 },
  { query: "(min-width: 640px)", columns: 2 },
];

function subscribe(onChange: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const lists = QUERIES.map(({ query }) => window.matchMedia(query));
  lists.forEach((l) => l.addEventListener("change", onChange));
  return () => lists.forEach((l) => l.removeEventListener("change", onChange));
}

function getSnapshot() {
  if (typeof window === "undefined" || !window.matchMedia) return 1;
  return QUERIES.find(({ query }) => window.matchMedia(query).matches)?.columns ?? 1;
}

export function useColumns() {
  return useSyncExternalStore(subscribe, getSnapshot, () => 1);
}
