"use client";

import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Spinner } from "@/components/ui/Spinner";
import { useColumns } from "@/hooks/useColumns";
import type { Property } from "@/lib/api/schemas";
import type { SearchFilters } from "@/lib/search-params";
import { PropertyCard } from "./PropertyCard";
import { ResultsSkeleton } from "./PropertyCardSkeleton";
import { searchQueryOptions } from "./queries";

const ROW_ESTIMATE_PX = 300;

type RenderAction = (property: Property) => ReactNode;

/**
 * Re-renders only when its property object changes. TanStack Query keeps
 * unchanged objects identical across refetches and live patches, so loading
 * page 5 or a price change on one listing doesn't re-render the other cards.
 */
const ResultCard = memo(function ResultCard({ property, renderAction }: { property: Property; renderAction?: RenderAction }) {
  return <PropertyCard property={property} action={renderAction?.(property)} />;
});

type Props = {
  filters: SearchFilters;
  onClearFilters: () => void;
  /** Renders the action (watch button) for a card. Pass a stable function. */
  renderAction?: RenderAction;
};

/**
 * Infinite, virtualised results.
 *
 * - Pages come from the API's cursor; the next one loads when a sentinel below
 *   the list scrolls into view (IntersectionObserver), or from the
 *   "Load more" button for keyboard users and browsers without the observer.
 * - Only rows near the viewport are in the DOM, so scrolling through
 *   thousands of listings stays smooth.
 * - When filters change, the previous results stay on screen (dimmed) until
 *   the new ones arrive, instead of flashing a skeleton.
 */
export function PropertyResults({ filters, onClearFilters, renderAction }: Props) {
  const query = useInfiniteQuery({ ...searchQueryOptions(filters), placeholderData: keepPreviousData });
  const { data, error, isPending, isPlaceholderData, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } = query;

  const properties = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);
  const total = data?.pages[0]?.meta.total;

  const columns = useColumns();
  const rows = useMemo(() => {
    const out: Property[][] = [];
    for (let i = 0; i < properties.length; i += columns) out.push(properties.slice(i, i + columns));
    return out;
  }, [properties, columns]);

  // The window scrolls, so the virtualiser needs the list's distance from the
  // top of the page. Measured when the list mounts.
  const [scrollMargin, setScrollMargin] = useState(0);
  const listRef = useCallback((node: HTMLDivElement | null) => {
    if (node) setScrollMargin(node.getBoundingClientRect().top + window.scrollY);
  }, []);
  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => ROW_ESTIMATE_PX,
    overscan: 3,
    scrollMargin,
  });

  // Load the next page when the sentinel below the list becomes visible.
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasNextPage || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, rows.length]);

  if (isPending) return <ResultsSkeleton />;
  if (error && !data) return <ErrorState title="Couldn't load properties" error={error} onRetry={() => void refetch()} />;

  if (properties.length === 0) {
    return (
      <EmptyState title="No properties match these filters">
        <p>Try a wider price range or fewer filters.</p>
        <Button variant="secondary" className="mt-4" onClick={onClearFilters}>
          Clear filters
        </Button>
      </EmptyState>
    );
  }

  return (
    <section aria-label="Search results" aria-busy={isPlaceholderData || undefined}>
      <p className="mb-3 text-sm text-slate-600" aria-live="polite">
        {total != null && (
          <>
            <span className="font-semibold text-slate-900">{total.toLocaleString("en-AU")}</span>{" "}
            {total === 1 ? "property" : "properties"}
          </>
        )}
        {isPlaceholderData && <span className="ml-2 text-slate-400">Updating…</span>}
      </p>

      <div
        ref={listRef}
        className={`relative transition-opacity ${isPlaceholderData ? "opacity-60" : ""}`}
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map((item) => (
          <div
            key={item.key}
            data-index={item.index}
            ref={virtualizer.measureElement}
            className="absolute left-0 top-0 grid w-full gap-4 pb-4"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              transform: `translateY(${item.start - scrollMargin}px)`,
            }}
          >
            {rows[item.index]?.map((property) => (
              <ResultCard key={property.id} property={property} renderAction={renderAction} />
            ))}
          </div>
        ))}
      </div>

      <div ref={sentinelRef} className="flex flex-col items-center gap-3 py-6">
        {error && data && <ErrorState title="Couldn't load more" error={error} onRetry={() => void fetchNextPage()} />}
        {isFetchingNextPage ? (
          <Spinner label="Loading more properties…" />
        ) : hasNextPage ? (
          <Button variant="secondary" onClick={() => void fetchNextPage()}>
            Load more
          </Button>
        ) : (
          <p className="text-sm text-slate-500">You&apos;ve reached the end of the results.</p>
        )}
      </div>
    </section>
  );
}
