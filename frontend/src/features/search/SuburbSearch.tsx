"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Suburb } from "@/lib/api/schemas";
import { filterSuburbs, groupByState, STATE_NAMES } from "./suburbs";

type Props = {
  /** Put this on the field's <label htmlFor>. */
  id: string;
  suburbs: Suburb[] | undefined;
  value: number | undefined;
  onChange: (suburbId: number | undefined) => void;
};

type Placement = { left: number; top: number; width: number; maxHeight: number };

const GAP = 4;
const MAX_LIST_HEIGHT = 288;

/**
 * "Near suburb" as a search box: typing a suburb name or postcode narrows the
 * list below it, grouped by state. Follows the WAI-ARIA combobox pattern with
 * a list that filters as you type: arrow keys move through the matches, Enter
 * picks one, Escape closes the list and puts the chosen suburb's name back.
 * The list is position: fixed so the scrolling filter sidebar can't clip it.
 */
export function SuburbSearch({ id, suburbs, value, onChange }: Props) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // null while not typing: the field then shows the chosen suburb.
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [placement, setPlacement] = useState<Placement | null>(null);

  const selected = suburbs?.find((suburb) => suburb.id === value);
  const text = query ?? (selected ? `${selected.name} ${selected.state}` : "");
  const searching = query !== null && query.trim() !== "";
  const groups = groupByState(filterSuburbs(suburbs ?? [], searching ? query : ""));
  // "Anywhere" (undefined) comes first until you start typing.
  const flat: (Suburb | undefined)[] = [...(searching ? [] : [undefined]), ...groups.flatMap(([, list]) => list)];
  const optionId = (index: number) => `${listId}-option-${index}`;

  const openList = (activeIndex: number) => {
    setActive(activeIndex);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setQuery(null);
  };

  const choose = (index: number) => {
    if (index < 0 || index >= flat.length) return;
    const suburb = flat[index];
    close();
    if (suburb?.id !== value) onChange(suburb?.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!open) openList(Math.max(flat.indexOf(selected), 0));
        else setActive((i) => Math.min(i + 1, flat.length - 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        if (open) setActive((i) => Math.max(i - 1, 0));
        break;
      case "Enter":
        if (open) {
          event.preventDefault();
          choose(active);
        }
        break;
      case "Escape":
        if (open || query !== null) {
          event.preventDefault();
          close();
        }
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

  const option = (suburb: Suburb | undefined, index: number) => (
    <li
      key={suburb?.id ?? "anywhere"}
      id={optionId(index)}
      role="option"
      aria-selected={suburb?.id === value}
      onClick={() => choose(index)}
      onMouseMove={() => active !== index && setActive(index)}
      className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-1.5 text-sm ${
        index === active ? "bg-orange-50 text-orange-900" : "text-slate-700"
      } ${suburb?.id === value ? "font-medium" : ""}`}
    >
      {suburb ? (
        <>
          <span>{suburb.name}</span>
          <span className="text-xs text-slate-400">{suburb.postcode}</span>
        </>
      ) : (
        "Anywhere"
      )}
    </li>
  );

  let index = searching ? 0 : 1;
  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        placeholder="Suburb or postcode"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        value={text}
        onChange={(e) => {
          setQuery(e.target.value);
          openList(0);
        }}
        onClick={() => (open ? setOpen(false) : openList(Math.max(flat.indexOf(selected), 0)))}
        onFocus={(e) => e.target.select()}
        onKeyDown={onKeyDown}
        onBlur={close}
        className="mt-1 block w-full rounded-md border border-slate-300 bg-white py-2 pr-8 pl-3 text-sm placeholder:text-slate-400"
      />
      {selected && query === null && (
        <button
          type="button"
          aria-label="Clear suburb"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange(undefined)}
          className="absolute top-1/2 right-2 mt-0.5 -translate-y-1/2 rounded px-1 text-slate-400 hover:text-slate-700"
        >
          ×
        </button>
      )}
      <ul
        id={listId}
        role="listbox"
        aria-label="Suburbs"
        hidden={!open}
        // Clicking in the list mustn't blur the field before the click lands.
        onMouseDown={(e) => e.preventDefault()}
        style={placement ? { left: placement.left, top: placement.top, width: placement.width, maxHeight: placement.maxHeight } : undefined}
        className="fixed z-50 overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg"
      >
        {!searching && option(undefined, 0)}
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
