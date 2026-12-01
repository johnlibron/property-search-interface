"use client";

import { useCallback } from "react";
import type { Property } from "@/lib/api/schemas";
import { EMPTY_FILTERS } from "@/lib/search-params";
import { SavedSearchesPanel } from "@/features/saved-searches/SavedSearchesPanel";
import { WatchButton } from "@/features/watchlist/WatchButton";
import { PropertyResults } from "./PropertyResults";
import { SearchFilters } from "./SearchFilters";
import { useSearchFilters } from "./useSearchFilters";

// Module-level, so the function identity never changes between renders.
const renderWatchButton = (property: Property) => <WatchButton property={property} />;

export function SearchView() {
  const { filters, setFilters } = useSearchFilters();
  const clearFilters = useCallback(() => setFilters({ ...EMPTY_FILTERS, sort: filters.sort }), [setFilters, filters.sort]);

  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <SearchFilters filters={filters} onChange={setFilters} />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <SavedSearchesPanel filters={filters} />
        </div>
      </aside>
      <PropertyResults filters={filters} onClearFilters={clearFilters} renderAction={renderWatchButton} />
    </div>
  );
}
