import { beat, expect, marketTick, propertyIdFrom, signUp, test } from "./fixtures";

test("a watched property's price drop and sale show up live", async ({ page, ip }) => {
  await signUp(page, ip, "Live Watcher");
  await page.goto("/?property_types=house");
  await expect(page.getByRole("banner").getByText("Live", { exact: true })).toBeVisible();

  const card = page.locator("article").first();
  const address = await card.locator("h3").innerText();
  const id = propertyIdFrom(await card.locator("h3 a").getAttribute("href"));
  await card.getByRole("button", { name: `Save ${address} to watchlist` }).click();
  await expect(card.getByRole("button", { name: `Remove ${address} from watchlist` })).toBeVisible();
  await beat(page);

  // Someone changes the listing on the server (Sidekiq broadcasts it).
  const dropped = await marketTick(page, id, "price_drop");
  const formatted = `$${dropped.price.toLocaleString("en-AU")}`;

  await expect(card.getByTestId("price")).toHaveText(formatted);
  await expect(card.getByRole("status")).toContainText("↓");
  await expect(page.getByText("Watched property updated")).toBeVisible();
  await expect(page.getByText(`${address} price dropped to ${formatted}`)).toBeVisible();
  await beat(page, 1800);

  await marketTick(page, id, "sold");
  await expect(card.getByText("Sold", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(`${address} is now sold.`)).toBeVisible();
  await beat(page, 1800);

  // The watchlist page shows the same, current state.
  await page.getByRole("banner").getByRole("link", { name: "Watchlist" }).click();
  const watched = page.getByRole("article").filter({ has: page.getByRole("link", { name: address, exact: true }) });
  await expect(watched).toBeVisible();
  await expect(watched.getByTestId("price")).toHaveText(formatted);
  await beat(page);
});

test("anonymous visitors see public changes on search results", async ({ page }) => {
  await page.goto("/?property_types=townhouse");
  await expect(page.getByRole("banner").getByText("Live", { exact: true })).toBeVisible();

  const card = page.locator("article").first();
  const id = propertyIdFrom(await card.locator("h3 a").getAttribute("href"));
  const risen = await marketTick(page, id, "price_rise");

  await expect(card.getByTestId("price")).toHaveText(`$${risen.price.toLocaleString("en-AU")}`);
  await expect(card.getByRole("status")).toContainText("↑");
  await beat(page, 1500);

  // An open detail page updates too: price, pill and history.
  await card.locator("h3 a").click();
  await expect(page).toHaveURL(`/properties/${id}`);
  const dropped = await marketTick(page, id, "price_drop");
  const formatted = `$${dropped.price.toLocaleString("en-AU")}`;
  // The search page stays mounted but hidden, so find the visible detail by its h1.
  const main = page.getByRole("article").filter({ has: page.getByRole("heading", { level: 1 }) });
  await expect(main.getByTestId("price")).toHaveText(formatted);
  await expect(main.getByRole("status")).toContainText("↓");
  // Newest first. Earlier runs may have left older changes to the same price.
  await expect(main.getByRole("listitem").first()).toContainText(`Price ${formatted}`);
  await beat(page, 1500);
});
