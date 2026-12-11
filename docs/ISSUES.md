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

## 19. Playwright waited forever for Sidekiq

- **Module:** E2E tests
- **Symptom:** `npx playwright test` failed with `Timed out waiting 120000ms from config.webServer` after the worker had clearly started.
- **Cause:** The worker entry waited for `Starting processing` on stdout. Sidekiq 8 no longer logs that line; its last startup line is its job-fetching Redis pool connecting (`pool_name: "default"`).
- **Fix:** The worker's `wait.stdout` matches `pool_name: "default"`.

## 20. Server-rendered search results were thrown away and re-rendered

- **Module:** E2E tests (bug in web auth / real-time)
- **Symptom:** Playwright found every search control twice. The duplicates had different React ids: the server-rendered one (`_R_b5fjb_`) sat in a hidden streaming container, and a second, client-rendered one (`_r_0_`) replaced it about half a second later. Users only ever saw the loading skeleton, never the server HTML.
- **Investigation:**
  - The HTML stream was normal (`$RC` swap script present, no client-render bailouts), and there were no hydration warnings, even in development.
  - Bisecting on the dev server: disabling the session restore kept the server ids; disabling real-time didn't. Removing every session-dependent component from the results still didn't help, but skipping the session state update did.
- **Cause:**
  - The session check (`POST /auth/refresh`) finishes while the results are still streaming. Changing `AuthProvider`'s context value makes React propagate the change into every Suspense boundary.
  - React can't look inside a server-rendered boundary that hasn't hydrated yet, so it gives up on hydrating it and renders it from scratch on the client. Wrapping the update in `startTransition` didn't prevent this.
  - `RealtimeProvider`'s connection state had the same pattern.
- **Fix:**
  - The session lives in a small external store, and the context value never changes. `useAuth()` reads it with `useSyncExternalStore`, so only mounted subscribers update. Components that are still hydrating use the server snapshot ("loading") and catch up afterwards.
  - The socket's connection state uses the same approach.
  - Clearing user data now skips queries that hold nothing, so the first anonymous load doesn't notify every watch button.
  - Checked in the production build: the search box keeps its server id both signed out and signed in.

## 21. Quick filter changes overwrote each other, and checkboxes lagged

- **Module:** E2E tests (bug in web search)
- **Symptom:** Picking a suburb and then a radius in quick succession produced `radius_km=10` instead of 5. Playwright's `check()` reported "Clicking the checkbox did not change its state".
- **Cause:** The filter controls showed the filters parsed from the URL, and each change was merged into those props. `router.replace` runs as a transition, so until it finished, a second change was based on stale filters, and a ticked checkbox snapped back to the old URL state.
- **Fix:**
  - `useSearchFilters` returns optimistic filters (React 19 `useOptimistic` inside the navigation transition), so controls and the results query reflect a change straight away.
  - Updates are functions applied to the latest filters written, so successive changes stack.
  - A unit test sets a suburb and a radius in the same tick.

## 22. Test locators matched hidden copies of the page

- **Module:** E2E tests
- **Symptom:** After #20 was fixed, a few assertions still matched two elements: `getByRole("alert")` and `getByText(address)` on the watchlist page.
- **Cause:**
  - Next.js adds a hidden route announcer with `role="alert"`.
  - With Cache Components, Next.js keeps recently visited routes mounted but hidden (`<Activity>`), so the search page's cards were still in the DOM on `/watchlist`.
  - Playwright's text locators match hidden elements.
- **Fix:**
  - Error assertions are scoped to `<main>`.
  - Listing assertions use role queries (`getByRole("link", { name })`), which ignore hidden elements, the same way a screen reader would.
  - The login tests also wait for React's post-submit form reset before typing the next password.

## 23. The default search was doing a full table scan

