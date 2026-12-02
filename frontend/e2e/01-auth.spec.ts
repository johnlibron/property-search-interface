import { beat, expect, signUp, test, uniqueEmail } from "./fixtures";

test("register, sign out, and sign back in", async ({ page }) => {
  const email = uniqueEmail("auth");

  await page.goto("/register");
  await page.getByLabel("Name").fill("Alex Buyer");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();

  // The API's validation message appears under the field.
  await expect(page.getByText("Password is too short (minimum is 8 characters)")).toBeVisible();
  await beat(page);

  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("banner").getByText("Alex Buyer")).toBeVisible();
  await beat(page);

  // The session survives a reload (refresh-token cookie).
  await page.reload();
  await expect(page.getByRole("banner").getByText("Alex Buyer")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();
  await beat(page);

  await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Email or password is incorrect");
  await beat(page);

  // React resets the form after a failed attempt; type once it has.
  await expect(page.getByLabel("Password")).toHaveValue("");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("banner").getByText("Alex Buyer")).toBeVisible();
  await beat(page);
});

test("signing out in one tab signs out the others, and signing in comes back", async ({ page, ip }) => {
  const { email, name } = await signUp(page, ip, "Two Tabs");
  await page.goto("/watchlist");
  await expect(page.getByRole("banner").getByText(name)).toBeVisible();
  await beat(page);

  const otherTab = await page.context().newPage();
  await otherTab.setExtraHTTPHeaders({ "X-Forwarded-For": ip });
  await otherTab.goto("/");
  await expect(otherTab.getByRole("banner").getByText(name)).toBeVisible();

  // The video records the first tab; the sign-out and sign-in happen in the second.
  await otherTab.getByRole("button", { name: "Sign out" }).click();
  await expect(otherTab.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();
  // The first tab hears about it straight away, without a reload.
  await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();
  await beat(page, 1500);

  await otherTab.goto("/login");
  await otherTab.getByLabel("Email").fill(email);
  await otherTab.getByLabel("Password").fill("password123");
  await otherTab.getByRole("button", { name: "Sign in" }).click();
  await expect(otherTab.getByRole("banner").getByText(name)).toBeVisible();
  await expect(page.getByRole("banner").getByText(name)).toBeVisible();
  await beat(page, 1500);
  await otherTab.close();
});
