# Property Search Interface

Search Australian property listings, filter by price, bedrooms and property type, and keep a personal watchlist that updates live when a watched property changes price or is sold.

Built for the Landchecker senior full-stack coding challenge.

| Part | Stack |
|---|---|
| API | Ruby 4.0, Rails 8.1 (API-only), PostgreSQL 18, Redis 8, Sidekiq 8, ActionCable |
| Web | Next.js 16, React 19, TypeScript 6, TanStack Query 5, Tailwind CSS 4 |
| Tests | RSpec, Jest + React Testing Library, Playwright |

## Repository layout

```text
backend/    Rails API
frontend/   Next.js app
docs/       Architecture notes, issue log, test evidence
```

## Getting started

### Prerequisites

- Docker Desktop (or Docker Engine with Compose v2)
- GNU Make

### Start the databases

```bash
make deps
```

This copies `.env.example` to `.env` (if needed) and starts:

| Service | Host port |
|---|---|
| PostgreSQL 18 | `5433` |
| Redis 8 | `6380` |

The ports avoid clashing with a Postgres or Redis already running on your machine. Change them in `.env`.

Run `make help` to see every task.

## Documentation

- [Issue log](docs/ISSUES.md): problems hit during the build and how each was fixed
