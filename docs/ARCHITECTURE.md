# Architecture

How the property search app is built, why each technology was chosen, and where every challenge requirement is met. For running it, see the [README](../README.md); for problems hit along the way, see the [issue log](ISSUES.md).

## Overview

```text
                    ┌──────────────────────────── Browser ────────────────────────────┐
                    │  Next.js app (React 19)                                          │
                    │  TanStack Query cache ◄── patches ── ActionCable client          │
                    └───────┬──────────────────────────────┬───────────────────▲───────┘
            first page in   │ JSON over HTTPS              │ WebSocket          │ live changes
            the HTML (SSR)  │ (Bearer JWT, refresh cookie) │ (?token=JWT)       │
┌──────────────────┐        ▼                              ▼                    │
│ Next.js server   │──► Rails 8.1 API ──────────────► ActionCable ◄─── Redis pub/sub
│ prefetches page 1│    controllers → PropertySearch       ▲                    ▲
└──────────────────┘          │                          │                    │
                              ▼                          │ broadcast          │
                       PostgreSQL 18 ◄── update ── Property model ── job ──► Sidekiq (Redis queue)
                     (indexes, earthdistance)     records PropertyEvent
```

1. **Search.** The Next.js server fetches the first page of results and the filter options from the API and puts them in the HTML. The browser picks that data up as TanStack Query's starting cache, then handles filtering, infinite scroll and live updates itself.
2. **Watchlist.** The browser calls the API with a 15-minute JWT access token. When it expires, the client silently gets a new one using an httpOnly refresh cookie.
3. **Live updates.** A price or status change on a `Property` writes a `PropertyEvent` in the same transaction. After the transaction commits, a Sidekiq job broadcasts it through ActionCable (Redis pub/sub) to everyone, and privately to the users watching that property.

## Stack and versions

All versions are the newest stable releases as of December 2026, checked together for compatibility before starting (see [issues 1–4](ISSUES.md)). Where the newest release didn't fit, the next one down is used and the reason is logged.

