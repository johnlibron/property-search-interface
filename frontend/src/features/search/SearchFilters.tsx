"use client";

import { useQuery } from "@tanstack/react-query";
import { memo, useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { PROPERTY_TYPES, SORTS, type PropertyType, type Sort } from "@/lib/api/schemas";
import { formatPriceCompact, PROPERTY_TYPE_LABELS, SORT_LABELS } from "@/lib/format";
import { activeFilterCount, EMPTY_FILTERS, RADIUS_OPTIONS, type SearchFilters as Filters } from "@/lib/search-params";
import { facetsQueryOptions } from "./queries";
import type { FiltersUpdate } from "./useSearchFilters";

const PRICE_STEPS = [300_000, 500_000, 750_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000, 5_000_000, 10_000_000];
const BEDROOM_OPTIONS = [1, 2, 3, 4, 5];

type Props = { filters: Filters; onChange: (update: FiltersUpdate) => void };

const labelClass = "block text-sm font-medium text-slate-700";

// Largest first, the order most Australian property sites use.
const STATE_ORDER = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"];
const STATE_NAMES: Record<string, string> = {
  NSW: "New South Wales",
  VIC: "Victoria",
  QLD: "Queensland",
  WA: "Western Australia",
  SA: "South Australia",
  TAS: "Tasmania",
  ACT: "Australian Capital Territory",
  NT: "Northern Territory",
};

/** Suburbs grouped under their state, states in STATE_ORDER, suburbs A–Z. */
function groupByState<T extends { name: string; state: string }>(suburbs: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const suburb of suburbs) groups.set(suburb.state, [...(groups.get(suburb.state) ?? []), suburb]);
  const rank = (state: string) => (STATE_ORDER.includes(state) ? STATE_ORDER.indexOf(state) : STATE_ORDER.length);
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([state, list]) => [state, [...list].sort((a, b) => a.name.localeCompare(b.name))]);
}

function toNumber(value: string) {
  return value === "" ? undefined : Number(value);
}

