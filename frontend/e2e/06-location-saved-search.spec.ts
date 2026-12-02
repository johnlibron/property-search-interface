import { beat, choose, expect, signUp, test } from "./fixtures";

test("search near a suburb, save it, and reopen it later", async ({ page, ip }) => {
  await signUp(page, ip, "Saver");
  await page.goto("/");

  await choose(page, "Near suburb", "Box Hill");
  await choose(page, "Search radius", "5 km");
  await choose(page, "Bedrooms", "2+");
  await expect(page).toHaveURL(/near_suburb_id=\d+/);
  await expect(page).toHaveURL(/radius_km=5/);

  // Location results show their distance, all within the radius.
  await expect(page.locator("article").first()).toContainText("km away");
  const distances = (await page.locator("article").getByText(/km away/).allTextContents()).map((t) => parseFloat(t));
  expect(distances.every((d) => d <= 5)).toBe(true);
  await beat(page);

  await page.getByRole("button", { name: "Save this search" }).click();
  await page.getByLabel("Name this search").pressSequentially("2+ beds near Box Hill", { delay: 40 });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Search saved")).toBeVisible();
  await expect(page.getByRole("link", { name: "2+ beds near Box Hill" })).toBeVisible();
  await beat(page);

  await page.getByRole("button", { name: /Clear filters/ }).first().click();
  await expect(page).toHaveURL("/");
  await beat(page);

  await page.getByRole("link", { name: "2+ beds near Box Hill" }).click();
  await expect(page).toHaveURL(/near_suburb_id=\d+/);
  await expect(page.getByRole("combobox", { name: "Near suburb" })).toHaveText("Box Hill");
  await expect(page.getByRole("combobox", { name: "Bedrooms" })).toHaveText("2+");
  await beat(page);

  await page.getByRole("button", { name: "Delete saved search 2+ beds near Box Hill" }).click();
  await expect(page.getByRole("link", { name: "2+ beds near Box Hill" })).toHaveCount(0);
  await beat(page);
});
