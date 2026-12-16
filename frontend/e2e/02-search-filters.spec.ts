import { API, beat, choose, expect, test } from "./fixtures";

const prices = async (page: import("@playwright/test").Page) =>
  (await page.getByTestId("price").allTextContents()).map((t) => Number(t.replace(/[^\d]/g, "")));

test("filter by text, price, bedrooms, type and sort", async ({ page }) => {
  await page.goto("/");
  const total = page.getByRole("region", { name: "Search results" }).locator("p").first();
  await expect(total).toContainText("properties");
  const allCount = await total.innerText();
  const houseType = page.getByRole("search").locator("label").filter({ hasText: /^House/ });
  const allHouses = await houseType.innerText();
  await beat(page);

  await page.getByLabel("Address, suburb or postcode").pressSequentially("Box Hill", { delay: 60 });
  await expect(page).toHaveURL(/q=Box\+Hill/);
  await expect(total).not.toHaveText(allCount);
  for (const address of await page.locator("article h3").allTextContents()) expect(address).toContain("Box Hill");
  // The type counts follow the search.
  await expect(houseType).not.toHaveText(allHouses);
  await beat(page);

  // Prices are typed; "500k" and "1.5m" work as well as full numbers.
  await page.getByLabel("Minimum price").pressSequentially("500k", { delay: 80 });
  await page.getByLabel("Maximum price").pressSequentially("1.5m", { delay: 80 });
  await page.getByLabel("Maximum price").press("Enter");
  await expect(page).toHaveURL(/min_price=500000/);
  await expect(page).toHaveURL(/max_price=1500000/);
  await beat(page);

  await page.getByLabel("Minimum bedrooms").pressSequentially("3", { delay: 80 });
  await page.getByLabel("Maximum bedrooms").pressSequentially("4", { delay: 80 });
  await page.getByLabel("Maximum bedrooms").press("Enter");
  await page.getByLabel(/^House/).check();
  await expect(page).toHaveURL(/min_bedrooms=3/);
  await expect(page).toHaveURL(/max_bedrooms=4/);
  await expect(page).toHaveURL(/property_types=house/);
  await beat(page);

  await choose(page, "Sort by", "Price (low to high)");
  await expect(page).toHaveURL(/sort=price_asc/);
  await expect(page.locator('section[aria-busy="true"]')).toHaveCount(0);

  const shown = await prices(page);
  expect(shown.length).toBeGreaterThan(0);
  expect(shown.every((p) => p >= 500_000 && p <= 1_500_000)).toBe(true);
  expect(shown).toEqual([...shown].sort((a, b) => a - b));
  for (const facts of await page.locator("article h3 + p").allTextContents()) {
    const beds = Number(facts.match(/(\d+) bed/)?.[1]);
    expect(beds >= 3 && beds <= 4).toBe(true);
  }
  await beat(page, 1500);

  // The URL is the search: reloading keeps every filter.
  await page.reload();
  await expect(page.getByLabel("Minimum price")).toHaveValue("500,000");
  await expect(page.getByLabel("Maximum price")).toHaveValue("1,500,000");
  await expect(page.getByLabel("Minimum bedrooms")).toHaveValue("3");
  await expect(page.getByLabel("Maximum bedrooms")).toHaveValue("4");
  await expect(page.getByLabel(/^House/)).toBeChecked();

  await page.getByRole("button", { name: /Clear filters/ }).first().click();
  await expect(total).toHaveText(allCount);
  await expect(page.getByLabel("Minimum bedrooms")).toHaveValue("");
  await expect(page.getByRole("combobox", { name: "Near suburbs" })).toHaveCount(1);
  await beat(page);

  // Each change is a history entry: Back brings the cleared filters back.
  await page.goBack();
  await expect(page).toHaveURL(/min_bedrooms=3/);
  await expect(page.getByLabel("Minimum bedrooms")).toHaveValue("3");
  await expect(page.getByLabel(/^House/)).toBeChecked();
  await beat(page);
});

const SEARCH = "/?min_bedrooms=3&property_types=house&sort=price_asc";
const SEARCH_URL = /\/\?min_bedrooms=3&property_types=house&sort=price_asc$/;

// Role queries: Next.js keeps earlier visits to the search page mounted but hidden.
const minBedrooms = (page: import("@playwright/test").Page) => page.getByRole("textbox", { name: "Minimum bedrooms" });

async function expectSearchKept(page: import("@playwright/test").Page) {
  await expect(page).toHaveURL(SEARCH_URL);
  await expect(minBedrooms(page)).toHaveValue("3");
  await expect(page.getByRole("checkbox", { name: /^House/ })).toBeChecked();
  await expect(page.getByRole("combobox", { name: "Sort by" })).toHaveText("Price (low to high)");
}

test("every way back to search keeps the filters", async ({ page }) => {
  await page.goto(SEARCH);
  const main = page.getByRole("main");
  const header = page.getByRole("banner");

  // From a listing, by its "Back to search" link.
  await main.locator("article h3 a").first().click();
  await expect(page).toHaveURL(/\/properties\/\d+$/);
  await main.getByRole("link", { name: "← Back to search" }).click();
  await expectSearchKept(page);

  // From the watchlist, by the header's Search link.
  await header.getByRole("link", { name: "Watchlist" }).click();
  await expect(page).toHaveURL(/\/watchlist$/);
  await header.getByRole("link", { name: "Search", exact: true }).click();
  await expectSearchKept(page);

  // And by the logo.
  await header.getByRole("link", { name: "Watchlist" }).click();
  await header.getByRole("link", { name: /^Property/ }).click();
  await expectSearchKept(page);

  // After a reload of another page (the last search is kept for the tab).
  await header.getByRole("link", { name: "Watchlist" }).click();
  await page.reload();
  await header.getByRole("link", { name: "Search", exact: true }).click();
  await expectSearchKept(page);

  // Clearing the filters starts a new search, which is then the one kept.
  await main.getByRole("button", { name: /Clear filters/ }).first().click();
  await expect(page).toHaveURL(/\/\?sort=price_asc$/);
  await header.getByRole("link", { name: "Watchlist" }).click();
  await header.getByRole("link", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/\/\?sort=price_asc$/);
  await expect(minBedrooms(page)).toHaveValue("");
});

test("signing in from a filtered search comes back to it", async ({ page, request, ip }) => {
  const email = `return-${Date.now()}@example.com`;
  const created = await request.post(`${API}/api/v1/auth/register`, {
    data: { user: { name: "Return Tester", email, password: "password123" } },
    headers: { "X-Forwarded-For": ip },
  });
  expect(created.status()).toBe(201);

  await page.goto(SEARCH);
  // Saving a listing while signed out goes to sign-in first.
  const firstCard = page.getByRole("main").locator("article").first();
  await firstCard.getByRole("button", { name: /to watchlist$/ }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("main").getByRole("button", { name: "Sign in" }).click();
  await expectSearchKept(page);

  // Signing out and in from the header does the same.
  await page.getByRole("banner").getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("main").getByRole("button", { name: "Sign in" }).click();
  await expectSearchKept(page);
});
