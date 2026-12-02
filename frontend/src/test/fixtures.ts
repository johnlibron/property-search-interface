import type { Property, Session } from "@/lib/api/schemas";

export const demoUser = { id: 1, email: "demo@example.com", name: "Demo Buyer", created_at: "2026-12-01T00:00:00Z" };

export const session = (token = "access-1"): Session => ({ user: demoUser, access_token: token, token_type: "Bearer", expires_in: 900 });

let nextId = 1;
export function makeProperty(overrides: Partial<Property> = {}): Property {
  const id = overrides.id ?? nextId++;
  return {
    id,
    address: `${id} Example Street, Richmond VIC 3121`,
    property_type: "house",
    category: "Detached House",
    status: "active",
    price: 850_000 + id * 1000,
    bedrooms: 3,
    bathrooms: 2,
    car_spaces: 1,
    land_area_sqm: 450,
    sale_method: "auction",
    listed_at: "2026-11-25T10:00:00Z",
    sold_at: null,
    latitude: -37.823,
    longitude: 144.998,
    suburb: { id: 1, name: "Richmond", state: "VIC", postcode: "3121" },
    ...overrides,
  };
}
