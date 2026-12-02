"use client";

import { useConnectionState } from "./RealtimeProvider";

const STATES = {
  live: { dot: "bg-emerald-500", label: "Live" },
  connecting: { dot: "bg-amber-400", label: "Connecting" },
  offline: { dot: "bg-slate-400", label: "Offline" },
} as const;

export function LiveIndicator() {
  const state = STATES[useConnectionState()];
  return (
    <span className="hidden items-center gap-1.5 text-xs text-slate-500 sm:inline-flex" title="Real-time price and status updates">
      <span className={`size-2 rounded-full ${state.dot}`} aria-hidden="true" />
      {state.label}
    </span>
  );
}
