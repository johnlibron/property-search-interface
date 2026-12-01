import type { PropertyEvent } from "@/lib/api/schemas";
import { describePriceChange, formatPrice, STATUS_LABELS } from "@/lib/format";

export type ChangeSummary = { tone: "down" | "up" | "status"; short: string; long: string };

/** Turns change events into the card pill ("↓ $22,000") and toast text. */
export function describeChanges(events: PropertyEvent[]): ChangeSummary | null {
  const status = events.find((e) => e.kind === "status_changed");
  if (status) {
    const label = STATUS_LABELS[status.to_value as keyof typeof STATUS_LABELS] ?? status.to_value;
    return { tone: "status", short: label, long: `is now ${label.toLowerCase()}` };
  }

  const price = events.find((e) => e.kind === "price_changed");
  if (price?.from_value) {
    const from = Number(price.from_value);
    const to = Number(price.to_value);
    const down = to < from;
    return {
      tone: down ? "down" : "up",
      short: `${down ? "↓" : "↑"} ${formatPrice(Math.abs(to - from))}`,
      long: `price ${down ? "dropped" : "rose"} to ${formatPrice(to)} (${describePriceChange(from, to)})`,
    };
  }
  return null;
}
