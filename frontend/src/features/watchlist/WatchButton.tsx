"use client";

import { usePathname, useRouter } from "next/navigation";
import { memo } from "react";
import type { Property } from "@/lib/api/schemas";
import { useAuth } from "@/features/auth/AuthProvider";
import { returnPath } from "@/features/search/last-search";
import { useIsWatched, useToggleWatch } from "./queries";

export const WatchButton = memo(function WatchButton({ property }: { property: Property }) {
  const { status } = useAuth();
  const watched = useIsWatched(property.id);
  const toggle = useToggleWatch();
  const router = useRouter();
  const pathname = usePathname();

  const onClick = () => {
    if (status !== "authenticated") {
      // From the search page, come back to the same search after signing in.
      router.push(`/login?next=${encodeURIComponent(returnPath(pathname))}`);
      return;
    }
    toggle.mutate({ property, watch: !watched });
  };

  const label = watched ? `Remove ${property.address} from watchlist` : `Save ${property.address} to watchlist`;

  return (
    <button
      type="button"
      aria-pressed={watched}
      aria-label={label}
      title={watched ? "Remove from watchlist" : "Save to watchlist"}
      onClick={onClick}
      className="rounded-full bg-white/90 p-2 shadow-sm transition hover:scale-105 hover:bg-white"
    >
      <svg viewBox="0 0 24 24" className={`size-5 ${watched ? "fill-orange-600 text-orange-600" : "fill-none text-slate-600"}`} stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.2 5 6.8 5c2 0 3.4 1.1 4.2 2.4h2C13.8 6.1 15.2 5 17.2 5c3.6 0 5.6 3.6 4.3 6.8C19.5 16.4 12 21 12 21z" />
      </svg>
    </button>
  );
});
