# Common tasks. Run `make help` to list them.
SHELL := /bin/bash
.DEFAULT_GOAL := help

-include .env
export

.PHONY: help env deps up logs down reset api-setup api api-worker api-seed api-test api-lint api-ci market perf web-setup web web-test web-lint web-ci e2e evidence

help: ## List available tasks
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

env: ## Create .env from .env.example, with a random SECRET_KEY_BASE, if it doesn't exist
	@test -f .env || { awk -v key="$$(openssl rand -hex 64)" '{ sub(/^SECRET_KEY_BASE=replace-me$$/, "SECRET_KEY_BASE=" key) } 1' .env.example > .env && echo "Created .env"; }

deps: env ## Start Postgres and Redis in Docker
	docker compose up -d --wait db redis

up: env ## Build and run everything in Docker: Postgres, Redis, API, worker, web
	docker compose --profile app up -d --build --wait
	@echo "Web: http://localhost:$(or $(WEB_PORT),3000)  API: http://localhost:$(or $(API_PORT),4000)  Demo login: demo@example.com / password123"

logs: ## Follow logs from the Docker stack
	docker compose --profile app logs -f

down: ## Stop all containers
	docker compose --profile app down

reset: ## Stop containers and delete their data volumes
	docker compose --profile app down -v

# ---------- Backend (Rails API) ----------

api-setup: deps ## Install gems, create the database and load the seed data
	cd backend && bundle install && bin/rails db:prepare

api-worker: ## Run the Sidekiq worker (sends real-time updates)
	cd backend && bundle exec sidekiq -C config/sidekiq.yml

market: ## Simulate price changes and sales every INTERVAL seconds (default 5)
	cd backend && bin/rails market:simulate

perf: ## Benchmark search query plans on 200k listings (writes docs/evidence/query-plans.md)
	cd backend && bin/rails perf:explain

api-seed: ## Reload the 5,000 seed listings (safe to repeat)
	cd backend && bin/rails db:seed

api: ## Run the Rails API on API_PORT (default 4000)
	cd backend && bin/rails server -p $(or $(API_PORT),4000)

api-test: ## Run RSpec
	cd backend && bundle exec rspec

api-lint: ## Run rubocop and brakeman
	cd backend && bin/rubocop && bin/brakeman --quiet --no-pager

api-ci: ## Run every backend check (lint, audit, brakeman, specs)
	cd backend && bin/ci

# ---------- Frontend (Next.js) ----------

web-setup: ## Install web dependencies and create frontend/.env.local
	cd frontend && npm ci && (test -f .env.local || cp .env.example .env.local)

web: ## Run the Next.js dev server on WEB_PORT (default 3000)
	cd frontend && npx next dev -p $(or $(WEB_PORT),3000)

web-test: ## Run Jest + React Testing Library
	cd frontend && npm test

web-lint: ## Run ESLint and the TypeScript checker
	cd frontend && npm run lint && npm run typecheck

web-ci: web-lint web-test ## Every frontend check, plus a production build
	cd frontend && npm run build

# ---------- End-to-end (Playwright) ----------
# Needs `make deps` and the seeded database. Playwright starts the API, the
# worker and a production build of the web app (or reuses ones already running).

e2e: ## Run the Playwright end-to-end tests (installs Chromium on first run)
	cd frontend && npx playwright install chromium && npm run e2e

evidence: ## Re-record the per-feature evidence videos into docs/evidence
	cd frontend && npx playwright install chromium && npm run e2e:evidence
