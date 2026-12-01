import Link from "next/link";
import { memo, type ReactNode } from "react";
import type { Property } from "@/lib/api/schemas";
import { formatPrice, formatRelativeDays, PROPERTY_TYPE_LABELS, STATUS_LABELS } from "@/lib/format";
import { ChangeBadge } from "@/features/realtime/ChangeBadge";
import { PropertyArt } from "./PropertyArt";

const STATUS_STYLES = {
  active: "bg-emerald-100 text-emerald-800",
  under_offer: "bg-amber-100 text-amber-800",
  sold: "bg-slate-800 text-white",
} as const;

type Props = {
  property: Property;
  /** Slot for the watch button, so the card itself stays presentational. */
  action?: ReactNode;
};

/**
 * Memoised: when one listing changes (a live price update, a watch toggle),
 * only that card re-renders, not the whole list.
 */
export const PropertyCard = memo(function PropertyCard({ property, action }: Props) {
  const facts = [
    property.bedrooms != null && `${property.bedrooms} bed`,
    property.bathrooms != null && `${property.bathrooms} bath`,
    property.car_spaces != null && `${property.car_spaces} car`,
    property.land_area_sqm != null && `${property.land_area_sqm.toLocaleString("en-AU")} m²`,
  ].filter(Boolean);

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <div className="relative">
        <PropertyArt type={property.property_type} />
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[property.status]}`}>
          {STATUS_LABELS[property.status]}
        </span>
        {action && <div className="absolute right-3 top-3 z-10">{action}</div>}
        <div className="absolute bottom-3 left-3">
          <ChangeBadge propertyId={property.id} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <p className="text-lg font-semibold" data-testid="price">
          {formatPrice(property.price)}
        </p>
        <h3 className="text-sm font-medium text-slate-800">
          <Link href={`/properties/${property.id}`} className="after:absolute after:inset-0 hover:underline">
            {property.address}
          </Link>
        </h3>
        <p className="text-sm text-slate-600">{facts.join(" · ")}</p>
        <div className="mt-auto flex items-center justify-between pt-2 text-xs text-slate-500">
          <span>{property.category ?? PROPERTY_TYPE_LABELS[property.property_type]}</span>
          <span>
            {property.distance_km != null ? `${property.distance_km} km away` : formatRelativeDays(property.listed_at)}
          </span>
        </div>
      </div>
    </article>
  );
});
