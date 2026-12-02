# Common tasks. Run `make help` to list them.
SHELL := /bin/bash
.DEFAULT_GOAL := help

-include .env
export

.PHONY: help env deps down reset api-setup api api-worker api-seed api-test api-lint api-ci market web-setup web web-test web-lint web-ci

help: ## List available tasks
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

env: ## Create .env from .env.example if it doesn't exist
	@test -f .env || cp .env.example .env

deps: env ## Start Postgres and Redis in Docker
	docker compose up -d --wait db redis

down: ## Stop all containers
	docker compose down

reset: ## Stop containers and delete their data volumes
	docker compose down -v

# ---------- Backend (Rails API) ----------

api-setup: deps ## Install gems, create the database and load the seed data
	cd backend && bundle install && bin/rails db:prepare

api-worker: ## Run the Sidekiq worker (sends real-time updates)
	cd backend && bundle exec sidekiq -C config/sidekiq.yml

market: ## Simulate price changes and sales every INTERVAL seconds (default 5)
	cd backend && bin/rails market:simulate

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
