"use client";

import { useEffect, useId } from "react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { RADIUS_KM } from "@/lib/search-params";
import { NUMBER_INPUT_DELAY_MS, parseKm, useNumberText } from "./number-input";

type Props = {
  id: string;
  /** The radius in the URL. */
  value: number;
  /** No suburb chosen yet. */
  disabled: boolean;
  onCommit: (km: number) => void;
};

/**
 * Search radius as a typed number of kilometres (1–100, the API's limit). It
 * searches half a second after typing stops, or on Enter or leaving the field.
 * Leaving the field empty or out of range puts the current radius back.
 */
export function RadiusInput({ id, value, disabled, onCommit }: Props) {
  const errorId = useId();
  const [text, setText] = useNumberText(value, parseKm);
  const km = parseKm(text);
  const valid = km != null && !Number.isNaN(km) && km >= RADIUS_KM.min && km <= RADIUS_KM.max;

  const commit = () => {
    if (valid && km !== value) onCommit(km);
  };

  const debounced = useDebouncedValue(text, NUMBER_INPUT_DELAY_MS);
  useEffect(() => {
    if (debounced === text) commit();
    // Only a settled change of the typed text should search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  return (
    <>
      <div className={`mt-2 flex items-center gap-2 text-sm ${disabled ? "text-slate-400" : "text-slate-600"}`}>
        <label className="sr-only" htmlFor={id}>
          Search radius
        </label>
        <span aria-hidden="true">Within</span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && commit()}
          onBlur={() => {
            commit();
            if (!valid) setText(String(value));
          }}
          aria-invalid={!valid || undefined}
          aria-describedby={valid ? undefined : errorId}
          className="w-16 rounded-md border border-slate-300 px-2 py-1.5 text-right text-sm text-slate-900 tabular-nums disabled:bg-slate-50 disabled:text-slate-400 aria-invalid:border-red-500"
        />
        <span aria-hidden="true">km</span>
      </div>
      {disabled && <p className="mt-1 text-xs text-slate-400">Choose a suburb to search around it.</p>}
      {!valid && !disabled && (
        <p id={errorId} className="mt-1 text-xs text-red-600">
          Enter {RADIUS_KM.min}–{RADIUS_KM.max} km.
        </p>
      )}
    </>
  );
}
