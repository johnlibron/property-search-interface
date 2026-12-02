import { beat, expect, test } from "./fixtures";

test("loads more listings while scrolling and keeps the DOM small", async ({ page }) => {
  const pageRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/properties?") && request.url().includes("cursor=")) pageRequests.push(request.url());
  });

  await page.goto("/?property_types=house");
  await expect(page.locator("article").first()).toBeVisible();
  await beat(page);

  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 2400);
    await page.waitForTimeout(process.env.EVIDENCE === "1" ? 700 : 350);
  }

  // Several further pages were fetched with the cursor...
  await expect.poll(() => pageRequests.length).toBeGreaterThanOrEqual(3);
  // ...yet only the rows near the viewport are rendered.
  expect(await page.locator("article").count()).toBeLessThan(40);
  await beat(page);
});

test("reaches the end of a short result list", async ({ page }) => {
  await page.goto("/?q=Box+Hill&property_types=office");
  await expect(page.locator("article").first()).toBeVisible();
  await page.mouse.wheel(0, 20_000);
  await expect(page.getByText("You've reached the end of the results.")).toBeVisible();
  await beat(page);
});
