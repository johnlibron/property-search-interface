import type { QueryValue } from "@/lib/api/client";
import { PROPERTY_TYPES, SORTS, STATUSES, type PropertyType, type Sort, type Status } from "@/lib/api/schemas";

/**
 * Search filters as the UI holds them. The URL and the API use the same
 * snake_case keys (`?min_price=…&property_types=house,unit`), so a search URL
 * is shareable, survives a reload and can be sent to the API unchanged.
 */
export type SearchFilters = {
  q: string;
  minPrice?: number;
  maxPrice?: number;
  minBedrooms?: number;
  maxBedrooms?: number;
  minBathrooms?: number;
  propertyTypes: PropertyType[];
  statuses: Status[];
  sort: Sort;
  /** Search within radiusKm of any of these suburbs, in the order they were picked. */
  nearSuburbIds: number[];
  radiusKm?: number;
};

export const DEFAULT_SORT: Sort = "newest";
/** Radius limits; the API accepts 1–100 km. */
export const RADIUS_KM = { min: 1, max: 100, default: 10 } as const;

/** Bedrooms a search accepts. */
export const BEDROOMS = { min: 1, max: 20 } as const;

/** How many suburbs one search can be near; the API accepts up to 10. */
export const MAX_NEAR_SUBURBS = 10;

export const EMPTY_FILTERS: SearchFilters = { q: "", propertyTypes: [], statuses: [], sort: DEFAULT_SORT, nearSuburbIds: [] };

type ParamSource = URLSearchParams | Record<string, string | number | readonly (string | number)[] | undefined>;

function read(source: ParamSource, key: string): string | undefined {
  if (source instanceof URLSearchParams) return source.get(key) ?? undefined;
  const value = source[key];
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value.join(",") : String(value);
}

function positiveInt(value: string | undefined, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : undefined;
}

function list<T extends string>(value: string | undefined, allowed: readonly T[]): T[] {
  if (!value) return [];
  const wanted = new Set(value.split(",").map((v) => v.trim()));
  // Keep the canonical order so equal filters serialise identically.
  return allowed.filter((v) => wanted.has(v));
}

/** Suburb ids from near_suburb_ids, or the older single near_suburb_id. */
function suburbIds(source: ParamSource): number[] {
  const raw = read(source, "near_suburb_ids") ?? read(source, "near_suburb_id") ?? "";
  const ids = raw.split(",").map((v) => positiveInt(v.trim(), { min: 1 }));
  return [...new Set(ids.filter((id) => id !== undefined))].slice(0, MAX_NEAR_SUBURBS);
}

/** Drops a maximum below the minimum: the range can't match anything and the API rejects it. */
const unlessReversed = (min: number | undefined, max: number | undefined) => (min != null && max != null && max < min ? undefined : max);

/** Reads filters from a URL, quietly dropping anything invalid. */
export function parseFilters(source: ParamSource): SearchFilters {
  const sort = read(source, "sort");
  const minPrice = positiveInt(read(source, "min_price"));
  const minBedrooms = positiveInt(read(source, "min_bedrooms"), BEDROOMS);
  return {
    q: (read(source, "q") ?? "").trim().slice(0, 100),
    minPrice,
    maxPrice: unlessReversed(minPrice, positiveInt(read(source, "max_price"))),
    minBedrooms,
    maxBedrooms: unlessReversed(minBedrooms, positiveInt(read(source, "max_bedrooms"), BEDROOMS)),
    minBathrooms: positiveInt(read(source, "min_bathrooms")),
    propertyTypes: list(read(source, "property_types"), PROPERTY_TYPES),
    statuses: list(read(source, "statuses"), STATUSES),
    sort: (SORTS as readonly string[]).includes(sort ?? "") ? (sort as Sort) : DEFAULT_SORT,
    nearSuburbIds: suburbIds(source),
    radiusKm: positiveInt(read(source, "radius_km"), RADIUS_KM),
  };
}

/** API query params. Defaults are left out so equal searches share a cache entry. */
export function toApiQuery(filters: SearchFilters): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {
    q: filters.q || undefined,
    min_price: filters.minPrice,
    max_price: filters.maxPrice,
    min_bedrooms: filters.minBedrooms,
    max_bedrooms: filters.maxBedrooms,
    min_bathrooms: filters.minBathrooms,
    property_types: filters.propertyTypes.length ? filters.propertyTypes : undefined,
    statuses: filters.statuses.length ? filters.statuses : undefined,
    sort: filters.sort === DEFAULT_SORT ? undefined : filters.sort,
    near_suburb_ids: filters.nearSuburbIds.length ? filters.nearSuburbIds : undefined,
    radius_km: filters.nearSuburbIds.length ? filters.radiusKm : undefined,
  };
  return Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined));
}

/** The `?…` part of a search URL (empty string when no filters are set). */
export function toSearchString(filters: SearchFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(toApiQuery(filters))) {
    params.set(key, Array.isArray(value) ? value.join(",") : String(value));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

/** How many filters differ from the defaults (for the "Filters (3)" badge). */
export function activeFilterCount(filters: SearchFilters): number {
  return Object.keys(toApiQuery(filters)).filter((key) => key !== "sort").length;
}
