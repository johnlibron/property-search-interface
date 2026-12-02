# Issue log

Problems hit while building this project, what caused them, and how each was fixed.
Newest entries go at the bottom. Each entry names the module (PR) it belongs to.

---

## 1. TypeScript 7 breaks the linter

- **Module:** frontend (stack selection)
- **Symptom:** TypeScript 7.0.2 is the newest release, but installing it next to `typescript-eslint` 8.74 fails the peer-dependency check.
- **Cause:** `typescript-eslint` only supports `typescript >=4.8.4 <6.1.0`. TypeScript 7 is the new native (Go) compiler and lint tooling hasn't caught up.
- **Fix:** Pinned **TypeScript 6.0.3**, the newest version the linter supports. Jest compiles through SWC, so it doesn't depend on the TypeScript version.

## 2. ESLint 10 gives peer warnings with Next.js lint rules

- **Module:** frontend (stack selection)
- **Symptom:** `npm install eslint@10 eslint-config-next@16` prints `ERESOLVE overriding peer dependency` three times.
- **Cause:** Plugins bundled by `eslint-config-next` (React, JSX a11y, import) still declare `eslint <=9` as a peer.
- **Fix:** Pinned **ESLint 9.39**. With it the install is clean and `eslint` passes. Revisit when the Next.js plugins declare ESLint 10 support.

## 3. ActionCable refuses redis gem 6

- **Module:** backend (stack selection)
- **Symptom:** The newest `redis` gem is 6.1.1, but ActionCable's Redis adapter would fail to load with it.
- **Cause:** `actioncable-8.1/lib/action_cable/subscription_adapter/redis.rb` declares `gem "redis", ">= 4", "< 6"`.
- **Fix:** Pinned `gem "redis", "~> 5.4"` (resolves to 5.4.1). Sidekiq 8 uses `redis-client` directly, so it isn't affected.

## 4. jest-dom 6.10 is a broken release

- **Module:** frontend (stack selection)
- **Symptom:** npm warns that `@testing-library/jest-dom@6.10.0` is deprecated.
- **Cause:** The maintainers published breaking changes (Node >=22, a required `@testing-library/dom` peer) as a minor release.
- **Fix:** Used **jest-dom 7.0.1**. Its `vitest` peer is optional, so it works with Jest 30.

## 5. No PostGIS image for Apple Silicon

- **Module:** repo scaffold
- **Symptom:** `docker pull postgis/postgis:18-3.7` fails with `no matching manifest for linux/arm64/v8`.
- **Cause:** The official PostGIS images are published for `linux/amd64` only.
- **Fix:** Dropped PostGIS. Location search uses Postgres's built-in `cube` + `earthdistance` extensions, which ship with the official multi-arch `postgres:18-alpine` image and with Postgres.app. Radius queries still use a GiST index (`ll_to_earth(latitude, longitude)`), and there's one less dependency for other developers.

## 6. ruby-build doesn't know Ruby 4.0.10

- **Module:** repo scaffold
- **Symptom:** `rbenv install --list` only offers up to 4.0.1.
- **Cause:** The locally installed `ruby-build` definitions were from January 2026.
- **Fix:** `brew upgrade ruby-build`, then `rbenv install 4.0.10`. The README's native setup section says to do this.

## 7. Module branches can't nest under the integration branch

- **Module:** repo scaffold (git workflow)
- **Symptom:** The plan was `feat/property-search` as the integration branch with module branches like `feat/property-search/scaffold`, but git refuses to create both.
- **Cause:** Git stores branches as files under `refs/heads/`, so `feat/property-search` can't be a file and a folder at the same time.
- **Fix:** Module branches use a numbered suffix instead: `feat/property-search-01-scaffold`, `feat/property-search-02-api-skeleton`, and so on. Each module PR targets the previous module's branch (stacked PRs), and the first targets `feat/property-search`.

## 8. Specs crash on a missing `REDIS_URL`

