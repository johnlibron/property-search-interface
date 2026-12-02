/** Only follow same-site paths after login ("/watchlist", not "//evil.com" or "https://…"). */
export function safeRedirect(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
