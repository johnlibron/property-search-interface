"use client";

import { useQuery } from "@tanstack/react-query";
import { memo, useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { PROPERTY_TYPES, SORTS, type PropertyType, type Sort } from "@/lib/api/schemas";
import { PROPERTY_TYPE_LABELS, SORT_LABELS } from "@/lib/format";
import { activeFilterCount, BEDROOMS, EMPTY_FILTERS, RADIUS_KM, type SearchFilters as Filters } from "@/lib/search-params";
import { formatPriceInput, parseBedrooms, parsePrice } from "./number-input";
import { facetsQueryOptions, typeCountsQueryOptions } from "./queries";
import { RadiusInput } from "./RadiusInput";
import { RangeInputs } from "./RangeInputs";
import { SuburbSearch } from "./SuburbSearch";
import type { FiltersUpdate } from "./useSearchFilters";

type Props = { filters: Filters; onChange: (update: FiltersUpdate) => void };

const labelClass = "block text-sm font-medium text-slate-700";

export const SearchFilters = memo(function SearchFilters({ filters, onChange }: Props) {
  const ids = useId();
  const { data: facets } = useQuery(facetsQueryOptions());
  // Counts follow the other filters, so each one is what ticking that type would add.
  const { data: counts } = useQuery(typeCountsQueryOptions(filters));
  const typeCounts = new Map(counts?.map((t) => [t.value, t.count]));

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

  // Clearing also resets typed text that never became a search ("abc", a half-typed price):
  // the typed fields remount. Each needs its own key; siblings sharing one key
  // leave a stale copy behind when it changes.
  const [cleared, setCleared] = useState(0);
  const clear = () => {
    setCleared((n) => n + 1);
    setText("");
    onChange({ ...EMPTY_FILTERS, sort: filters.sort });
  };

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
        <RangeInputs
          key={`price-${cleared}`}
          name="price"
          prefix="$"
          inputMode="decimal"
          min={filters.minPrice}
          max={filters.maxPrice}
          parse={parsePrice}
          format={formatPriceInput}
          invalidMessage="Enter a price such as 750000, 750k or 1.5m."
          onCommit={({ min, max }) => update({ minPrice: min, maxPrice: max })}
        />
      </fieldset>

      <fieldset>
        <legend className={labelClass}>Location</legend>
        <label className="sr-only" htmlFor={`${ids}-near`}>
          Near suburbs
        </label>
        <SuburbSearch
          key={`suburb-${cleared}`}
          id={`${ids}-near`}
          suburbs={facets?.suburbs}
          value={filters.nearSuburbIds}
          onChange={(nearSuburbIds) =>
            onChange((current) => ({ ...current, nearSuburbIds, radiusKm: current.radiusKm ?? RADIUS_KM.default }))
          }
        />
        <RadiusInput
          key={`radius-${cleared}`}
          id={`${ids}-radius`}
          value={filters.radiusKm ?? RADIUS_KM.default}
          disabled={filters.nearSuburbIds.length === 0}
          onCommit={(radiusKm) => update({ radiusKm })}
        />
      </fieldset>

      <fieldset>
        <legend className={labelClass}>Bedrooms</legend>
        <RangeInputs
          key={`beds-${cleared}`}
          name="bedrooms"
          min={filters.minBedrooms}
          max={filters.maxBedrooms}
          parse={parseBedrooms}
          invalidMessage={`Enter ${BEDROOMS.min}–${BEDROOMS.max} bedrooms, or leave it empty for any.`}
          onCommit={({ min, max }) => update({ minBedrooms: min, maxBedrooms: max })}
        />
      </fieldset>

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
        <Select
          id={`${ids}-sort`}
          label="Sort by"
          value={filters.sort}
          onChange={(value) => update({ sort: value as Sort })}
          options={SORTS.map((s) => ({ value: s, label: SORT_LABELS[s] }))}
        />
      </div>

      <Button variant="secondary" className="w-full" disabled={count === 0} onClick={clear}>
        Clear filters{count > 0 && ` (${count})`}
      </Button>
    </form>
  );
});