- **Module:** API skeleton
- **Symptom:** The first request spec failed with `KeyError: key not found: "REDIS_URL"` from `config/cable.yml`.
- **Cause:** Rails evaluates the ERB for every environment in `cable.yml`, not only the current one, so the production block's `ENV.fetch("REDIS_URL")` raised in test.
- **Fix:** All Redis URLs now come from one setting, `config.x.redis_url` in `config/application.rb`. It reads `REDIS_URL` and falls back to the Docker Compose Redis, so no environment's ERB raises. Cache, ActionCable and Sidekiq use logical databases 0, 1 and 2 on that server.

## 9. `csv` isn't loadable on Ruby 4

- **Module:** schema and seed
- **Symptom:** `bin/rails db:seed` aborted with `LoadError: cannot load such file -- csv`.
- **Cause:** Since Ruby 3.4, `csv` is a bundled gem rather than a default gem, so under Bundler it has to be listed in the Gemfile.
- **Fix:** Added `gem "csv", "~> 3.3"` to the Gemfile.

## 10. The seed file is sales history, not listings

- **Module:** schema and seed
- **Symptom:** `property_sales_seed.json` describes past sales. It has no coordinates, no listing status, sale dates going back to 2021, `null` bedrooms on 1,267 land and commercial records, and 5 repeated addresses.
- **Cause:** The file was generated as comparable-sales test data, so it carries none of the listing fields this app needs.
- **Fix:** `Importers::PropertySalesImporter` turns each sale into a listing:
  - Coordinates are the suburb's centre (`db/seeds/suburbs.csv`) plus a small offset seeded by the record id.
  - Status and listing date are derived from the record id: about 70% active, 12% under offer and 18% sold, all listed in the last 120 days.
  - `null` bedrooms stay `null`, so a bedroom filter never matches land or commercial listings.
  - Rows are keyed on `source_id`, not address, so the repeated addresses import as separate listings.
  - Each row is validated on its own and the database count is checked against the file at the end. That way one bad row is skipped and reported instead of hiding the rest.

## 11. N+1 detection reported false alarms and missed a real one

- **Module:** rate limiting
- **Symptom:** The rate-limit specs failed with `Prosopite::NPlusOneQueriesError` on login, and a spec that deliberately removed `includes(:suburb)` from search still passed.
- **Cause:**
  - **False alarms:** Prosopite scanned the whole spec example. An example that logs in six times runs the same user lookup six times, which looks like an N+1 even though each request is fine.
  - **Missed N+1:** Prosopite ignores repeated queries that are byte-for-byte identical. The search spec's listings all shared one suburb, so the missing eager load produced identical queries.
- **Fix:**
  - Scanning now wraps each controller action (`spec/support/prosopite.rb`), so it judges one request at a time.
  - The search spec gives each listing its own suburb.
  - Removing the eager load now fails the spec, which was checked by doing exactly that.

## 12. Next.js keeps re-creating a generated file

- **Module:** web scaffold
- **Symptom:** `create-next-app` 16.4 created `frontend/AGENTS.md`, and `next dev` re-creates it whenever it's deleted, leaving an unexpected change in the working tree.
- **Cause:** Next.js 16 generates and maintains this file by default.
- **Fix:** Set `agentRules: false` in `next.config.ts`, which the Next.js docs list as the switch for this, and deleted the file. It's no longer generated for anyone working on the project.

## 13. MSW 3 won't load under Jest

- **Module:** web scaffold
- **Symptom:** Every test file failed with `Must use import to load ES Module: node_modules/msw/lib/node/index.js`, then the same error for its dependencies.
- **Cause:** MSW 3 and 17 packages it depends on ship ES modules only. Jest runs CommonJS, and `next/jest` skips compiling everything in `node_modules`.
- **Fix:** `jest.config.mjs` lists those packages (found by walking MSW's dependency tree for `"type": "module"`) and replaces `next/jest`'s ignore pattern so SWC compiles them. The test environment puts back Node's `fetch`, `Request` and streams, which plain jsdom hides and MSW needs (see #14 for why it's a custom environment). MSW 3 also renamed `onUnhandledRequest` to `onUnhandledFrame`; the test server uses the new name, so a request with no handler fails the test.

