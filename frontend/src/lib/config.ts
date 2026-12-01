// The Rails API is reached at different addresses from the browser and from the
// Next.js server (inside Docker the server uses the service name).
const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const config = {
  apiUrl: typeof window === "undefined" ? (process.env.API_INTERNAL_URL ?? PUBLIC_API_URL) : PUBLIC_API_URL,
  cableUrl: process.env.NEXT_PUBLIC_CABLE_URL ?? "ws://localhost:4000/cable",
};
