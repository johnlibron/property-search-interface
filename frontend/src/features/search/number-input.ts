import { useEffect, useState } from "react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { BEDROOMS } from "@/lib/search-params";

/** How long after the last keystroke a typed number starts a search. */
export const NUMBER_INPUT_DELAY_MS = 500;

/**
 * Reads a price the way people type one: "750000", "750,000", "$750k" or "1.5m".
 * Empty means no limit (undefined); anything else that isn't a price is NaN.
 */
export function parsePrice(text: string): number | undefined {
  const cleaned = text.trim().toLowerCase().replace(/[$,\s]/g, "");
  if (cleaned === "") return undefined;
  const match = /^(\d+(?:\.\d+)?)([km])?$/.exec(cleaned);
  if (!match) return NaN;
  const multiplier = match[2] === "m" ? 1_000_000 : match[2] === "k" ? 1_000 : 1;
  return Math.round(Number(match[1]) * multiplier);
}

export const formatPriceInput = (value: number) => value.toLocaleString("en-AU");

/** A whole number (kilometres, bedrooms), undefined when empty, or NaN. */
export function parseWholeNumber(text: string): number | undefined {
  const cleaned = text.trim();
  if (cleaned === "") return undefined;
  return /^\d+$/.test(cleaned) ? Number(cleaned) : NaN;
}

/** A bedroom count: 1–20, undefined when empty, NaN for anything else. */
export function parseBedrooms(text: string): number | undefined {
  const n = parseWholeNumber(text);
  return n != null && (n < BEDROOMS.min || n > BEDROOMS.max) ? NaN : n;
}

/**
 * The text in a number field, kept in step with the value in the URL: when the
 * URL changes from outside (back/forward, clear filters, a saved search) the
 * field shows the new value, but text that already means the current value
 * (say "750k" for 750000) is left as typed.
 */
export function useNumberText(
  value: number | undefined,
  parse: (text: string) => number | undefined,
  format: (value: number) => string = String,
) {
  const [text, setText] = useState(value == null ? "" : format(value));
  const [last, setLast] = useState(value);
  if (value !== last) {
    setLast(value);
    if (parse(text) !== value) setText(value == null ? "" : format(value));
  }
  return [text, setText] as const;
}

/**
 * Calls `commit` once `text` has stopped changing for NUMBER_INPUT_DELAY_MS.
 * Pass every field's text in one string when several fields commit together.
 */
export function useCommitWhenSettled(text: string, commit: () => void) {
  const debounced = useDebouncedValue(text, NUMBER_INPUT_DELAY_MS);
  useEffect(() => {
    if (debounced === text) commit();
    // Only a settled change of the typed text should search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
}
