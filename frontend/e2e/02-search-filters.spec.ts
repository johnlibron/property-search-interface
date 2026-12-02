import { beat, choose, expect, test } from "./fixtures";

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
