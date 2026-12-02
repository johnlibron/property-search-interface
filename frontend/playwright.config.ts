import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against the real stack: Rails API + Sidekiq + Next.js
 * (production build), with Postgres and Redis from `make deps`.
 *
 *   npm run e2e            fast, headless, no video
 *   npm run e2e:evidence   slowed down and recorded; videos go to docs/evidence
 *
 * The API runs in development mode with real rate limits, because the tests
 * use its development-only POST /dev/market/tick to trigger live updates.
 */
const evidence = process.env.EVIDENCE === "1";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  // Specs share one database and the live-update test changes listings, so run in order.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: evidence ? 120_000 : 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report" }],
    // Lets e2e/collect-evidence.mjs name each video after its test.
    ["json", { outputFile: "playwright-report/results.json" }],
  ],

  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    viewport: { width: 1280, height: 800 },
    video: evidence ? { mode: "on", size: { width: 1280, height: 800 } } : "off",
    launchOptions: { slowMo: evidence ? 250 : 0 },
  },

  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } }],

  webServer: [
    {
      name: "api",
      command: "bin/rails server -p 4000",
      cwd: "../backend",
      url: "http://localhost:4000/up",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      name: "worker",
      command: "bundle exec sidekiq -C config/sidekiq.yml",
      cwd: "../backend",
      // Sidekiq 8 logs this once its job-fetching pool connects to Redis.
      wait: { stdout: /pool_name: "default"/ },
      reuseExistingServer: !process.env.CI,
      stdout: "pipe",
      timeout: 120_000,
    },
    {
      name: "web",
      // `output: "standalone"` (for Docker) means `next start` isn't supported;
      // `npm start` copies the static assets next to the standalone server and runs it.
      command: "npm run build && npm start",
      env: { PORT: "3000" },
      url: "http://localhost:3000",
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
    },
  ],
});
