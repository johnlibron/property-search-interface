import { beat, choose, expect, signUp, test } from "./fixtures";

test("search near a suburb, save it, and reopen it later", async ({ page, ip }) => {
  await signUp(page, ip, "Saver");
  await page.goto("/");

  // Typing narrows the suburb list; pick Box Hill, then type a 5 km radius.
  await page.getByRole("combobox", { name: "Near suburb" }).pressSequentially("box", { delay: 100 });
  await page.getByRole("listbox", { name: "Suburbs" }).getByRole("option", { name: /Box Hill/ }).click();
  const radius = page.getByLabel("Search radius");
  await radius.selectText();
  await radius.pressSequentially("5", { delay: 100 });
  await radius.press("Enter");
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
  await expect(page.getByRole("combobox", { name: "Near suburb" })).toHaveValue("Box Hill VIC");
  await expect(page.getByLabel("Search radius")).toHaveValue("5");
  await expect(page.getByRole("combobox", { name: "Bedrooms" })).toHaveText("2+");
  await beat(page);

  await page.getByRole("button", { name: "Delete saved search 2+ beds near Box Hill" }).click();
  await expect(page.getByRole("link", { name: "2+ beds near Box Hill" })).toHaveCount(0);
  await beat(page);
});
