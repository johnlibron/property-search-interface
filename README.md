# Property Search Interface

Search Australian property listings, filter by price, bedrooms and property type, and keep a personal watchlist that updates live when a watched property changes price or is sold.

Built for the Property Tech senior full-stack coding challenge.

| Part | Stack |
|---|---|
| API | Ruby 4.0, Rails 8.1 (API-only), PostgreSQL 18, Redis 8, Sidekiq 8, ActionCable |
| Web | Next.js 16, React 19, TypeScript 6, TanStack Query 5, Tailwind CSS 4 |
| Tests | RSpec, Jest + React Testing Library, Playwright |

## What it does

- **Search:** text search across address, suburb and postcode; filters for price range, bedrooms and property type, with an option to include sold listings; sort by newest or price. Filters live in the URL, so any search can be shared.
- **Infinite scroll:** cursor pagination with a virtualised list, so it stays smooth over thousands of listings.
- **Watchlist:** save or remove any property in one click, with optimistic updates.
- **Live updates:** price drops, offers and sales appear on screen as they happen (ActionCable). Watched properties also raise a notification.
- **Advanced search:** listings within a radius of one or more suburbs, and named saved searches.
- **Accounts:** JWT authentication with short-lived access tokens and rotating refresh tokens.
- **Robust API:** rate limiting, HTTP caching (ETag/304) and Redis caching.

## Demo

A two-and-a-half-minute walkthrough of the finished app, recorded in Chrome against the local stack: search with price and bedroom ranges and type counts that follow the filters, infinite scroll, signing in, a search near two suburbs saved for later, the watchlist, and live price drops on the watchlist and on an open listing page.

https://github.com/user-attachments/assets/1f1aaa88-b9a1-49ec-9b01-1a817a4b0a8d

The same video is in [`docs/evidence/walkthrough.mp4`](docs/evidence/walkthrough.mp4).

[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) explains every technology, design and performance choice against the challenge requirements. [`docs/evidence/`](docs/evidence/README.md) has a short recorded video per feature, plus the test reports.

## Repository layout

```text
backend/    Rails API
frontend/   Next.js app
docs/       Architecture notes, issue log, test evidence
```

## Quick start (Docker only)

Needs Docker Desktop (or Docker Engine with Compose v2) and Make. Nothing else is installed on your machine.

```bash
make up
```

This builds the production images, creates and seeds the database, and starts everything:

| Service | URL |
|---|---|
| Web app | <http://localhost:3000> |
| API | <http://localhost:4000> |
| Postgres, Redis | ports `5433`, `6380` |

