import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { RequireAuth } from "@/features/auth/RequireAuth";
import { WatchlistView } from "@/features/watchlist/WatchlistView";

export const metadata: Metadata = { title: "Watchlist" };

export default function WatchlistPage() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">Your watchlist</h1>
      <Suspense fallback={<Skeleton className="h-64" />}>
        <RequireAuth message="Sign in to see the properties you're watching.">
          <WatchlistView />
        </RequireAuth>
      </Suspense>
    </>
  );
}
