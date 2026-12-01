"use client";

import { ErrorState } from "@/components/ui/ErrorState";

// Catches render errors below the root layout. retry() re-fetches and re-renders the segment.
export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorState title="Something went wrong" error={error} onRetry={retry} />;
}
