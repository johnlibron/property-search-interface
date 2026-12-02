"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";

export type SelectOption = { value: string; label: string; disabled?: boolean };
export type SelectGroup = { label: string; options: SelectOption[] };

type Props = {
  /** Put this on the field's <label htmlFor>, as with a native select. */
  id: string;
  /** Names the open list for screen readers; usually the label's text. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: (SelectOption | SelectGroup)[];
  disabled?: boolean;
  className?: string;
};

type Placement = { left: number; minWidth: number; maxHeight: number; top?: number; bottom?: number };

const GAP = 4;
const MAX_LIST_HEIGHT = 256;
const isGroup = (item: SelectOption | SelectGroup): item is SelectGroup => "options" in item;

/**
 * A dropdown whose list opens below the field (or above it when there's no
 * room), instead of the browser's native list. On macOS a native <select>
 * opens on top of the field and hides it.
 *
 * Follows the WAI-ARIA "select-only combobox" pattern: focus stays on the
 * field, arrow keys move through the options, Enter or Space picks one,
 * Escape closes, and typing jumps to a matching option. The list is
 * position: fixed so the scrolling filter sidebar can't clip it.
 */
export function Select({ id, label, value, onChange, options, disabled = false, className = "" }: Props) {
  const listId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: -Infinity });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [placement, setPlacement] = useState<Placement | null>(null);

  const flat = options.flatMap((item) => (isGroup(item) ? item.options : [item]));
  const selectedIndex = flat.findIndex((option) => option.value === value);
  const optionId = (index: number) => `${listId}-option-${index}`;

  /** The next enabled option from `start` in direction `step`, or -1. */
  const enabledFrom = (start: number, step: 1 | -1) => {
    for (let i = start; i >= 0 && i < flat.length; i += step) if (!flat[i].disabled) return i;
    return -1;
  };

  const show = () => {
    if (disabled) return;
    setActive(selectedIndex >= 0 && !flat[selectedIndex].disabled ? selectedIndex : enabledFrom(0, 1));
    setOpen(true);
  };

  const choose = (index: number) => {
    const option = flat[index];
    if (!option || option.disabled) return;
    setOpen(false);
    if (option.value !== value) onChange(option.value);
  };

  /** Type-ahead: letters typed within half a second match the start of a label. */
  const jumpTo = (key: string, now: number) => {
    const text = (now - typed.current.at < 500 ? typed.current.text : "") + key.toLowerCase();
    typed.current = { text, at: now };
    const from = text.length === 1 ? active + 1 : Math.max(active, 0);
    const order = [...flat.keys()].map((i) => (from + i) % flat.length);
    const match = order.find((i) => !flat[i].disabled && flat[i].label.toLowerCase().startsWith(text));
    if (match !== undefined) setActive(match);
    return match;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const { key } = event;
    const typing = key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey;
    const now = event.timeStamp;
    const midWord = key === " " && now - typed.current.at < 500;

    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || key === " ") {
        event.preventDefault();
        show();
      } else if (typing) {
        // Like a native select: typing picks a matching option without opening.
        const match = jumpTo(key, now);
        if (match !== undefined) choose(match);
      }
      return;
    }

    if (typing && (key !== " " || midWord)) {
      event.preventDefault();
      jumpTo(key, now);
      return;
    }
    switch (key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((i) => (enabledFrom(i + 1, 1) === -1 ? i : enabledFrom(i + 1, 1)));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive((i) => (enabledFrom(i - 1, -1) === -1 ? i : enabledFrom(i - 1, -1)));
        break;
      case "Home":
        event.preventDefault();
        setActive(enabledFrom(0, 1));
        break;
      case "End":
        event.preventDefault();
        setActive(enabledFrom(flat.length - 1, -1));
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        choose(active);
        break;
      case "Escape":
        event.preventDefault();
        setOpen(false);
        break;
      case "Tab":
        setOpen(false);
        break;
    }
  };

  const onTriggerClick = (event: MouseEvent<HTMLButtonElement>) => {
    // Enter and Space are handled on keydown; ignore the click they also cause.
    if (event.detail === 0) return;
    if (open) setOpen(false);
    else show();
  };

  // Place the list under the field, or above it when there's more room there.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const below = window.innerHeight - rect.bottom - GAP * 2;
      const above = rect.top - GAP * 2;
      const up = below < 160 && above > below;
      setPlacement({
        left: rect.left,
        minWidth: rect.width,
        maxHeight: Math.min(MAX_LIST_HEIGHT, up ? above : below),
        ...(up ? { bottom: window.innerHeight - rect.top + GAP } : { top: rect.bottom + GAP }),
      });
    };
    place();
    // Follow the field when the page or the sidebar scrolls (but not the list itself).
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && listRef.current?.contains(event.target)) return;
      place();
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  // Keep the highlighted option in view.
  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [open, active, placement]);

  const renderOption = (option: SelectOption) => {
    const index = flat.indexOf(option);
    const selected = index === selectedIndex;
    return (
      <li
        key={`${option.value}-${index}`}
        id={optionId(index)}
        role="option"
        aria-selected={selected}
        aria-disabled={option.disabled || undefined}
        data-index={index}
        onMouseMove={() => !option.disabled && active !== index && setActive(index)}
        onClick={() => choose(index)}
        className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-1.5 whitespace-nowrap ${
          option.disabled ? "cursor-not-allowed text-slate-300" : index === active ? "bg-orange-50 text-orange-900" : "text-slate-700"
        } ${selected ? "font-medium" : ""}`}
      >
        {option.label}
        {selected && (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="size-4 shrink-0 text-orange-600">
            <path
              fillRule="evenodd"
              d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.58l7.3-7.3a1 1 0 0 1 1.4 0Z"
              clipRule="evenodd"
            />
          </svg>
        )}
      </li>
    );
  };

  return (
    <div className={`relative mt-1 ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        disabled={disabled}
        onClick={onTriggerClick}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        className={`block w-full truncate rounded-md border bg-white py-2 pr-9 pl-3 text-left text-sm text-slate-900 outline-none focus-visible:border-orange-500 focus-visible:ring-2 focus-visible:ring-orange-500/30 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 ${
          open ? "border-orange-500" : "border-slate-300"
        }`}
      >
        {flat[selectedIndex]?.label ?? flat[0]?.label}
      </button>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="currentColor"
        className={`pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
      >
        <path
          fillRule="evenodd"
          d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
          clipRule="evenodd"
        />
      </svg>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          // Keep focus on the field while clicking in the list.
          onMouseDown={(event) => event.preventDefault()}
          style={placement ?? { visibility: "hidden" }}
          className="fixed z-50 max-w-80 overflow-y-auto rounded-md border border-slate-200 bg-white py-1 text-sm shadow-lg"
        >
          {options.map((item, groupIndex) =>
            isGroup(item) ? (
              <li key={`group-${item.label}`} role="presentation">
                <div
                  id={`${listId}-group-${groupIndex}`}
                  className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase"
                >
                  {item.label}
                </div>
                <ul role="group" aria-labelledby={`${listId}-group-${groupIndex}`}>
                  {item.options.map(renderOption)}
                </ul>
              </li>
            ) : (
              renderOption(item)
            ),
          )}
        </ul>
      )}
    </div>
  );
}
