"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useOptimistic, useRef, useTransition } from "react";
import { parseFilters, toSearchString, type SearchFilters } from "@/lib/search-params";
import { rememberSearch } from "./last-search";

export type FiltersUpdate = SearchFilters | ((current: SearchFilters) => SearchFilters);

/**
 * Filters live in the URL; this reads them and writes changes back.
 *
 * - Changes show immediately: the returned filters are optimistic (React 19
 *   useOptimistic) while the router navigates, so a ticked checkbox stays
 *   ticked and the new results start loading straight away.
 * - Updates can be functions of the current filters, applied to the latest
 *   ones, so quick successive changes (a suburb, then a radius) all stick.
 * - Each change is a new history entry, so Back undoes the last filter change.
 *   Typed fields only report a change once typing settles, so that's one entry
 *   per search, not per keystroke.
 * - The current search is remembered, so "Back to search" on a listing
 *   returns to it.
 */
export function useSearchFilters() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const key = searchParams.toString();

  // Re-parse only when the query string actually changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const urlFilters = useMemo(() => parseFilters(searchParams), [key]);
  const [filters, setOptimisticFilters] = useOptimistic(urlFilters);
  const [isPending, startTransition] = useTransition();

  const latest = useRef(urlFilters);
  useEffect(() => {
    latest.current = urlFilters;
    rememberSearch(toSearchString(urlFilters));
  }, [urlFilters]);

  const setFilters = useCallback(
    (update: FiltersUpdate) => {
      const next = typeof update === "function" ? update(latest.current) : update;
      // Nothing changed: don't add a history entry Back would have to step through.
      if (toSearchString(next) === toSearchString(latest.current)) return;
      latest.current = next;
      startTransition(() => {
        setOptimisticFilters(next);
        router.push(`${pathname}${toSearchString(next)}`, { scroll: false });
      });
    },
    [router, pathname, setOptimisticFilters],
  );

  return { filters, setFilters, isPending };
}