## 14. React 19 form actions crash under the MSW-friendly test environment

- **Module:** web auth
- **Symptom:** Every login/register form test failed with `TypeError: FormData constructor: Argument 1 could not be converted to: undefined`.
- **Cause:** `jest-fixed-jsdom` replaces jsdom's globals with Node's so MSW works, and that includes `FormData`. React 19 form actions call `new FormData(formElement)`, which only the browser (jsdom) version supports. Restoring it afterwards didn't work, because in jsdom `global` *is* `window`, so the original had already been overwritten.
- **Fix:** `frontend/src/test/environment.cjs` extends the plain jsdom environment and copies the same Node globals as `jest-fixed-jsdom`, except `FormData`. The app never sends `FormData` over `fetch`, so nothing needs Node's version. `jest-fixed-jsdom` was removed.

## 15. The header blocked prerendering on dynamic routes

- **Module:** web search
- **Symptom:** The Next.js dev overlay showed `Route "/properties/[id]": Next.js encountered URL data usePathname() in a Client Component outside of <Suspense>`.
- **Cause:** With Cache Components on, Next.js prerenders a static shell for each route. `UserMenu`, rendered in the root layout, reads the current path to build its "sign in and come back" link, and on a dynamic route that's only known at request time.
- **Fix:** The layout wraps `UserMenu` in `<Suspense>` with a small skeleton fallback. The shell stays static and the menu streams in, as the build output shows (`◐ /properties/[id]`, partial prerender).

## 16. Live updates sometimes appeared late in the browser pane

- **Module:** web real-time (diagnosed during the Docker stack)
- **Symptom:** The server broadcast a change and the page stayed the same. The next change, or any script run on the page, then made the earlier change appear. It happened in development and again on the production Docker stack.
- **Investigation:**
  - The real payload parsed fine against the client schema, and temporary logging showed every message reaching the `received` handler.
  - Redis showed the API subscribed to `properties:changes` and the user's watchlist stream, with matching config in the API and worker.
  - Reading the card after each change showed it was one change behind, never missing one.
  - The tool reported "The Browser pane is currently hidden" during the failures.
- **Cause:** The test browser was a hidden (background) tab. Chrome throttles timers in background tabs, and TanStack Query delivers cache updates to components through `setTimeout`. The cache was updated straight away; only the re-render waited until the tab woke up.
- **Status:** Not an app bug. In a visible tab updates render straight away, and a background tab catches up as soon as it's shown. The Playwright end-to-end test for live updates runs in an unthrottled headless browser and checks the card and toast after each change.

## 17. API image build couldn't parse the Gemfile

- **Module:** Docker stack
- **Symptom:** `make up` failed at `bundle install` with `There was an error parsing Gemfile: Could not find version file .ruby-version`.
- **Cause:** The Gemfile declares `ruby file: ".ruby-version"`, but the generated Dockerfile copies only `Gemfile` and `Gemfile.lock` before installing gems, which keeps that layer cacheable.
- **Fix:** The Dockerfile copies `.ruby-version` alongside them. Gem installs are still cached unless one of those three files changes.

## 18. Refresh cookie missing in the Docker (production) stack

- **Module:** Docker stack
- **Symptom:** In the Docker stack, login returned 200 with an access token but no `Set-Cookie` header, so the session was lost on reload.
- **Cause:** The cookie was marked `secure: Rails.env.production?`, and the local stack runs production over plain HTTP. Rails quietly skips writing a `Secure` cookie on a non-HTTPS request, except in development.
- **Fix:** `secure: request.ssl?`. Behind a TLS load balancer `config.assume_ssl` makes that true, so real deployments still get a `Secure` cookie; plain-HTTP local runs get a normal one. Two request specs cover both cases.
