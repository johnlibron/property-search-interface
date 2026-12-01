import { memo } from "react";
import type { PropertyType } from "@/lib/api/schemas";

// The seed data has no photos, so each card gets a simple illustration by type.
const PALETTE: Record<PropertyType, string> = {
  house: "from-orange-100 to-amber-200 text-orange-700",
  apartment: "from-sky-100 to-indigo-200 text-indigo-700",
  townhouse: "from-rose-100 to-orange-200 text-rose-700",
  land: "from-lime-100 to-green-200 text-green-700",
  acreage: "from-emerald-100 to-lime-200 text-emerald-700",
  rural: "from-yellow-100 to-lime-200 text-yellow-700",
  retail: "from-fuchsia-100 to-pink-200 text-fuchsia-700",
  office: "from-slate-100 to-slate-300 text-slate-700",
  industrial: "from-zinc-200 to-stone-300 text-stone-700",
};

const ICONS: Partial<Record<PropertyType, string>> = {
  apartment: "M6 3h12v18H6zM9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2",
  land: "M3 18c4-6 7-6 9-3s5 3 9-3M3 21h18",
  acreage: "M3 18c4-6 7-6 9-3s5 3 9-3M3 21h18M7 9v4M17 7v4",
  rural: "M3 18c4-6 7-6 9-3s5 3 9-3M3 21h18M7 9v4M17 7v4",
  office: "M4 21V5l8-2v18M12 7h8v14M7 8h2M7 12h2M7 16h2M15 11h2M15 15h2",
  retail: "M3 9l2-5h14l2 5M4 9h16v12H4zM9 21v-6h6v6",
  industrial: "M3 21V11l6 3V11l6 3V6h6v15z",
};
const HOUSE = "M3 11l9-7 9 7M5 10v11h14V10M10 21v-6h4v6";

export const PropertyArt = memo(function PropertyArt({ type }: { type: PropertyType }) {
  return (
    <div className={`flex h-36 items-center justify-center bg-gradient-to-br ${PALETTE[type]}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" className="size-16 opacity-70" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICONS[type] ?? HOUSE} />
      </svg>
    </div>
  );
});
