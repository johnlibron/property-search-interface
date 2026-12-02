import type { PropertyType, Status } from "@/lib/api/schemas";

const aud = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 });
const audCompact = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
  notation: "compact",
  maximumFractionDigits: 2,
});

export const formatPrice = (value: number) => aud.format(value);
export const formatPriceCompact = (value: number) => audCompact.format(value);

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  house: "House",
  apartment: "Apartment",
  townhouse: "Townhouse",
  land: "Land",
  acreage: "Acreage",
  rural: "Rural",
  retail: "Retail",
  office: "Office",
  industrial: "Industrial",
};

/**
 * The property type as the filter names it, plus the listing's own category when that
 * doesn't already say it: "Land · Residential Lot", but "Detached House" or "Apartment".
 */
export function propertyTypeLabel({ property_type, category }: { property_type: PropertyType; category: string | null }) {
  const type = PROPERTY_TYPE_LABELS[property_type];
  if (!category) return type;
  return category.toLowerCase().includes(type.toLowerCase()) ? category : `${type} · ${category}`;
}

export const STATUS_LABELS: Record<Status, string> = {
  active: "For sale",
  under_offer: "Under offer",
  sold: "Sold",
};

export const SORT_LABELS = {
  newest: "Newest",
  price_asc: "Price (low to high)",
  price_desc: "Price (high to low)",
} as const;

/** "-$22,000 (2.0%)" for a price change event. */
export function describePriceChange(from: number, to: number): string {
  const diff = to - from;
  const pct = from ? Math.abs((diff / from) * 100).toFixed(1) : "0";
  return `${diff < 0 ? "-" : "+"}${aud.format(Math.abs(diff))} (${pct}%)`;
}

// A fixed zone, so the server (UTC) and the browser render the same date and hydration matches.
const dateFormat = new Intl.DateTimeFormat("en-AU", { dateStyle: "medium", timeZone: "Australia/Sydney" });

/** "3 Dec 2026", as the date in Sydney. */
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

export function formatRelativeDays(iso: string, now: Date = new Date()): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "Listed today";
  if (days === 1) return "Listed yesterday";
  return `Listed ${days} days ago`;
}
