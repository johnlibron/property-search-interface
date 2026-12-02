import { beat, expect, randomIp, signUp, test } from "./fixtures";

test("repeated failed logins are rate limited", async ({ page, browser }) => {
  // Create the account from a different IP so it doesn't use up this one's limit.
  const setup = await browser.newContext();
  const { email } = await signUp(await setup.newPage(), randomIp());
  await setup.close();

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);

  // 5 wrong passwords per account in 30 seconds are allowed...
  for (let attempt = 1; attempt <= 5; attempt++) {
    await expect(page.getByLabel("Password")).toHaveValue("");
    await page.getByLabel("Password").fill(`wrong-${attempt}`);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText("Email or password is incorrect");
  }
  await beat(page);

  // ...the 6th is refused, even with the right password.
  // React resets the form after a failed attempt; type once it has.
  await expect(page.getByLabel("Password")).toHaveValue("");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Too many attempts. Please wait 30 seconds and try again.");
  await expect(page).toHaveURL(/\/login/);
  await beat(page, 1500);
});