export const SearchFilters = memo(function SearchFilters({ filters, onChange }: Props) {
  const ids = useId();
  const { data: facets } = useQuery(facetsQueryOptions());
  const typeCounts = new Map(facets?.property_types.map((t) => [t.value, t.count]));
  const suburbsByState = groupByState(facets?.suburbs ?? []);

  // Text search updates the URL 300ms after typing stops, not on every keystroke.
  const [text, setText] = useState(filters.q);
  const debouncedText = useDebouncedValue(text, 300);
  useEffect(() => {
    if (debouncedText.trim() !== filters.q) onChange((current) => ({ ...current, q: debouncedText.trim() }));
    // Only the debounced text should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedText]);
  // Back/forward or "clear filters" can change q from outside; mirror it.
  const [lastQ, setLastQ] = useState(filters.q);
  if (filters.q !== lastQ) {
    setLastQ(filters.q);
    setText(filters.q);
  }

  // Each change applies to the latest filters, so quick successive changes all stick.
  const update = (patch: Partial<Filters>) => onChange((current) => ({ ...current, ...patch }));

  const toggleType = (type: PropertyType) =>
    onChange((current) => ({
      ...current,
      propertyTypes: current.propertyTypes.includes(type)
        ? current.propertyTypes.filter((t) => t !== type)
        : [...current.propertyTypes, type],
    }));

  const includeSold = filters.statuses.includes("sold");
  const count = activeFilterCount(filters);

  return (
    <form role="search" aria-label="Filter properties" className="space-y-5" onSubmit={(e) => e.preventDefault()}>
      <div>
        <label htmlFor={`${ids}-q`} className={labelClass}>
          Address, suburb or postcode
        </label>
        <input
          id={`${ids}-q`}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. Richmond or 3121"
          className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <fieldset>
        <legend className={labelClass}>Price</legend>
        <div className="grid grid-cols-2 gap-2">
          <label className="sr-only" htmlFor={`${ids}-min`}>
            Minimum price
          </label>
          <Select id={`${ids}-min`} value={filters.minPrice ?? ""} onChange={(e) => update({ minPrice: toNumber(e.target.value) })}>
            <option value="">Any min</option>
            {PRICE_STEPS.map((p) => (
              <option key={p} value={p} disabled={filters.maxPrice != null && p > filters.maxPrice}>
                {formatPriceCompact(p)}
              </option>
            ))}
          </Select>
          <label className="sr-only" htmlFor={`${ids}-max`}>
            Maximum price
          </label>
          <Select id={`${ids}-max`} value={filters.maxPrice ?? ""} onChange={(e) => update({ maxPrice: toNumber(e.target.value) })}>
            <option value="">Any max</option>
            {PRICE_STEPS.map((p) => (
              <option key={p} value={p} disabled={filters.minPrice != null && p < filters.minPrice}>
                {formatPriceCompact(p)}
              </option>
            ))}
          </Select>
        </div>
      </fieldset>

      <fieldset>
        <legend className={labelClass}>Location</legend>
        <div className="grid grid-cols-[1fr_6.5rem] gap-2">
          <label className="sr-only" htmlFor={`${ids}-near`}>
            Near suburb
          </label>
          <Select
            id={`${ids}-near`}
            value={filters.nearSuburbId ?? ""}
            onChange={(e) => {
              const nearSuburbId = toNumber(e.target.value);
              onChange((current) => ({ ...current, nearSuburbId, radiusKm: current.radiusKm ?? 10 }));
            }}
          >
            <option value="">Anywhere</option>
            {suburbsByState.map(([state, suburbs]) => (
              <optgroup key={state} label={STATE_NAMES[state] ?? state}>
                {suburbs.map((suburb) => (
                  <option key={suburb.id} value={suburb.id}>
                    {suburb.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
          <label className="sr-only" htmlFor={`${ids}-radius`}>
            Search radius
          </label>
          <Select
            id={`${ids}-radius`}
            disabled={!filters.nearSuburbId}
            value={filters.radiusKm ?? 10}
            onChange={(e) => update({ radiusKm: Number(e.target.value) })}
          >
            {RADIUS_OPTIONS.map((km) => (
              <option key={km} value={km}>
                {km} km
              </option>
            ))}
          </Select>
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${ids}-beds`} className={labelClass}>
          Bedrooms
        </label>
        <Select id={`${ids}-beds`} value={filters.minBedrooms ?? ""} onChange={(e) => update({ minBedrooms: toNumber(e.target.value) })}>
          <option value="">Any</option>
          {BEDROOM_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n}+
            </option>
          ))}
        </Select>
      </div>

      <fieldset>
        <legend className={labelClass}>Property type</legend>
        <div className="mt-2 grid grid-cols-[repeat(2,max-content)] justify-between gap-x-4 gap-y-1.5">
          {PROPERTY_TYPES.map((type) => (
            <label key={type} className="flex min-w-0 items-center gap-1.5 text-sm text-slate-700">
              <input
                type="checkbox"
                className="size-4 accent-orange-600"
                checked={filters.propertyTypes.includes(type)}
                onChange={() => toggleType(type)}
              />
              {PROPERTY_TYPE_LABELS[type]}
              {typeCounts.has(type) && <span className="text-xs text-slate-400 tabular-nums">{typeCounts.get(type)}</span>}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          className="size-4 accent-orange-600"
          checked={includeSold}
          onChange={() => update({ statuses: includeSold ? [] : ["active", "under_offer", "sold"] })}
        />
        Include sold properties
      </label>

      <div>
        <label htmlFor={`${ids}-sort`} className={labelClass}>
          Sort by
        </label>
        <Select id={`${ids}-sort`} value={filters.sort} onChange={(e) => update({ sort: e.target.value as Sort })}>
          {SORTS.map((s) => (
            <option key={s} value={s}>
              {SORT_LABELS[s]}
            </option>
          ))}
        </Select>
      </div>

      <Button variant="secondary" className="w-full" disabled={count === 0} onClick={() => onChange({ ...EMPTY_FILTERS, sort: filters.sort })}>
        Clear filters{count > 0 && ` (${count})`}
      </Button>
    </form>
  );
});