| Layer | Choice | Why |
|---|---|---|
| Language / framework | Ruby 4.0.10, Rails 8.1.4 (API-only) | Required by the challenge. API-only mode drops views, sessions and asset handling the app doesn't need |
| Database | PostgreSQL 18 with `pg_trgm`, `cube`, `earthdistance` | Required. The extensions provide indexed text search and radius search without another service. PostGIS was dropped: it has no Apple Silicon image ([#5](ISSUES.md)) |
| Cache, pub/sub, queue | Redis 8.12 (cache db 0, ActionCable db 1, Sidekiq db 2) | One service for the "Redis" caching bonus, ActionCable's production adapter and the job queue |
| Background jobs | Sidekiq 8.1 via Active Job | Broadcasts happen outside the web request and retry on failure. Moving to SQS on AWS is an adapter swap |
| Serialisation | Alba 4 | Fast, explicit JSON resources; no view templates |
| Auth | `has_secure_password` (bcrypt) + `jwt` 3.3 | JWT was asked for. Refresh tokens are random values stored only as SHA-256 digests |
| Web framework | Next.js 16.4 (App Router, Cache Components), React 19.3 | Next.js fits the target job description. Server prefetching puts the first page in the HTML, and Partial Prerendering serves the static shell instantly |
| Language | TypeScript 6.0 | 7.0 is out, but lint tooling doesn't support it yet ([#1](ISSUES.md)) |
| Data fetching / state | TanStack Query 5 + small external stores | Server data (search pages, watchlist, saved searches) lives in TanStack Query's cache. The session and the socket state live in small stores read with `useSyncExternalStore` |
| Virtualisation | TanStack Virtual 3 | Infinite scroll over thousands of listings with about 20 cards in the DOM |
| Validation | Zod 4 | API responses and WebSocket messages are checked where they enter the app |
| Styling | Tailwind CSS 4 | Utility classes keep components self-contained; no CSS-in-JS runtime |
| Tests | RSpec 8, Jest 30 + React Testing Library 16 + MSW 3, Playwright 1.65 | RSpec and Jest/RTL are required. MSW mocks the API over the network rather than mocking modules. Playwright exercises the whole stack and records the evidence videos |
| Delivery | Docker (production images), Docker Compose, Makefile | `make up` runs everything; `make deps` plus native servers for development |

## Backend design

### REST API

Everything is versioned under `/api/v1` and uses resource-style routes with standard status codes. The [README](../README.md#api) lists every endpoint and parameter.

| Resource | Endpoints | Notes |
|---|---|---|
| Properties | `GET /properties`, `GET /properties/:id`, `GET /properties/facets`, `GET /properties/type_counts` | Public. Filters are query params; `type_counts` takes the same ones |
| Session | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `DELETE /auth/logout`, `GET /me` | |
| Watchlist | `GET /watchlist_items`, `POST /watchlist_items`, `DELETE /watchlist_items/:property_id` | Addressed by property id, so adding and removing are idempotent |
| Saved searches | `GET`, `POST /saved_searches`, `PATCH`, `DELETE /saved_searches/:id` | Scoped to the user, so another user's id returns 404, not 403 |

**Errors** all use one shape, `{ "error": { "code", "message", "details" } }`, produced by the `ErrorHandling` concern:

| Status | When |
|---|---|
| `400` | A required parameter is missing |
| `401` | Unauthenticated, with distinct `token_missing`, `token_expired` and `token_invalid` codes so the client knows when to refresh |
| `404` | Not found |
| `409` | Unique conflict |
| `422` | Validation failed, with per-field details. Invalid search filters list every bad field at once |
| `429` | Rate limited |

### Schema

```text
suburbs (name, state, postcode, lga, lat/lng)        users (email citext unique, password_digest, name)
   │1                                                   │1        │1          │1
   │n                                                   │n        │n          │n
properties ──1:n── property_events               refresh_tokens  watchlist_items  saved_searches
   │1                (kind, from, to, at)        (digest, family) (user, property) (name, filters jsonb)
   └────────────n:m via watchlist_items────────────────────────────┘
```

- **Normalised suburbs.** Suburb, state, postcode, council and the suburb's centre point are stored once, not on 5,000 rows.
- **Constraints in the database, not only in models.** There are check constraints on property type, status, price > 0, coordinates and state. Foreign keys use `ON DELETE CASCADE` where the child can't exist without its parent. Unique indexes cover email, `(user_id, property_id)` and `(user_id, lower(name))`. A bad write fails even if it bypasses Rails (as `upsert_all` does).
- **Type-specific data in `details`.** Fields such as yield or lettable area live in a `jsonb` column, so the main table stays narrow and residential fields stay `NULL` (not 0) for land and commercial listings.
- **History.** `property_events` records every price and status change. The detail page shows it, and the real-time layer broadcasts it.

### Indexes

Each index matches a filter or sort the API actually runs ([`create_properties`](../backend/db/migrate/20261201100200_create_properties.rb) and [`use_partial_indexes_for_search_sorts`](../backend/db/migrate/20261201140000_use_partial_indexes_for_search_sorts.rb) migrations):

| Index | Serves |
|---|---|
| `(listed_at DESC, id DESC) WHERE status IN ('active','under_offer')` | Default "newest" search and its cursor: rows come out already in order, so a page is an index walk of 21 rows |
| `(price, id) WHERE status IN ('active','under_offer')` | Price sorts and their cursors (scanned backwards for high-to-low) |
| `(listed_at DESC, id DESC)`, `(price, id)` | The same sorts when sold listings are included |
| `(property_type, status, price)` | Type + price filtering, the most common combination |
| `(bedrooms, status) WHERE bedrooms IS NOT NULL` | Partial index: listings without bedrooms (land, commercial) never match a bedroom filter |
| GIN `address gin_trgm_ops` | `ILIKE '%…%'` text search across street, suburb, state and postcode |
| GiST `ll_to_earth(latitude, longitude)` | Radius search (`earth_box` prefilter) |
| Unique `source_id` | Idempotent seed imports |
| Foreign key indexes, `(user_id, created_at DESC)` | Per-user lists, newest first |

[`docs/evidence/query-plans.md`](evidence/query-plans.md) has `EXPLAIN (ANALYZE, BUFFERS)` output for each search shape on 200,000 listings, generated by `bin/rails perf:explain`. On that data every shape is an index scan:

| Query (200,000 listings) | Time |
|---|---|
| Default search, first page | 0.03 ms |
| Houses, $500k–$1.2m, 3+ bedrooms | 0.09 ms |
| Price low to high | 0.03 ms |
| Text search ("wattle") | 0.24 ms |
| Within 5 km of a suburb | ~43 ms (GiST bitmap scan, then sort; see "What I'd do next") |
| Within 5 km of either of two suburbs | ~154 ms (a `BitmapOr` of two GiST scans; twice the rows, each checked against both circles) |
| Cursor page after 5,000 rows | 0.04 ms (vs 1.0 ms for `OFFSET 5000`) |

The first version of these indexes led with `status` and caused full table scans. The benchmark caught it and partial indexes fixed it ([#23](ISSUES.md)).

### Search (`PropertySearch`)

[`app/queries/property_search.rb`](../backend/app/queries/property_search.rb) turns params into one SQL query:

- **Shared range helper.** `min_`/`max_` for price, bedrooms, bathrooms and land area all go through one code path, so a new numeric filter is a single line.
- **Keyset (cursor) pagination.** Each page asks for "rows after (`listed_at`, `id`) of the last row I saw" instead of using `OFFSET`. Page 500 costs the same as page 1, and listings added while a user scrolls don't shift or duplicate results. The cursor is opaque base64 JSON tied to its sort, and a tampered or mismatched cursor is a 422.
- **Total on the first page only.** `total` is computed there and not repeated on every scroll page.
- **Text search.** The text is escaped (`sanitize_sql_like`), so `%` and `_` match literally.
- **Location search.** It uses an index-backed `earth_box` square, then an exact `earth_distance` check for the circle, with all values as bound parameters. Up to 10 suburbs can be chosen: their circles are ORed, which Postgres runs as a `BitmapOr` of index scans, and `distance_km` is the distance to the nearest one. The suburbs are sorted by id inside the search, so picking them in another order shares the cache entry.

**Why not Elasticsearch?** The filters are structured (ranges, enums, location), and Postgres serves them from indexes in milliseconds at this scale. A second store would add eventual consistency: live price updates could disagree with search results until a reindex caught up. A separate index can also drift without anyone noticing: a record that fails to index simply disappears from results. Keeping one source of truth means a change is visible in search the moment it commits. `PropertySearch` is the only place that builds the query, so moving to OpenSearch later (for relevance ranking or national scale) would touch one class.

### Authentication

- **Access token.** A JWT signed with HS256, lasting 15 minutes, with `sub`, `sid`, `exp`, `jti` and `typ` claims. `sid` is the sign-in it belongs to (the refresh token family). It's returned in the JSON body and sent as `Authorization: Bearer`. Decoding pins the algorithm, which rejects `alg: none`, and requires the expected claims.
- **Refresh token.**
  - **Format:** 48 random bytes. The database stores only the SHA-256 digest, so a database leak doesn't leak sessions.
  - **Delivery:** an `httpOnly`, `SameSite=Strict` cookie scoped to `/api/v1/auth`, and `Secure` whenever the request is HTTPS ([#18](ISSUES.md)).
  - **Rotation:** every refresh rotates it. If an already-rotated token is presented again (a sign of theft), the whole token family is revoked.
- **Sign-out is immediate.** Logging out revokes the refresh token family, and every authenticated request checks that its token's `sid` still has a usable refresh token (one indexed query, joined with the user lookup). So a token held by another tab stops working at once (`401 session_ended`) instead of living out its 15 minutes ([#25](ISSUES.md)). Plain stateless JWTs can't be revoked; this keeps the short-lived token but gives up a little statelessness.
- **Login.** Login gives the same answer for an unknown email and a wrong password, so it doesn't reveal which accounts exist.
- **WebSocket auth.** Browsers can't set headers on a WebSocket, so the access token goes in the query string. Rails filters it from logs (`token=[FILTERED]`). Anonymous connections are allowed for the public channel; an invalid token is rejected.
- **In the browser.** The access token lives only in memory, never in `localStorage`, so XSS can't lift a long-lived credential. A reload restores the session through the refresh cookie. One refresh is shared between concurrent requests, and the token is renewed a minute before expiry. Tabs coordinate: signing out or in broadcasts on a `BroadcastChannel`, so the other tabs end or pick up the session straight away, and refreshes take a Web Lock so two tabs never send the same refresh cookie at once (which the server would treat as a replay and revoke).

### Real-time updates

1. `TracksMarketChanges` (a model concern) writes `PropertyEvent`s in `after_update`, inside the same transaction as the change.
2. `after_update_commit` enqueues `PropertyChangeBroadcastJob`, so a rolled-back change is never announced. There's a spec for this.
3. The job runs on Sidekiq's `realtime` queue, off the request path and with retries. It broadcasts once to `PropertyUpdatesChannel` (public) and once per watcher to `WatchlistChannel` (private, `stream_for user`). Watchers are found through the `watchlist_items.property_id` index.
4. In the browser, `RealtimeProvider` patches the changed listing into every cached search page and the watchlist. Only that listing gets a new object, so only its card re-renders. The card shows a short-lived "↓ $22,000" or "Sold" pill, and watchers also get a toast.

**Trade-off.** Every client gets every public change, which keeps the client simple and is fine for this volume. At national scale the public stream would become per-property (`stream_for property`), with the client subscribing to the listings on screen.

### Caching

| Layer | What | How it's invalidated |
|---|---|---|
| HTTP | `ETag` on search, detail, facets and type counts; clients revalidate and get `304 Not Modified` | The ETag includes a search version number held in Redis, which any listing change bumps. A 304 needs no database query |
| Redis | Filter facets (price range, suburbs) and the type counts for each search | Keyed by the same version, so they're never stale. The cache namespace includes the Rails environment, because the dev server and the Docker stack share one Redis but not one database |
| Browser | TanStack Query: 30 s freshness, previous results kept while new filters load, server-rendered page 1 hydrated | WebSocket patches keep it current |

Search responses are the same for every user (there's no per-user "watched" flag in them), which is what makes them cacheable. The client marks watched cards from its own watchlist query.

### Rate limiting

Uses Rails 8's built-in `rate_limit`, counted in Redis, and returns `429` with `Retry-After` and the same number of seconds in `details.retry_after`, so the web app can say how long to wait ("Please wait 30 seconds and try again"):

| Scope | Limit | Against |
|---|---|---|
| Per user (or IP when signed out) | 300 / min | General abuse |
| Login per IP | 10 / 30 s | Password spraying |
| Login per email | 5 / 30 s | Brute force on one account from many IPs |
| Registration per IP | 5 / 10 min | Sign-up abuse |
| Token refresh | 30 / min | |
| Watchlist writes per user | 60 / min | |
| Saved search writes per user | 30 / min | |

### Background jobs and data

- The seed importer validates every row on its own, upserts on `source_id` (so it's idempotent), and reconciles the database count against the file at the end. One bad row is logged and skipped instead of failing the whole import, and the count check catches rows that went missing silently. [Issue #10](ISSUES.md) covers how the sales file was mapped to listings.
- `market:simulate` and `market:tick` fake market activity through the normal model callbacks, so the demo exercises the real pipeline.
- **Known limitation: bulk writes don't produce live updates.** Real-time updates come from model callbacks, and `upsert_all`, `insert_all` and `update_all` skip callbacks. The seed import uses `upsert_all` and bumps the search cache version itself, which is fine for loading data. But re-running it with a newer feed would change prices and statuses silently: no `PropertyEvent`s, no broadcast, and no notification for watchers. A production feed importer would compare each incoming listing with the stored row and apply the differences with `update!`, or, for large batches, write the events in bulk and queue `PropertyChangeBroadcastJob` for them itself.

## Frontend design

### Structure

```text
src/
  app/                 Routes (App Router): search, property detail, watchlist, login, register
  features/            Code grouped by feature (components, hooks, query options, tests together)
    auth/              AuthProvider (session store), AuthForm, UserMenu, RequireAuth
    search/            SearchView, SearchFilters, PropertyResults (virtualised), PropertyCard, queries
    watchlist/         WatchButton, WatchlistView, optimistic mutations
    saved-searches/    SavedSearchesPanel
    realtime/          RealtimeProvider, cache patching, change pill, live indicator
  components/ui/       Shared primitives: Button, TextField, Skeleton, ErrorState, EmptyState, toasts
  lib/                 API client and Zod schemas, URL⇄filter mapping, formatting, query client
```

Pages are thin: they compose features. Data access goes through `lib/api/*` and each feature's `queries.ts`, never through raw `fetch` in components.

### State management

| State | Where | Why |
|---|---|---|
| Search filters | The URL (`?min_price=…&property_types=house`) | Shareable, survives reloads, works with back/forward (each settled change is one history entry; a change that leaves the URL as it was adds none), and a saved search is just a URL. URL and API use the same keys. The server also reads them to render the first page of results. Major property portals do the same; keeping filters out of the URL (session storage or history state) would lose all of this. Only empty filters are left out, so a plain search stays at `/` |
| Server data | TanStack Query | Caching, deduplication, retries (not for 4xx), infinite queries, optimistic updates |
| Session | An external store, provided once by `AuthProvider` | Status, user and token. The context value (the store and the actions) never changes; components subscribe with `useSyncExternalStore`, so a sign-in doesn't re-render the whole tree or break streaming Suspense boundaries ([#20](ISSUES.md)) |
| Socket state | A module-level store in `RealtimeProvider` | One value: connecting / live / offline. Only `LiveIndicator` subscribes (`useSyncExternalStore`) |
| Toasts | `ToastProvider` | Consumers get only a stable `push` function |
| Recently changed listings | A tiny external store (`useSyncExternalStore`) | Each card subscribes to its own id |

### Loading and error states

| Situation | What the user sees |
|---|---|
| First load | Server-rendered results; skeleton cards while the Suspense boundary streams |
| Changing filters | Previous results stay, dimmed, with "Updating…", instead of flashing a skeleton |
| Request failure | Retried twice for network/5xx errors, then an error panel with "Try again". 4xx errors aren't retried (they won't fix themselves) and the API's message is shown |
| "Load more" fails | An inline error with retry, keeping the loaded results |
| No results | Empty state with "Clear filters" |
| Watch toggle fails | The heart reverts and a toast gives the reason (e.g. watchlist full) |
| Render crash | A route-level `error.tsx` with retry; unknown routes get `not-found.tsx` |

### Rendering performance

- **Virtualised infinite scroll.**
  - Results render as rows of 1–3 cards, and only rows near the viewport are in the DOM (about 20 cards, whatever the scroll depth).
  - The next page loads when a sentinel comes within 800px of the viewport (`IntersectionObserver`). A "Load more" button covers keyboard users and older browsers.
- **Memoisation where it matters.**
  - `PropertyCard` and `ResultCard` are `memo`. TanStack Query's structural sharing keeps unchanged listing objects identical, so loading page 5 or a live price change re-renders only the affected card. A test proves this and fails if `memo` is removed.
  - `WatchButton` reads its own watched flag through a TanStack `select`, so toggling one card doesn't re-render the others.
  - `renderAction` is a module-level function, so its identity never changes.
- **Fewer requests.** Text search is debounced (300ms), and typed prices and radius search 500ms after typing stops (or on Enter). Equal filters normalise to one cache key (sorted lists, defaults dropped).
- **Server-rendered first page.** Results are in the initial HTML, and the client starts from that cache instead of fetching again. Cache Components prerender the static shell; the user menu and results stream in (`◐` partial prerender in the build output).
- **Lean client bundle.** No component library or CSS-in-JS runtime. `@rails/actioncable` is loaded with a dynamic `import()` in the browser only.

## Testing

| Suite | Count | What it covers |
|---|---|---|
| RSpec | 152 examples, ~98% line coverage | Models and database constraints, the search query (filters, sorts, every cursor edge, location around one or several suburbs, validation), type counts that follow every filter but the type filter, every endpoint (status codes, error shapes, auth), JWT encode/decode (expiry, wrong key, `none` algorithm, missing session id), sign-out ending access tokens, refresh rotation and replay detection, rate limits, channels and connection auth, the broadcast job, change tracking (including rollback), the importer |
| Jest + RTL | 99 tests | API client (refresh-and-retry, error mapping), URL⇄filters (dropping values the API would reject, older single-suburb links), one history entry per change, the filter dropdown (mouse, keyboard, type-ahead, disabled options, groups), typed price and bedroom ranges and radius (shorthand like 750k, validation, search delay, reset on Clear), type counts that follow the search, the suburb search (filtering by name, postcode or state, state groups, picking several with mouse and keyboard, the 10-suburb limit), the type label on cards, auth provider (session restore, shared refresh, sign-in and sign-out from another tab), forms (field errors, safe redirects, rate-limit wait, error cleared when you come back), filters, results (loading, empty, error/retry, load more, no re-render), watchlist (optimistic update and rollback), real-time (cache patching keeps other objects identical, an open detail page refetching, toasts, malformed messages), saved searches |
| Playwright | 12 tests across 8 specs | The real stack end to end, including WebSocket updates through Sidekiq and Redis. Each spec records a video in [`docs/evidence/`](evidence/) |

- **N+1 queries.** Prosopite fails any request spec with an N+1. It scans per request ([#11](ISSUES.md)), and removing an eager load is confirmed to fail the suite.
- **Local CI.** `make api-ci` and `make web-ci` run lint (RuboCop, ESLint), the security scan (Brakeman, bundler-audit), the type check and the tests.

## Deployment

- **Production images.**
  - **Rails:** multi-stage, jemalloc, bootsnap precompiled, non-root, no dev/test gems.
  - **Next.js:** standalone output on `node:26-slim`, non-root.
  - The same Rails image runs the API and the Sidekiq worker with different commands.
- **Configuration is environment-only.**
  - No encrypted credentials, so no `master.key` to share.
  - **Required:** `SECRET_KEY_BASE`, `DATABASE_URL`, `REDIS_URL` and `WEB_ORIGINS`.
  - **Optional:** `JWT_SECRET`, `RATE_LIMIT_SCALE` and `RAILS_FORCE_SSL`.
  - `NEXT_PUBLIC_*` values are build arguments; `API_INTERNAL_URL` is read at runtime.
- **Health.** The API's `/up` drives Compose health checks and ordering. The entrypoint runs `db:prepare`, which creates, migrates and seeds the database.
- **On AWS (the target job description's stack).**
  - The two images map onto ECS Fargate services, with RDS PostgreSQL 18 and ElastiCache Redis.
  - TLS terminates at an ALB, which also supports WebSockets. `config.assume_ssl` keeps cookies `Secure`.
  - Next.js can run as its own ECS service or on Amplify.
  - Sidekiq can stay, or Active Job can switch to SQS with the official `aws-activejob-sqs` adapter.
  - Terraform and a CircleCI pipeline were left out of this submission because they can't be exercised locally. `bin/ci` already runs every backend check in order.

## What I'd do next

- Per-property ActionCable streams, so each client receives only the listings it's showing.
- A feed importer that turns price and status differences into `PropertyEvent`s, so bulk updates notify watchers like single edits do (see [Background jobs and data](#background-jobs-and-data)).
- Faster radius search: sort the GiST candidates by distance with a KNN index (`<->`) or pre-filter by suburb, so it isn't a bitmap scan plus sort. This matters more with several suburbs, where the rows to check grow with each one.
- A "new since you last looked" count on saved searches, as a single grouped query.
- Map view with bounding-box search (the GiST index already supports it).
- Property photos via Active Storage and S3 with image variants.
- Contract tests generated from an OpenAPI description of the API, shared by RSpec and the frontend Zod schemas.
