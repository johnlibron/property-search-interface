import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { ResultsSkeleton } from "@/features/search/PropertyCardSkeleton";
import { facetsQueryOptions, searchQueryOptions, typeCountsQueryOptions } from "@/features/search/queries";
import { SearchView } from "@/features/search/SearchView";
import { getQueryClient } from "@/lib/query-client";
import { parseFilters } from "@/lib/search-params";

export default function SearchPage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">Find a property</h1>
      {/* Static shell above; results depend on the URL, so they stream in below. */}
      <Suspense fallback={<SearchSkeleton />}>
        <PrefetchedSearch searchParams={searchParams} />
      </Suspense>
    </>
  );
}

/**
 * Fetches the first page and the filter options on the server, so they're in
 * the initial HTML. The browser picks them up from the dehydrated cache and
 * takes over (infinite scroll, filtering, live updates) without refetching.
 * If the API is down, prefetching fails quietly and the browser retries.
 */
async function PrefetchedSearch({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const filters = parseFilters(await searchParams);
  const queryClient = getQueryClient();
  const noStore = { cache: "no-store" } as const;

  await Promise.all([
    queryClient.prefetchInfiniteQuery(searchQueryOptions(filters, noStore)),
    queryClient.prefetchQuery(facetsQueryOptions(noStore)),
    queryClient.prefetchQuery(typeCountsQueryOptions(filters, noStore)),
  ]);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SearchView />
    </HydrationBoundary>
  );
}

function SearchSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
      <Skeleton className="h-[34rem]" />
      <ResultsSkeleton />
    </div>
  );
}
