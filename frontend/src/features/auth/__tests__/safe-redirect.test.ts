import { safeRedirect } from "../safe-redirect";

it.each([
  ["/watchlist", "/watchlist"],
  ["/?q=richmond", "/?q=richmond"],
  ["//evil.com", "/"],
  ["/\\evil.com", "/"],
  ["https://evil.com", "/"],
  [null, "/"],
])("safeRedirect(%p) -> %p", (input, expected) => {
  expect(safeRedirect(input)).toBe(expected);
});