Sign in with `demo@example.com` / `password123`. To see live updates, make the market move (more in [Simulating the market](#simulating-the-market)):

```bash
docker compose exec worker bin/rails market:simulate
```

Stop everything with `make down`, or `make reset` to also delete the data. `make logs` follows the logs.

## Local development

Run the API and web app on your machine with hot reload, and only the databases in Docker.

### Prerequisites

- Docker Desktop (or Docker Engine with Compose v2)
- GNU Make
- Ruby 4.0.10 and Node.js 22.12+ (see below)

Stop the Docker stack first (`make down`), because it uses the same ports.

### Start the databases

```bash
make deps
```

This creates `.env` from `.env.example` (if needed) and starts:

| Service | Host port |
|---|---|
| PostgreSQL 18 | `5433` |
| Redis 8 | `6380` |

The ports avoid clashing with a Postgres or Redis already running on your machine. Change them in `.env`.

Run `make help` to see every task.

### Run the API

Needs Ruby 4.0.10. With rbenv, update its version list first if `4.0.10` isn't offered:

```bash
brew upgrade ruby-build && rbenv install 4.0.10
```

```bash
make api-setup
```

```bash
make api
```

In a second terminal, start the background worker that sends real-time updates:

```bash
make api-worker
```

The API listens on <http://localhost:4000>, and `GET /up` returns 200 when it has booted.

`make api-setup` also loads the seed data: 5,000 synthetic Australian listings across 26 suburbs, from `backend/db/seeds/property_sales_seed.json`. Suburb, postcode and council names are real; addresses and prices are invented. Re-run with `make api-seed` at any time; it updates in place rather than duplicating.

Demo login (development only): `demo@example.com` / `password123`.

| Task | Command |
|---|---|
| Specs | `make api-test` |
| Lint and security scan | `make api-lint` |
| Every backend check (what CI would run) | `make api-ci` |

### Run the web app

Needs Node.js 22.12 or newer (`frontend/.nvmrc` pins 26).

```bash
make web-setup
```

```bash
make web
```

Open <http://localhost:3000>. The API must be running.

| Task | Command |
|---|---|
| Tests (Jest + React Testing Library) | `make web-test` |
| Lint and type-check | `make web-lint` |
| Every frontend check plus a production build | `make web-ci` |

### Configuration

The defaults work with `make deps`. Override them with environment variables:

| Variable | Default | Used for |
|---|---|---|
| `DATABASE_URL` / `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` | `localhost:5433`, `postgres`/`postgres` | PostgreSQL |
| `REDIS_URL` | `redis://localhost:6380` | Cache (db 0), ActionCable (db 1), Sidekiq (db 2) |
| `WEB_ORIGINS` | `http://localhost:3000` | Origins allowed by CORS (comma-separated) |
| `SECRET_KEY_BASE` | generated in `tmp/` outside production | Signing secret; required in production |
| `JWT_SECRET` | `SECRET_KEY_BASE` | Signs access tokens |
| `RATE_LIMIT_SCALE` | `1` | Multiplies every rate limit |

Web app (`frontend/.env.local`, created by `make web-setup` from `frontend/.env.example`):

| Variable | Default | Used for |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000` | API as the browser sees it |
| `NEXT_PUBLIC_CABLE_URL` | `ws://localhost:4000/cable` | ActionCable WebSocket |
| `API_INTERNAL_URL` | `http://localhost:4000` | API as the Next.js server sees it (different inside Docker) |

## API

All endpoints live under `/api/v1` and return JSON. Errors always have this shape:

```json
{ "error": { "code": "validation_failed", "message": "Email is invalid", "details": { "email": ["is invalid"] } } }
```

### Authentication (JWT)

| Endpoint | Does |
|---|---|
| `POST /auth/register` | Creates an account (`{ user: { email, name, password } }`) and starts a session |
| `POST /auth/login` | Starts a session (`{ email, password }`) |
| `POST /auth/refresh` | Swaps the refresh cookie for a new access token and a new refresh cookie |
| `DELETE /auth/logout` | Revokes the session (its access tokens stop working too) and clears the cookie |
| `GET /me` | Returns the signed-in user |

- **Access token:** a JWT (HS256) that lasts 15 minutes. It comes back in the response body and is sent as `Authorization: Bearer <token>`. It names the sign-in it belongs to, so after a logout it is refused with `401 session_ended`, even in another tab.
- **Refresh token:** a random value that lasts 30 days. It lives in an `httpOnly`, `SameSite=Strict` cookie that is only sent to `/api/v1/auth`. The database stores only its SHA-256 hash. Each refresh replaces it; if a replaced token is used again, every token from that login is revoked.

### Search

`GET /properties` is public. Every filter is optional:

| Param | Example | Notes |
|---|---|---|
| `q` | `park ave`, `2067` | Text match anywhere in the address (street, suburb, state, postcode) |
| `min_price`, `max_price` | `500000` | Whole AUD, inclusive |
| `min_bedrooms`, `max_bedrooms` | `3` | Listings without bedrooms (land, commercial) never match |
| `min_bathrooms`, `max_bathrooms`, `min_land_area`, `max_land_area` | `2`, `400` | Land area in m² |
| `property_types` | `house,apartment` or `property_types[]=house` | `house apartment townhouse land acreage rural retail office industrial` |
| `statuses` | `sold` | Defaults to `active,under_offer` |
| `states`, `suburb_id` | `VIC`, `12` | |
| `sort` | `price_asc` | `newest` (default), `price_asc`, `price_desc` |
| `near_suburb_ids` or `near_lat` + `near_lng`, with `radius_km` | `12,31`, `5` | Within `radius_km` (1–100, default 10) of any of up to 10 suburbs' centres, or of a point. Results then include `distance_km` to the nearest. `near_suburb_id` (one suburb) still works |
| `limit`, `cursor` | `20` | Up to 50 per page; pass `meta.next_cursor` to get the next page |

```json
{ "data": [ { "id": 1, "address": "…", "price": 850000, "suburb": { "name": "Richmond" } } ],
  "meta": { "next_cursor": "eyJ…", "limit": 20, "sort": "newest", "total": 1681 } }
```

`total` is only included on the first page. Invalid filters return `422` with an `invalid_search` error listing every bad field.

| Endpoint | Does |
|---|---|
| `GET /properties/:id` | One listing with extra details and its latest 20 price/status changes |
| `GET /properties/facets` | Filter options: types with counts, price and bedroom ranges, suburbs, sorts |

Responses carry an `ETag`. Send it back as `If-None-Match` and you get `304 Not Modified` until any listing changes.

### Watchlist

Requires a Bearer token. Items are addressed by property id, so adding or removing the same property twice is harmless.

| Endpoint | Does |
|---|---|
| `GET /watchlist_items` | The user's watched properties, newest first |
| `POST /watchlist_items` | Watches a property (`{ property_id }`): `201` when added, `200` if it was already there |
| `DELETE /watchlist_items/:property_id` | Stops watching: `204` whether or not it was watched |

A watchlist holds up to 500 properties.

### Saved searches

Requires a Bearer token. Saved filters use the same names as the search params, are checked the same way, and can be replayed against `GET /properties`.

| Endpoint | Does |
|---|---|
| `GET /saved_searches` | The user's saved searches, newest first |
| `POST /saved_searches` | `{ saved_search: { name, filters: { property_types: ["house"], min_bedrooms: 3 } } }` |
| `PATCH /saved_searches/:id` | Rename or change filters |
| `DELETE /saved_searches/:id` | Remove |

Names are unique per user (ignoring case). Each user can save up to 50 searches.

### Rate limits

Counted in Redis using Rails 8's built-in `rate_limit`. Over a limit the API returns `429` with a `rate_limited` error, a `Retry-After` header and the wait in seconds in `details.retry_after`.

| Scope | Limit |
|---|---|
| Any endpoint, per user (or per IP when signed out) | 300 / minute |
| Login, per IP | 10 / 30 seconds |
| Login, per email (across IPs) | 5 / 30 seconds |
| Registration, per IP | 5 / 10 minutes |
| Token refresh, per IP | 30 / minute |
| Watchlist add/remove, per user | 60 / minute |

`RATE_LIMIT_SCALE` multiplies every limit; the end-to-end tests set it high.

### Real-time updates (ActionCable)

Connect to `ws://localhost:4000/cable?token=<access token>`. The token is optional; without it only the public channel works.

| Channel | Who | Receives |
|---|---|---|
| `PropertyUpdatesChannel` | Anyone | `property.changed` for every price or status change |
| `WatchlistChannel` | Signed-in users | `watchlist.changed` when a property on your watchlist changes |

```json
{ "type": "watchlist.changed",
  "property": { "id": 36, "price": 1075000, "status": "active" },
  "changes": [ { "kind": "price_changed", "from_value": "1097000", "to_value": "1075000" } ] }
```

Each change is saved as a `PropertyEvent` in the same transaction as the update. A Sidekiq job broadcasts it once the transaction commits, so a rolled-back change is never announced.

To see it working, follow [Simulating the market](#simulating-the-market).

## Simulating the market

Nothing in the seed data changes on its own, so the live updates need something to change listings. The market simulator changes a listing with a normal `update!`, the same way an agent's edit or a listings feed would. The change is recorded as a `PropertyEvent`, broadcast by the worker and shown in the browser exactly as a real one would be.

Before you start, the API, the Sidekiq worker and the web app must be running: `make api`, `make api-worker` and `make web` locally, or `make up` in Docker. Without the worker, changes are saved but never reach the browser.

The commands below are for the local setup. With the Docker stack, run them inside the worker container instead, from the repository root:

```bash
docker compose exec worker bin/rails market:simulate INTERVAL=2
docker compose exec worker bin/rails market:tick PROPERTY_ID=123 KIND=price_drop
```

`make market` and a local `bin/rails market:tick` change the development database, which the Docker stack doesn't use, so nothing would show at <http://localhost:3000>.

### Random changes

```bash
make market                        # one change every 5 seconds until Ctrl-C
make market INTERVAL=2 COUNT=10    # every 2 seconds, stop after 10
```

Each change picks a random active or under-offer listing and prints one line, for example `[14:02:11] 24 Elizabeth Road, Darwin City NT 0800: $380,000, active`. The change is one of:

| Kind | Effect |
|---|---|
| `price_drop` | Price falls 2–8%, rounded to the nearest $1,000 |
| `price_rise` | Price rises 2–8% |
| `under_offer` | An active listing goes under offer |
| `sold` | The listing is sold (`sold_at` is set) |

Listings already under offer sell half the time.

### One change to a listing you choose

This is the easiest way to see a watchlist notification. Open a listing in the web app; its id is at the end of the URL (`/properties/123`).

```bash
cd backend
bin/rails market:tick PROPERTY_ID=123 KIND=price_drop
bin/rails market:tick PROPERTY_ID=123 KIND=sold
```

Leave out `KIND` for a random change, or `PROPERTY_ID` for a random listing.

In development the API also has an HTTP endpoint for the same thing, which the end-to-end tests use. It isn't mounted in production.

```bash
curl -X POST "http://localhost:4000/dev/market/tick?property_id=123&kind=price_drop"
```

### In Docker

The Docker stack runs in production mode, so there's no `/dev` endpoint. Run the same tasks in the worker container:

```bash
docker compose exec worker bin/rails market:simulate INTERVAL=2
docker compose exec worker bin/rails market:tick PROPERTY_ID=123 KIND=sold
```

### What to look for

1. Open <http://localhost:3000>. The header shows **Live** once the WebSocket is connected.
2. Run `make market`. Cards on screen update in place: the price changes and a pill such as **↓ $22,000**, **↑ $15,000**, **Under offer** or **Sold** shows for a few seconds. This works signed out too.
3. Sign in as `demo@example.com`, save a listing with the heart on its card, and note its id. Run `bin/rails market:tick PROPERTY_ID=<id> KIND=price_drop`. You also get a "Watched property updated" notification, and the listing's new price shows on **Watchlist**.
4. Open the listing's page to see the change in its price and status history.

### Putting the data back

`make api-seed` restores the seed prices and statuses, because the import updates each listing by its source id. The recorded changes stay in each listing's history. In Docker, `make reset` and then `make up` start again from a fresh database.

## Testing

| Suite | Command | What |
|---|---|---|
| RSpec | `make api-test` | 152 examples, ~98% line coverage. Fails on any N+1 query (Prosopite) |
| Jest + React Testing Library | `make web-test` | 109 tests, API mocked over the network with MSW |
| Playwright | `make e2e` | 14 end-to-end tests against the real stack (needs `make deps`; Playwright starts the API, worker and web app) |
| Evidence videos | `make evidence` | Re-records one MP4 per feature into `docs/evidence/` |
| Query plans | `make perf` | `EXPLAIN ANALYZE` of each search on a 200,000-listing copy |

`make api-ci` and `make web-ci` run every lint, security, type and test check for each side.

The latest Playwright run, against the real API, worker and a production build of the web app:

![Playwright run: 14 tests passed](docs/evidence/e2e-run.png)

## Documentation

- [Architecture](docs/ARCHITECTURE.md): stack and versions, API, schema and indexes, auth, real-time, caching, rate limiting, frontend structure and performance, and how each challenge requirement is met
- [Test evidence](docs/evidence/README.md): the walkthrough, a video per feature, test reports, query plans
- [Issue log](docs/ISSUES.md): problems hit during the build and how each was fixed
