# Common tasks. Run `make help` to list them.
SHELL := /bin/bash
.DEFAULT_GOAL := help

-include .env
export

.PHONY: help env deps down reset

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
