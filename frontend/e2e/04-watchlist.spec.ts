import { beat, expect, signUp, test } from "./fixtures";

test("save properties from search, then manage the watchlist", async ({ page, ip }) => {
  await signUp(page, ip, "Watchlist Tester");
  await page.goto("/?property_types=house");

  const cards = page.locator("article");
  const firstAddress = await cards.nth(0).locator("h3").innerText();
  const secondAddress = await cards.nth(1).locator("h3").innerText();

  await page.getByRole("button", { name: `Save ${firstAddress} to watchlist` }).click();
  await page.getByRole("button", { name: `Save ${secondAddress} to watchlist` }).click();
  await expect(page.getByRole("button", { name: `Remove ${firstAddress} from watchlist` })).toHaveAttribute("aria-pressed", "true");
  await beat(page);

  await page.getByRole("banner").getByRole("link", { name: "Watchlist" }).click();
  await expect(page.getByRole("heading", { name: "Your watchlist" })).toBeVisible();
  await expect(page.getByText("2 saved properties")).toBeVisible();
  // Role queries skip routes Next.js keeps mounted but hidden.
  await expect(page.getByRole("link", { name: firstAddress, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: secondAddress, exact: true })).toBeVisible();
  await beat(page);

  await page.getByRole("button", { name: `Remove ${secondAddress} from watchlist` }).click();
  await expect(page.getByRole("link", { name: secondAddress, exact: true })).toHaveCount(0);
  await expect(page.getByText("1 saved property")).toBeVisible();

  // Still there after a reload: it was saved on the server.
  await page.reload();
  await expect(page.getByRole("link", { name: firstAddress, exact: true })).toBeVisible();
  await beat(page);
});

test("signed-out visitors are asked to sign in", async ({ page }) => {
  await page.goto("/watchlist");
  await expect(page.getByText("Sign in required")).toBeVisible();
  await page.goto("/");
  await page.locator("article").first().getByRole("button", { name: /to watchlist/ }).click();
  await expect(page).toHaveURL(/\/login\?next=%2F/);
  await beat(page);
});
