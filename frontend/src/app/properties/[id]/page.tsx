import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { SearchLink } from "@/features/search/SearchLink";
import { PropertyDetailView } from "@/features/search/PropertyDetailView";
import { propertyDetailQueryOptions } from "@/features/search/queries";
import { ApiError } from "@/lib/api/client";
import { propertiesApi } from "@/lib/api/properties";
import { getQueryClient } from "@/lib/query-client";

export async function generateMetadata({ params }: PageProps<"/properties/[id]">): Promise<Metadata> {
  const id = Number((await params).id);
  try {
    const property = await propertiesApi.get(id, { cache: "no-store" });
    return { title: property.address };
  } catch {
    return { title: "Property" };
  }
}

export default function PropertyPage({ params }: PageProps<"/properties/[id]">) {
  return (
    <div className="mx-auto max-w-4xl">
      <SearchLink className="text-sm text-orange-700 hover:underline">← Back to search</SearchLink>
      <Suspense fallback={<Skeleton className="mt-4 h-96" />}>
        <PropertyLoader params={params} />
      </Suspense>
    </div>
  );
}

async function PropertyLoader({ params }: Pick<PageProps<"/properties/[id]">, "params">) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  // Fetched into the query cache (not passed as a prop), so live updates can refresh it.
  const queryClient = getQueryClient();
  await queryClient.fetchQuery(propertyDetailQueryOptions(id, { cache: "no-store" })).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <PropertyDetailView id={id} />
    </HydrationBoundary>
  );
}
