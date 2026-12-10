"use client";

import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { ResultsSkeleton } from "@/features/search/PropertyCardSkeleton";
import { PropertyCard } from "@/features/search/PropertyCard";
import { SearchLink } from "@/features/search/SearchLink";
import { useWatchlist } from "./queries";
import { WatchButton } from "./WatchButton";

export function WatchlistView() {
  const { data: items, error, isPending, refetch } = useWatchlist();

  if (isPending) return <ResultsSkeleton count={3} />;
  if (error) return <ErrorState title="Couldn't load your watchlist" error={error} onRetry={() => void refetch()} />;

  if (items.length === 0) {
    return (
      <EmptyState title="Your watchlist is empty">
        <p>Tap the heart on any property to follow its price and status here.</p>
        <SearchLink className="mt-3 inline-block font-medium text-orange-600 hover:underline">Find properties</SearchLink>
      </EmptyState>
    );
  }

  return (
    <>
      <p className="mb-3 text-sm text-slate-600">
        {items.length} saved {items.length === 1 ? "property" : "properties"}. Price and status changes show up here live.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <PropertyCard key={item.property_id} property={item.property} action={<WatchButton property={item.property} />} />
        ))}
      </div>
    </>
  );
}
