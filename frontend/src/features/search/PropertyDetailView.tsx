"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { ChangeBadge } from "@/features/realtime/ChangeBadge";
import type { PropertyDetail } from "@/lib/api/schemas";
import { describePriceChange, formatPrice, propertyTypeLabel, STATUS_LABELS } from "@/lib/format";
import { PropertyArt } from "./PropertyArt";
import { propertyDetailQueryOptions } from "./queries";

const dateFormat = new Intl.DateTimeFormat("en-AU", { dateStyle: "medium" });

function describeEvent(event: PropertyDetail["events"][number]) {
  if (event.kind === "price_changed" && event.from_value) {
    return `Price ${formatPrice(Number(event.to_value))} (${describePriceChange(Number(event.from_value), Number(event.to_value))})`;
  }
  const label = STATUS_LABELS[event.to_value as keyof typeof STATUS_LABELS] ?? event.to_value;
  return `Status changed to ${label}`;
}

/**
 * A listing's details. The server prefetches the query; reading it from the
 * cache means a live change (which invalidates it) refetches and re-renders the
 * price, status and history, with the same pill the cards show.
 */
export function PropertyDetailView({ id }: { id: number }) {
  const { data: property } = useSuspenseQuery(propertyDetailQueryOptions(id));
  const facts: [string, string | number | null][] = [
    ["Type", propertyTypeLabel(property)],
    ["Bedrooms", property.bedrooms],
    ["Bathrooms", property.bathrooms],
    ["Car spaces", property.car_spaces],
    ["Land area", property.land_area_sqm != null ? `${property.land_area_sqm.toLocaleString("en-AU")} m²` : null],
    ["Year built", property.year_built],
    ["Listed", dateFormat.format(new Date(property.listed_at))],
  ];

  return (
    <article className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <PropertyArt type={property.property_type} />
      <div className="space-y-6 p-6">
        <header>
          <p className="text-sm font-medium text-slate-500">{STATUS_LABELS[property.status]}</p>
          <h1 className="mt-1 text-2xl font-semibold">{property.address}</h1>
          <div className="mt-2 flex items-center gap-3">
            <p className="text-3xl font-bold" data-testid="price">
              {formatPrice(property.price)}
            </p>
            <ChangeBadge propertyId={property.id} />
          </div>
        </header>

        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {facts
            .filter(([, value]) => value != null)
            .map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
        </dl>

        <section>
          <h2 className="font-semibold">Price and status history</h2>
          {property.events.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">No changes since it was listed.</p>
          ) : (
            <ol className="mt-2 space-y-2 text-sm">
              {property.events.map((event) => (
                <li key={event.id} className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <span>{describeEvent(event)}</span>
                  <time className="text-slate-500" dateTime={event.created_at}>
                    {dateFormat.format(new Date(event.created_at))}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </article>
  );
}
