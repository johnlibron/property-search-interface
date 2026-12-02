"use client";

import { useId } from "react";
import { useCommitWhenSettled, useNumberText } from "./number-input";

export type Range = { min?: number; max?: number };

type Props = Range & {
  /** Names the fields for screen readers: "price" gives "Minimum price" and "Maximum price". */
  name: string;
  /** Reads typed text: undefined when empty, NaN when it isn't allowed. */
  parse: (text: string) => number | undefined;
  /** How a value is shown in the field once it's been searched. */
  format?: (value: number) => string;
  /** Shown when either field can't be read. */
  invalidMessage: string;
  /** Text shown inside the start of each field, such as "$". */
  prefix?: string;
  inputMode?: "numeric" | "decimal";
  onCommit: (range: Range) => void;
};

/**
 * A minimum and a maximum as two typed fields (price, bedrooms). The search
 * updates half a second after typing stops, or straight away on Enter or
 * leaving a field, and only while both fields can be read and the minimum isn't
 * above the maximum.
 */
export function RangeInputs({ name, min: minValue, max: maxValue, parse, format = String, invalidMessage, prefix, inputMode = "numeric", onCommit }: Props) {
  const ids = useId();
  const [minText, setMinText] = useNumberText(minValue, parse, format);
  const [maxText, setMaxText] = useNumberText(maxValue, parse, format);

  const min = parse(minText);
  const max = parse(maxText);
  const minInvalid = Number.isNaN(min);
  const maxInvalid = Number.isNaN(max);
  const reversed = !minInvalid && !maxInvalid && min != null && max != null && min > max;
  const error = minInvalid || maxInvalid ? invalidMessage : reversed ? "The minimum is above the maximum." : null;

  const commit = () => {
    if (error) return;
    if (min !== minValue || max !== maxValue) onCommit({ min, max });
  };

  useCommitWhenSettled(`${minText}|${maxText}`, commit);

  // Leaving a field searches now and tidies what was typed ("750k" → "750,000").
  const onBlur = () => {
    commit();
    if (error) return;
    setMinText(min == null ? "" : format(min));
    setMaxText(max == null ? "" : format(max));
  };

  const field = (id: string, label: string, placeholder: string, text: string, setText: (t: string) => void, invalid: boolean) => (
    <div className="relative">
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      {prefix && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-slate-400">
          {prefix}
        </span>
      )}
      <input
        id={id}
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={onBlur}
        onKeyDown={(e) => e.key === "Enter" && commit()}
        aria-invalid={invalid || reversed || undefined}
        aria-describedby={error ? `${ids}-error` : undefined}
        className={`block w-full rounded-md border border-slate-300 py-2 pr-2 text-sm aria-invalid:border-red-500 aria-invalid:outline-red-500 ${prefix ? "pl-6" : "pl-3"}`}
      />
    </div>
  );

  return (
    <>
      <div className="mt-1 grid grid-cols-2 gap-2">
        {field(`${ids}-min`, `Minimum ${name}`, "Min", minText, setMinText, minInvalid)}
        {field(`${ids}-max`, `Maximum ${name}`, "Max", maxText, setMaxText, maxInvalid)}
      </div>
      {error && (
        <p id={`${ids}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </>
  );
}
