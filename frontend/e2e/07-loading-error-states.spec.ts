import { beat, expect, test } from "./fixtures";

test("shows loading, error with retry, and empty states", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("article").first()).toBeVisible();

  // Make the API fail for the next search the browser makes.
  let failing = true;
  await page.route("**/api/v1/properties?**", async (route) => {
    if (failing) {
      await new Promise((r) => setTimeout(r, 400));
      return route.fulfill({ status: 503, json: { error: { code: "unavailable", message: "Search is temporarily unavailable" } } });
    }
    await new Promise((r) => setTimeout(r, process.env.EVIDENCE === "1" ? 1200 : 300));
    return route.continue();
  });

  await page.getByLabel(/^Land/).check();
  // Previous results stay (dimmed) while it retries, then the error shows.
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Search is temporarily unavailable", { timeout: 20_000 });
  await beat(page, 1500);

  failing = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("article").first()).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  await beat(page);

  await page.getByLabel("Address, suburb or postcode").fill("zzzz-no-such-place");
  await expect(page.getByText("No properties match these filters")).toBeVisible();
  await beat(page, 1200);
  await page.getByRole("button", { name: "Clear filters" }).last().click();
  await expect(page.locator("article").first()).toBeVisible();
  await beat(page);
});
