import { useSyncExternalStore } from "react";
import type { PropertyEvent } from "@/lib/api/schemas";

/**
 * Which listings changed in the last few seconds, so their cards can show a
 * "price dropped" or "sold" pill. A tiny external store: each card subscribes
 * to its own id and only re-renders when that entry changes.
 */
const HIGHLIGHT_MS = 12_000;
const changes = new Map<number, PropertyEvent[]>();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function recordChange(propertyId: number, events: PropertyEvent[]) {
  changes.set(propertyId, events);
  emit();
  setTimeout(() => {
    if (changes.get(propertyId) === events) {
      changes.delete(propertyId);
      emit();
    }
  }, HIGHLIGHT_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRecentChange(propertyId: number): PropertyEvent[] | undefined {
  return useSyncExternalStore(
    subscribe,
    () => changes.get(propertyId),
    () => undefined,
  );
}

export function clearRecentChanges() {
  changes.clear();
  emit();
}
