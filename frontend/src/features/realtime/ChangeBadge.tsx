"use client";

import { describeChanges } from "./describe-change";
import { useRecentChange } from "./recent-changes";

const TONES = {
  down: "bg-emerald-600 text-white",
  up: "bg-rose-600 text-white",
  status: "bg-slate-900 text-white",
} as const;

/** Short-lived pill on a card that just changed live. */
export function ChangeBadge({ propertyId }: { propertyId: number }) {
  const events = useRecentChange(propertyId);
  const summary = events && describeChanges(events);
  if (!summary) return null;

  return (
    <span role="status" className={`animate-pulse rounded-full px-2.5 py-0.5 text-xs font-semibold shadow ${TONES[summary.tone]}`}>
      {summary.short}
    </span>
  );
}
