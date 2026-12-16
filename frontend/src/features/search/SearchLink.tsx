"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useLastSearchHref } from "./last-search";

/**
 * A link to the search page that brings back the user's last search, filters
 * included. Every way back to search uses it (the header, "Back to search",
 * the empty watchlist), so leaving the search never loses it.
 */
export function SearchLink({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <Link href={useLastSearchHref()} className={className}>
      {children}
    </Link>
  );
}
