import { beat, expect, signUp, test } from "./fixtures";

test("search near a suburb, save it, and reopen it later", async ({ page, ip }) => {
  await signUp(page, ip, "Saver");
  await page.goto("/");

  // Typing narrows the suburb list (name and state); pick Box Hill and Richmond, then type a 5 km radius.
  const suburbs = page.getByRole("combobox", { name: "Near suburbs" });
  await suburbs.pressSequentially("box vic", { delay: 100 });
  await page.getByRole("listbox", { name: "Suburbs" }).getByRole("option", { name: /Box Hill/ }).click();
  await suburbs.pressSequentially("richmond", { delay: 100 });
  await page.getByRole("listbox", { name: "Suburbs" }).getByRole("option", { name: /Richmond/ }).click();
  const chosen = page.getByRole("list", { name: "Chosen suburbs" });
  await expect(chosen.getByRole("listitem")).toHaveText(["Box Hill VIC×", "Richmond VIC×"]);
  const radius = page.getByLabel("Search radius");
  await radius.selectText();
  await radius.pressSequentially("5", { delay: 100 });
  await radius.press("Enter");
  await page.getByLabel("Minimum bedrooms").pressSequentially("2", { delay: 100 });
  await page.getByLabel("Minimum bedrooms").press("Enter");
  await expect(page).toHaveURL(/min_bedrooms=2/);
  await expect(page).toHaveURL(/near_suburb_ids=\d+%2C\d+/);
  await expect(page).toHaveURL(/radius_km=5/);

  // Location results show their distance to the nearer suburb, all within the radius.
  await expect(page.locator("article").first()).toContainText("km away");
  const distances = (await page.locator("article").getByText(/km away/).allTextContents()).map((t) => parseFloat(t));
  expect(distances.every((d) => d <= 5)).toBe(true);
  await beat(page);

  await page.getByRole("button", { name: "Save this search" }).click();
  await page.getByLabel("Name this search").pressSequentially("2+ beds near Box Hill or Richmond", { delay: 40 });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Search saved")).toBeVisible();
  await expect(page.getByRole("link", { name: "2+ beds near Box Hill or Richmond" })).toBeVisible();
  await beat(page);

  await page.getByRole("button", { name: /Clear filters/ }).first().click();
  await expect(page).toHaveURL("/");
  await beat(page);

  await page.getByRole("link", { name: "2+ beds near Box Hill or Richmond" }).click();
  await expect(page).toHaveURL(/near_suburb_ids=\d+%2C\d+/);
  await expect(chosen.getByRole("listitem")).toHaveText(["Box Hill VIC×", "Richmond VIC×"]);
  await expect(page.getByLabel("Search radius")).toHaveValue("5");
  await expect(page.getByLabel("Minimum bedrooms")).toHaveValue("2");
  await beat(page);

  await page.getByRole("button", { name: "Delete saved search 2+ beds near Box Hill or Richmond" }).click();
  await expect(page.getByRole("link", { name: "2+ beds near Box Hill or Richmond" })).toHaveCount(0);
  await beat(page);
});
