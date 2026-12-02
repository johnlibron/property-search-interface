import { z } from "zod";

// Runtime shapes of API responses. Parsing at the boundary means a backend
// change shows up as one clear error instead of `undefined` deep in the UI.

export const PROPERTY_TYPES = [
  "house",
  "apartment",
  "townhouse",
  "land",
  "acreage",
  "rural",
  "retail",
  "office",
  "industrial",
] as const;
export const STATUSES = ["active", "under_offer", "sold"] as const;
export const SORTS = ["newest", "price_asc", "price_desc"] as const;

export const suburbSchema = z.object({
  id: z.number(),
  name: z.string(),
  state: z.string(),
  postcode: z.string(),
});

export const propertySchema = z.object({
  id: z.number(),
  address: z.string(),
  property_type: z.enum(PROPERTY_TYPES),
  category: z.string().nullable(),
  status: z.enum(STATUSES),
  price: z.number(),
  bedrooms: z.number().nullable(),
  bathrooms: z.number().nullable(),
  car_spaces: z.number().nullable(),
  land_area_sqm: z.number().nullable(),
  sale_method: z.string().nullable(),
  listed_at: z.string(),
  sold_at: z.string().nullable(),
  latitude: z.number(),
  longitude: z.number(),
  distance_km: z.number().optional(),
  suburb: suburbSchema,
});

export const propertyEventSchema = z.object({
  id: z.number(),
  kind: z.enum(["price_changed", "status_changed"]),
  from_value: z.string().nullable(),
  to_value: z.string(),
  created_at: z.string(),
});

export const propertyDetailSchema = propertySchema.extend({
  year_built: z.number().nullable(),
  division: z.string(),
  details: z.record(z.string(), z.unknown()),
  events: z.array(propertyEventSchema),
});

export const searchPageSchema = z.object({
  data: z.array(propertySchema),
  meta: z.object({
    next_cursor: z.string().nullable(),
    limit: z.number(),
    sort: z.enum(SORTS),
    total: z.number().optional(),
  }),
});

export const facetsSchema = z.object({
  data: z.object({
    property_types: z.array(z.object({ value: z.enum(PROPERTY_TYPES), count: z.number() })),
    statuses: z.array(z.enum(STATUSES)),
    price: z.object({ min: z.number().nullable(), max: z.number().nullable() }),
    bedrooms: z.object({ max: z.number().nullable() }),
    suburbs: z.array(suburbSchema.extend({ count: z.number() })),
    sorts: z.array(z.enum(SORTS)),
  }),
});

export const typeCountsSchema = z.object({
  data: z.array(z.object({ value: z.enum(PROPERTY_TYPES), count: z.number() })),
});

export const userSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
  created_at: z.string(),
});

export const sessionSchema = z.object({
  user: userSchema,
  access_token: z.string(),
  token_type: z.literal("Bearer"),
  expires_in: z.number(),
});

export const watchlistItemSchema = z.object({
  id: z.number(),
  property_id: z.number(),
  created_at: z.string(),
  property: propertySchema,
});

export const savedSearchSchema = z.object({
  id: z.number(),
  name: z.string(),
  filters: z.record(z.string(), z.union([z.string(), z.number(), z.array(z.union([z.string(), z.number()]))])),
  created_at: z.string(),
  updated_at: z.string(),
});

export const cableMessageSchema = z.object({
  type: z.enum(["property.changed", "watchlist.changed"]),
  property: propertySchema,
  changes: z.array(propertyEventSchema),
});

export type Suburb = z.infer<typeof suburbSchema>;
export type Property = z.infer<typeof propertySchema>;
export type PropertyEvent = z.infer<typeof propertyEventSchema>;
export type PropertyDetail = z.infer<typeof propertyDetailSchema>;
export type SearchPage = z.infer<typeof searchPageSchema>;
export type Facets = z.infer<typeof facetsSchema>["data"];
export type User = z.infer<typeof userSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type WatchlistItem = z.infer<typeof watchlistItemSchema>;
export type SavedSearch = z.infer<typeof savedSearchSchema>;
export type CableMessage = z.infer<typeof cableMessageSchema>;
export type PropertyType = (typeof PROPERTY_TYPES)[number];
export type Status = (typeof STATUSES)[number];
export type Sort = (typeof SORTS)[number];
