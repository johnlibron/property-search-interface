"use client";

import { useEffect, useId } from "react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { formatPriceInput, NUMBER_INPUT_DELAY_MS, parsePrice, useNumberText } from "./number-input";

type Range = { minPrice?: number; maxPrice?: number };
type Props = Range & { onCommit: (range: Range) => void };

const fieldClass =
  "block w-full rounded-md border border-slate-300 py-2 pr-2 pl-6 text-sm aria-invalid:border-red-500 aria-invalid:outline-red-500";

/**
 * Minimum and maximum price as two typed fields. The search updates half a
 * second after typing stops, or straight away on Enter or leaving the field,
 * and only while both fields hold a valid price and the minimum isn't above the
 * maximum.
 */
export function PriceRangeInputs({ minPrice, maxPrice, onCommit }: Props) {
  const ids = useId();
  const [minText, setMinText] = useNumberText(minPrice, parsePrice, formatPriceInput);
  const [maxText, setMaxText] = useNumberText(maxPrice, parsePrice, formatPriceInput);

  const min = parsePrice(minText);
  const max = parsePrice(maxText);
  const minInvalid = Number.isNaN(min);
  const maxInvalid = Number.isNaN(max);
  const reversed = !minInvalid && !maxInvalid && min != null && max != null && min > max;
  const error = minInvalid || maxInvalid ? "Enter a price such as 750000, 750k or 1.5m." : reversed ? "The minimum is above the maximum." : null;

  const commit = () => {
    if (error) return;
    if (min !== minPrice || max !== maxPrice) onCommit({ minPrice: min, maxPrice: max });
  };

  const debounced = useDebouncedValue(`${minText}|${maxText}`, NUMBER_INPUT_DELAY_MS);
  useEffect(() => {
    if (debounced === `${minText}|${maxText}`) commit();
    // Only a settled change of the typed text should search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  // Leaving a field searches now and tidies a valid price ("750k" → "750,000").
  const onBlur = () => {
    commit();
    if (error) return;
    setMinText(min == null ? "" : formatPriceInput(min));
    setMaxText(max == null ? "" : formatPriceInput(max));
  };

  const field = (id: string, label: string, text: string, setText: (t: string) => void, invalid: boolean) => (
    <div className="relative">
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-slate-400">
        $
      </span>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={label === "Minimum price" ? "Min" : "Max"}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={onBlur}
        onKeyDown={(e) => e.key === "Enter" && commit()}
        aria-invalid={invalid || reversed || undefined}
        aria-describedby={error ? `${ids}-error` : undefined}
        className={fieldClass}
      />
    </div>
  );

  return (
    <>
      <div className="mt-1 grid grid-cols-2 gap-2">
        {field(`${ids}-min`, "Minimum price", minText, setMinText, minInvalid)}
        {field(`${ids}-max`, "Maximum price", maxText, setMaxText, maxInvalid)}
      </div>
      {error && (
        <p id={`${ids}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </>
  );
}
