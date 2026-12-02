"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { parseFilters, toSearchString, type SearchFilters } from "@/lib/search-params";

/** Filters live in the URL; this reads them and writes changes back. */
export function useSearchFilters() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const key = searchParams.toString();

  // Re-parse only when the query string actually changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filters = useMemo(() => parseFilters(searchParams), [key]);

  const setFilters = useCallback(
    (next: SearchFilters) => router.replace(`${pathname}${toSearchString(next)}`, { scroll: false }),
    [router, pathname],
  );

  return { filters, setFilters };
}