- **Module:** docs (found by the query-plan benchmark)
- **Symptom:** `bin/rails perf:explain` on 200,000 listings showed `Seq Scan` plus a sort for the default search (18.9 ms), the price sort (16.8 ms) and a deep cursor page (22.7 ms). The spec suite couldn't catch this because 5,000 rows are small enough for Postgres to scan anyway.
- **Cause:** The sort indexes led with status, e.g. `(status, listed_at DESC, id DESC)`. Search always filters `status IN ('active','under_offer')`, and a B-tree can't return rows in `listed_at` order across two status values, so the planner scanned and sorted instead.
- **Fix:** Migration `UsePartialIndexesForSearchSorts` replaces them with partial indexes on the sort columns, `WHERE status IN ('active', 'under_offer')`, which match the default filter exactly, plus plain `(listed_at, id)` and `(price, id)` indexes for searches that include sold listings. On 200,000 listings:

  | Query | Before | After |
  |---|---|---|
  | Default search, first page | 18.9 ms, Seq Scan | 0.03 ms, Index Scan |
  | Price low to high | 16.8 ms, Seq Scan | 0.02 ms, Index Scan |
  | Cursor page after 5,000 rows | 22.7 ms, Seq Scan | 0.02 ms, Index Scan |
  | `OFFSET 5000`, for comparison | 51.8 ms | 1.0 ms (still ~45× the cursor) |

  The benchmark lives in the repo (`bin/rails perf:explain`), so this can be re-checked after any schema change.

## 24. Playwright warned that `next start` doesn't work with standalone output

