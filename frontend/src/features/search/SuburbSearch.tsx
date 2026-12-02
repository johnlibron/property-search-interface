"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Suburb } from "@/lib/api/schemas";
import { MAX_NEAR_SUBURBS } from "@/lib/search-params";
import { filterSuburbs, groupByState, STATE_NAMES } from "./suburbs";

type Props = {
  /** Put this on the field's <label htmlFor>. */
  id: string;
  suburbs: Suburb[] | undefined;
  /** Chosen suburb ids, in the order they were picked. */
  value: number[];
  onChange: (suburbIds: number[]) => void;
};

type Placement = { left: number; top: number; width: number; maxHeight: number };

const GAP = 4;
const MAX_LIST_HEIGHT = 288;

const suburbLabel = (suburb: Suburb) => `${suburb.name} ${suburb.state}`;

/**
 * "Near suburbs" as a search box that picks several: typing a suburb, postcode
 * or state narrows the list below it, grouped by state, and each pick shows as
 * a chip under the field. Follows the WAI-ARIA combobox pattern with a
 * multi-select list: arrow keys move through the matches, Enter adds or removes
 * one, Escape closes the list, and Backspace in the empty field removes the
 * last chip. The list is position: fixed so the scrolling sidebar can't clip it.
 */
export function SuburbSearch({ id, suburbs, value, onChange }: Props) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [placement, setPlacement] = useState<Placement | null>(null);

  const byId = new Map(suburbs?.map((suburb) => [suburb.id, suburb]));
  const chosen = value.flatMap((suburbId) => byId.get(suburbId) ?? []);
  const full = value.length >= MAX_NEAR_SUBURBS;
  const searching = query.trim() !== "";
  const groups = groupByState(filterSuburbs(suburbs ?? [], query));
  const flat = groups.flatMap(([, list]) => list);
  const optionId = (index: number) => `${listId}-option-${index}`;

  const openList = (activeIndex: number) => {
    setActive(activeIndex);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  const toggle = (suburb: Suburb | undefined) => {
    if (!suburb) return;
    const picked = value.includes(suburb.id);
    if (!picked && full) return;
    onChange(picked ? value.filter((v) => v !== suburb.id) : [...value, suburb.id]);
    // Clear the text so the next suburb can be typed; the list stays open.
    if (searching) {
      setQuery("");
      setActive(0);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!open) openList(0);
        else setActive((i) => Math.min(i + 1, flat.length - 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        if (open) setActive((i) => Math.max(i - 1, 0));
        break;
      case "Enter":
        if (open) {
          event.preventDefault();
          toggle(flat[active]);
        }
        break;
      case "Escape":
        if (open || searching) {
          event.preventDefault();
          close();
        }
        break;
      case "Backspace":
        if (query === "" && value.length) onChange(value.slice(0, -1));
        break;
    }
  };

  // Keep the list under the field while the page or the sidebar scrolls.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = inputRef.current?.getBoundingClientRect();
      if (!rect) return;
      const top = rect.bottom + GAP;
      setPlacement({ left: rect.left, top, width: rect.width, maxHeight: Math.max(120, Math.min(MAX_LIST_HEIGHT, window.innerHeight - top - 8)) });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  useEffect(() => {
    if (open && active >= 0) document.getElementById(optionId(active))?.scrollIntoView?.({ block: "nearest" });
    // optionId only depends on listId, which never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  const option = (suburb: Suburb, index: number) => {
    const picked = value.includes(suburb.id);
    const disabled = !picked && full;
    return (
      <li
        key={suburb.id}
        id={optionId(index)}
        role="option"
        aria-selected={picked}
        aria-disabled={disabled || undefined}
        onClick={() => toggle(suburb)}
        onMouseMove={() => active !== index && setActive(index)}
        className={`flex cursor-pointer items-baseline gap-2 px-3 py-1.5 text-sm ${index === active ? "bg-orange-50 text-orange-900" : "text-slate-700"} ${
          disabled ? "cursor-not-allowed opacity-50" : ""
        }`}
      >
        <span aria-hidden="true" className="w-3 shrink-0 text-orange-600">
          {picked ? "✓" : ""}
        </span>
        {/* Written like an address ("Chatswood NSW 2067"), so the postcode doesn't read as a count. */}
        <span className="flex-1">
          <span className={picked ? "font-medium" : undefined}>{suburb.name}</span>{" "}
          <span className="text-slate-500">
            {suburb.state} {suburb.postcode}
          </span>
        </span>
      </li>
    );
  };

  let index = 0;
  return (
    <div>
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        placeholder={chosen.length ? "Add another suburb" : "Suburb, postcode or state"}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          openList(0);
        }}
        onClick={() => (open ? setOpen(false) : openList(0))}
        onKeyDown={onKeyDown}
        onBlur={close}
        className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400"
      />
      {chosen.length > 0 && (
        <ul aria-label="Chosen suburbs" className="mt-2 flex flex-wrap gap-1.5">
          {chosen.map((suburb) => (
            <li key={suburb.id} className="flex items-center gap-1 rounded-full bg-orange-50 py-0.5 pr-1 pl-2.5 text-xs text-orange-900">
              {suburbLabel(suburb)}
              <button
                type="button"
                aria-label={`Remove ${suburbLabel(suburb)}`}
                onClick={() => onChange(value.filter((v) => v !== suburb.id))}
                className="rounded-full px-1 text-orange-700 hover:bg-orange-100 hover:text-orange-900"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <ul
        id={listId}
        role="listbox"
        aria-label="Suburbs"
        aria-multiselectable="true"
        hidden={!open}
        // Clicking in the list mustn't blur the field before the click lands.
        onMouseDown={(e) => e.preventDefault()}
        style={placement ? { left: placement.left, top: placement.top, width: placement.width, maxHeight: placement.maxHeight } : undefined}
        className="fixed z-50 overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg"
      >
        {full && (
          <li role="presentation" className="px-3 py-1.5 text-xs text-slate-500">
            Up to {MAX_NEAR_SUBURBS} suburbs. Remove one to add another.
          </li>
        )}
        {groups.map(([state, list]) => (
          <li key={state} role="presentation">
            <div id={`${listId}-${state}`} className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              {STATE_NAMES[state] ?? state}
            </div>
            <ul role="group" aria-labelledby={`${listId}-${state}`}>
              {list.map((suburb) => option(suburb, index++))}
            </ul>
          </li>
        ))}
        {searching && groups.length === 0 && (
          <li role="presentation" className="px-3 py-2 text-sm text-slate-500">
            No suburbs match “{query.trim()}”
          </li>
        )}
      </ul>
    </div>
  );
}
