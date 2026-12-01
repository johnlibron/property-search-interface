# Common tasks. Run `make help` to list them.
SHELL := /bin/bash
.DEFAULT_GOAL := help

-include .env
export

.PHONY: help env deps down reset api-setup api api-worker api-seed api-test api-lint api-ci market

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