- **Module:** E2E tests (found while recording the README evidence)
- **Symptom:** Every Playwright run printed `⚠ "next start" does not work with "output: standalone" configuration. Use "node .next/standalone/server.js" instead.` The tests still passed.
- **Cause:** The Docker stack (#16) switched the web app to `output: "standalone"`, but `npm start` and the Playwright web server still used `next start`.
- **Fix:** `npm start` copies `public/` and `.next/static/` next to the standalone server and runs `node .next/standalone/server.js`, the same server the Docker image runs. Playwright sets `PORT=3000` instead of passing `-p 3000`.

## 25. Signing out in one tab left the other tabs signed in

- **Module:** Auth (found in manual testing)
- **Symptom:** With the app open in two tabs, signing out in one left the other showing the user as signed in, and it could still add to and remove from the watchlist.
- **Cause:** Each tab keeps its own access token in memory. Logout revoked the refresh token, but access tokens are stateless JWTs, so the API accepted the other tab's token until it expired 15 minutes later. Nothing told the other tab either.
- **Fix:**
  - **API:** the access token carries `sid`, its refresh token family, and every authenticated request (and the WebSocket handshake) checks that the family still has a usable token. After logout the old token gets `401 session_ended`.
  - **Web app:** a `session_ended` response tries the refresh cookie; that fails too, so the tab signs out. Tabs also announce sign-ins and sign-outs on a `BroadcastChannel`, so the others update without waiting for a request. Refreshes run under a Web Lock, so two tabs never send the same refresh cookie at once, which the API would treat as a stolen token.
  - **Tests:** a request spec, connection and token specs, Jest tests for both broadcasts, and a two-tab Playwright test.

## 26. The sign-in error was still there after leaving the page and coming back

- **Module:** Auth (found in manual testing)
- **Symptom:** After a failed sign-in, going to Search and back to Sign in still showed the old error (for example the rate-limit message) and the old email.
- **Cause:** With `cacheComponents`, Next.js keeps pages you leave mounted but hidden in React `<Activity>`, so the form's `useActionState` state survived the round trip.
- **Fix:** Hiding a page runs its effects' cleanup. `AuthForm` bumps a counter there and uses it as the inner form's `key`, so each visit starts with a fresh form. A Jest test hides and shows the form inside `<Activity>`; it fails without the fix.

## 27. Sign-in rate limit: a one-minute wait, with no word on how long

- **Module:** Auth / rate limiting (user feedback)
- **Symptom:** "You're going a bit fast. Please wait a moment and try again." didn't say how long to wait, and the wait was up to a minute.
- **Cause:** Login limits used one-minute windows, and the message ignored `Retry-After`.
- **Fix:** Login limits now use 30-second windows (10 per IP, 5 per email). The 429 body includes `details.retry_after`, and the web app shows "Too many attempts. Please wait 30 seconds and try again." While wiring this up, the new `details` turned out to be shown as form field errors, which hid the message. The form now maps only `validation_failed` details to fields, and a Jest test covers the rate-limited sign-in.

## 28. Filter panel: dropdown arrows against the border, property type counts touching the next column

- **Module:** Search filters (user feedback)
- **Symptom:** The native dropdown arrows sat against the right border. In the property types, "Townhouse 421" ran into the checkbox next to it.
- **Cause:** Browsers draw the native `<select>` arrow at the edge and ignore padding. The sidebar was 17rem, so each property type column was 109px, and "Townhouse 421" is 121px.
- **Fix:** A shared `Select` component hides the native arrow (`appearance-none`) and draws a chevron inside the padding. The sidebar is 19rem, and the property type columns are sized to their content (`max-content`, spread apart) with at least 16px between them. The suburb list is also grouped by state (`<optgroup>`, NSW first) instead of repeating the state after every name.

## 29. Filter dropdowns opened on top of the field

- **Module:** Search filters (user feedback, with a screen recording)
- **Symptom:** On macOS, opening a filter dropdown (Location, for example) covered the field itself, so you couldn't see what you were changing.
- **Cause:** That's how a native `<select>` works on macOS: the menu opens over the field, lined up with the selected option. CSS can't move it.
- **Fix:** `components/ui/Select.tsx` is now a custom dropdown following the WAI-ARIA "select-only combobox" pattern:
  - **Placement:** the list opens below the field, or above it when there's more room there (Sort by, at the bottom of the panel). It is `position: fixed`, so the scrolling sidebar can't clip it, and it follows the field on scroll.
  - **Keyboard:** focus stays on the field. Arrow keys, Home and End move through the options, skipping disabled ones. Enter or Space picks one, Escape and Tab close the list, and typing jumps to a matching option.
  - **Screen readers:** `aria-activedescendant` tracks the highlighted option. State groups are labelled `role="group"` lists.
  - **Tests:** Jest tests cover the dropdown itself and the filters. The Playwright tests pick options the way a person does, through a `choose()` helper.

## 30. `make evidence` deleted the walkthrough video, and the rate-limit test could fail on a re-run

- **Module:** E2E tests and evidence (found while re-recording the evidence)
- **Symptom:**
  - After `make evidence`, `docs/evidence/walkthrough.mp4` was gone.
  - Running the suite several times within 10 minutes made the rate-limit test fail before it started: its setup registration got `429`.
  - Separately, the saved Jest report listed no test names.
- **Cause:**
  - `collect-evidence.mjs` cleared every `.mp4` in `docs/evidence/` before writing the new videos, and the hand-recorded walkthrough lives there too.
  - The rate-limit test registered its account from the IP `${ip}9`, which is often invalid (`10.11.174.1479`). Rails ignores an X-Forwarded-For it can't parse, so every run's registration counted against `127.0.0.1`, which allows 5 registrations per 10 minutes.
  - Jest switches to a shorter reporter when it detects an agent environment.
- **Fix:**
  - The collector only clears the numbered per-test videos.
  - The setup registration uses a fresh valid random IP, and the helper's comment explains why.
  - The report is generated with `--reporters=default`.


## 31. Price and radius only offered fixed steps, and the suburb list was long to scan

- **Module:** Search filters (user feedback; the change is in #15 and reaches this PR through the stack)
- **Symptom:** Price could only be one of nine steps ($300K, $500K, …), the radius one of five (2–50 km), and finding a suburb meant scrolling a list of every suburb.
- **Cause:** All three were dropdowns, so any value between the steps couldn't be searched, although the API accepts any price and any radius from 1 to 100 km.
- **Fix:**
  - **Price** is two typed fields, Min and Max. They accept "750000", "750,000", "750k" or "1.5m", search 500ms after typing stops (or on Enter or leaving the field), tidy the number on blur, and show an error instead of searching when a price is invalid or the minimum is above the maximum.
  - **Radius** is a typed number of kilometres (1–100). An empty or out-of-range value puts the current radius back.
  - **Near suburb** is a search box (WAI-ARIA combobox with a list that filters as you type). A suburb name or postcode narrows the list, still grouped by state, and a clear button returns to "Anywhere". Its list is `position: fixed` like `Select`, so the sidebar can't clip it.
  - A draggable radius slider was tried first and dropped: a typed value is quicker when you know the distance, and a slider would also need a debounce for every kilometre it passes.
  - **Tests:** Jest covers shorthand prices, the delay, invalid and reversed ranges, the radius limits, filtering by name and postcode, and picking with the keyboard. The Playwright specs type into the fields.


## 32. "Residential Lot" didn't seem to be one of the property types

- **Module:** Search results (manual testing)
- **Symptom:** Cards said "Residential Lot", but the property type filter has no such option.
- **Cause:** Cards and the details page showed the listing's own category from the seed data (`asset_sub_type`) instead of the type the filter uses. Every "Residential Lot" is a **Land** listing, but nothing on the card said so.
- **Fix:** `propertyTypeLabel` shows the filter's type, plus the category when it adds something: "Land · Residential Lot", "Retail · Shop", but "Detached House" or "Apartment" alone.

## 33. Property type counts ignored the other filters

- **Module:** Search filters (manual testing)
- **Symptom:** With a search that matched 2 land listings, the panel still said House 1776, Land 337 and so on.
- **Cause:** The counts came from `/properties/facets`, which counts every visible listing and takes no filters.
- **Fix:** A new `GET /properties/type_counts` takes the search params and counts with every filter except the type filter itself, so each number is what ticking that type would add (the usual faceted-search rule). It's cached in Redis and has an ETag, like the facets. The web app leaves the ticked types and the sort out of the request, so ticking a type or changing the sort doesn't refetch, and it keeps the last counts on screen while new ones load. With no type ticked, the counts add up to the result total.

## 34. The Docker app served counts from the dev database

- **Module:** API caching (found while testing #33)
- **Symptom:** After a Playwright run, the Docker app's type counts added up to 4150 while its own result total was 4156.
- **Cause:** The dev server Playwright starts and the Docker stack share one Redis but use different databases. The cache namespace was the same for both, and so was the search version key, so each could serve results cached from the other's database. The facets had the same problem.
- **Fix:** The cache namespace includes the Rails environment, as ActionCable's `channel_prefix` already did. Sidekiq still shares Redis db 2 between environments; that only matters if a dev worker runs while the Docker stack is up.

## 35. Back left the search instead of undoing the last filter change

- **Module:** Search filters (found while testing)
- **Symptom:** After a few filter changes, Back went to the previous page, not the previous search, although the docs say filters in the URL work with back/forward.
- **Cause:** `useSearchFilters` wrote changes with `router.replace`.
- **Fix:** It uses `router.push`, so each change is a history entry. Typed fields only report a change once typing settles, so that's one entry per search, not per keystroke, and a change that leaves the URL as it was adds none. The Playwright filter test checks Back.

## 36. Hand-edited URLs could break the search, and Clear left stray text

- **Module:** Search filters (found while testing)
- **Symptom:**
  - `?min_price=900000&max_price=500000` or `?radius_km=500` showed the error state, because the API rejects them with 422.
  - Text typed into a number field that never became a search ("abc") stayed after **Clear filters**.
- **Cause:** `parseFilters` only checked that numbers were whole and non-negative. The number fields only reset when the URL value changed, and clearing didn't change it.
- **Fix:** `parseFilters` drops a maximum price below the minimum, a radius outside 1–100 km and bedrooms outside 1–20, so the page shows results for the rest. Clear filters remounts the typed fields. Each field gets its own key (`suburb-1`, `radius-1`): with one shared key, React left a stale second suburb box under the new one after Clear.

## 37. Bedrooms was a dropdown, and suburbs couldn't be searched by state name

- **Module:** Search filters (user feedback)
- **Symptom:** Bedrooms offered only 1+ to 5+. In the suburb search, "NSW" worked but "ns", "New South Wales" or "Box Hill VIC" (the text the field shows after picking) found nothing.
- **Cause:** Bedrooms used the `Select` dropdown. The suburb filter matched the whole text against the name, the postcode, or exactly the state code.
- **Fix:**
  - **Bedrooms** is a typed field like the radius: empty means any, 1–20 searches for that many or more, and anything else shows an error and puts the current value back when you leave the field. It became Min and Max fields in [#38](#38-bedrooms-only-had-a-minimum-and-a-search-could-only-be-near-one-suburb).
  - **Suburb search** splits the text into words, and every word must match the name, the start of the postcode, the start of the state code or part of the state's full name. "box hill vic", "nsw 2067" and "western" all work.

## 38. Bedrooms only had a minimum, and a search could only be near one suburb

- **Module:** Search filters (user feedback)
- **Symptom:** Typing 1 in Bedrooms showed "or more" and found 2–4 bedroom listings, when an exact count was wanted. The location search took a single suburb.
- **Cause:** The field only set `min_bedrooms`, though the API already took `max_bedrooms`. `near_suburb_id` was a single value all the way through.
- **Fix:**
  - **Bedrooms** has Min and Max fields, sharing one range component with Price. The same number in both finds exactly that many; a reversed range shows an error and isn't searched.
  - **Location** picks up to 10 suburbs. Each one shows as a removable chip under the field. The list stays open with a tick beside each chosen suburb, and Backspace in the empty field removes the last one. The API takes `near_suburb_ids` (a comma list or an array) and ORs the circles; `near_suburb_id` still works, so older saved searches and links open as before.

## 39. `make market` did nothing for the Docker stack

- **Module:** Docs (found while testing live updates)
- **Symptom:** With the app running from `make up`, `make market` printed its changes but no card changed at <http://localhost:3000>.
- **Cause:** `make market` runs the task locally against the development database. The Docker stack runs in production mode against its own database on the same Postgres, so it never saw those changes. The README's "Simulating the market" section listed `make up` as a way to run it.
- **Fix:** The README now gives the Docker form, `docker compose exec worker bin/rails market:simulate` (or `market:tick`), and says why the local commands don't reach the Docker app.

## 40. A listing's detail page didn't update live

- **Module:** Web: live updates (found while testing)
- **Symptom:** With a listing's page open, a price drop showed on its search card but not on the page itself until a reload.
- **Cause:** The page fetched the listing on the server and passed it to `PropertyDetailView` as a prop. Live updates invalidate the `["properties", "detail", id]` query, but nothing on the page read that query, so there was nothing to refetch.
- **Fix:** The server fetches the listing into the query cache and hands it over with `HydrationBoundary`, like the search page. `PropertyDetailView` reads it with `useSuspenseQuery`, so a live change refetches the price, status and history, and the page shows the same "↓ $22,000" pill as the cards. A Jest test and the signed-out Playwright test cover it.

## 41. Hydration error on a listing's page outside Australia

- **Module:** Web: property detail (found while testing)
- **Symptom:** The console showed React error #418 (text didn't match) on `/properties/:id`, and a history entry could read "2 Dec 2026" in the HTML but "3 Dec 2026" once the page hydrated.
- **Cause:** Dates were formatted with `Intl.DateTimeFormat` in the machine's time zone: UTC on the server, the visitor's zone (here Asia/Manila) in the browser. Near midnight UTC they fall on different days.
- **Fix:** `formatDate` in `lib/format.ts` always formats in `Australia/Sydney`, so the server and browser agree and the dates are Australian local dates, which suits Australian listings.

## 42. The live detail-page test failed when run again

- **Module:** E2E: real-time (found while re-recording the evidence)
- **Symptom:** On the third Playwright run in a row, "anonymous visitors see public changes on search results" failed with a strict mode violation: "Price $1,736,000" matched two history entries.
- **Cause:** The e2e database keeps its data between runs, so each run drops the price of the same first townhouse again. Two of those drops landed on the same price, and the test looked for the text anywhere in the history.
- **Fix:** The test checks the newest history entry (the list is newest first) instead of any entry.

## 43. Postcodes in the suburb list looked like listing counts

- **Module:** Web: search filters (found while testing)
- **Symptom:** The suburb list showed each postcode in small grey text at the right ("Chatswood 2067"), the same style as the counts beside the property types just below ("Industrial 9"), so 2067 read as 2,067 listings.
- **Cause:** The postcode had the styling and position of a count.
- **Fix:** Each option is written like an address, "Chatswood NSW 2067", with the state and postcode straight after the name in the same size, as the listing cards write it.

## 44. Going back to the search lost the filters

- **Module:** Web: search, property detail, watchlist, sign-in (found while testing)
- **Symptom:** After filtering the search, every way back to it except the browser's Back button showed an empty search: "← Back to search" on a listing, the header's Search link and logo (e.g. from the watchlist), "Find properties" on an empty watchlist, and signing in (from the header or by saving a listing while signed out).
- **Cause:** These links were all hard-coded to `/`, and the sign-in return path used only the pathname (`/`), never the query. Filters live only in the search page's URL, so other pages had no way to know them.
- **Fix:** `useSearchFilters` remembers the current search's query string (as the app reads it, so invalid params are dropped) in a small per-tab store, `features/search/last-search.ts`, backed by `sessionStorage` and read with `useSyncExternalStore`. `SearchLink` links to that search, or to `/` when there is none; the header, the listing page, the empty watchlist and the 404 page use it. Signing in from the search page returns to the search with its filters, and a sign-in without `?next=` goes to the last search too. "Clear filters" starts a new search, which is then the one remembered. If `sessionStorage` is blocked, the search is kept in memory instead. Jest and Playwright tests cover each path.
- **Test note:** the first version of the Playwright test found two "Minimum bedrooms" fields, because Next.js keeps earlier visits to the search page mounted but hidden. The test uses role queries, which skip hidden routes.
