"use client";

import { useCallback } from "react";
import { EMPTY_FILTERS } from "@/lib/search-params";
import { PropertyResults } from "./PropertyResults";
import { SearchFilters } from "./SearchFilters";
import { useSearchFilters } from "./useSearchFilters";

export function SearchView() {
  const { filters, setFilters } = useSearchFilters();
  const clearFilters = useCallback(() => setFilters({ ...EMPTY_FILTERS, sort: filters.sort }), [setFilters, filters.sort]);

  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <SearchFilters filters={filters} onChange={setFilters} />
        </div>
      </aside>
      <PropertyResults filters={filters} onClearFilters={clearFilters} />
    </div>
  );
}
