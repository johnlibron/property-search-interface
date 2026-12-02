import { test as base, expect, type Page } from "@playwright/test";

export const API = "http://localhost:4000";

/**
 * Each test gets its own client IP (X-Forwarded-For, which Rails trusts from
 * localhost), so the per-IP rate limits apply per test instead of adding up
 * across the run. The real limits stay on.
 */
/** A valid private IP. Rails ignores an X-Forwarded-For it can't parse and counts the request against 127.0.0.1. */
export function randomIp() {
  const n = () => Math.floor(Math.random() * 250) + 1;
  return `10.${n()}.${n()}.${n()}`;
}

/** Shows the mouse pointer and clicks in recorded videos (headless has no cursor). */
const CURSOR_SCRIPT = `
  window.addEventListener("DOMContentLoaded", () => {
    const dot = document.createElement("div");
    dot.setAttribute("aria-hidden", "true");
    dot.style.cssText = "position:fixed;z-index:2147483647;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:rgba(234,88,12,.35);border:2px solid #ea580c;pointer-events:none;transition:transform .12s;left:-50px;top:-50px";
    document.body.appendChild(dot);
    addEventListener("mousemove", (e) => { dot.style.left = e.clientX + "px"; dot.style.top = e.clientY + "px"; }, true);
    addEventListener("mousedown", () => { dot.style.transform = "scale(.6)"; }, true);
    addEventListener("mouseup", () => { dot.style.transform = "scale(1)"; }, true);
  });
`;

type Fixtures = { ip: string };

export const test = base.extend<Fixtures>({
  ip: async ({}, use) => use(randomIp()),

  page: async ({ page, ip }, use) => {
    await page.setExtraHTTPHeaders({ "X-Forwarded-For": ip });
    if (process.env.EVIDENCE === "1") await page.addInitScript(CURSOR_SCRIPT);
    await use(page);
  },
});

export { expect };

let counter = 0;
export function uniqueEmail(prefix = "e2e") {
  return `${prefix}-${Date.now()}-${counter++}@example.com`;
}

/** Creates an account through the API; the refresh cookie lands in the page's browser context. */
export async function signUp(page: Page, ip: string, name = "E2E Buyer") {
  const email = uniqueEmail();
  const response = await page.request.post(`${API}/api/v1/auth/register`, {
    data: { user: { name, email, password: "password123" } },
    headers: { "X-Forwarded-For": ip },
  });
  expect(response.status()).toBe(201);
  return { email, password: "password123", name };
}

/** Applies a market change (development-only endpoint) and returns the updated listing. */
export async function marketTick(page: Page, propertyId: number, kind: "price_drop" | "price_rise" | "under_offer" | "sold") {
  const response = await page.request.post(`${API}/dev/market/tick`, { data: { property_id: propertyId, kind } });
  expect(response.ok()).toBeTruthy();
  return (await response.json()).data as { id: number; price: number; status: string };
}

/** Opens a filter dropdown by its label and clicks an option, like a person would. */
export async function choose(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("listbox", { name: label }).getByRole("option", { name: option, exact: true }).click();
  await expect(page.getByRole("combobox", { name: label })).toHaveText(option);
}

/** Small pause so a recorded video shows the result before moving on. No-op in fast runs. */
export async function beat(page: Page, ms = 900) {
  if (process.env.EVIDENCE === "1") await page.waitForTimeout(ms);
}

export function propertyIdFrom(href: string | null) {
  return Number(href?.split("/").pop());
}
