require_relative "boot"

require "rails"
require "active_model/railtie"
require "active_job/railtie"
require "active_record/railtie"
require "action_controller/railtie"
require "action_view/railtie"
require "action_cable/engine"

Bundler.require(*Rails.groups)

module Backend
  class Application < Rails::Application
    config.load_defaults 8.1
    config.autoload_lib(ignore: %w[assets tasks])

    config.api_only = true
    # API-only apps drop cookies; the auth endpoints need them for the refresh token.
    config.middleware.use ActionDispatch::Cookies
    config.time_zone = "Australia/Melbourne"

    # Background jobs run on Sidekiq (Redis).
    config.active_job.queue_adapter = :sidekiq

    # One Redis server, separate logical databases: 0 cache, 1 ActionCable, 2 Sidekiq.
    # REDIS_URL has no database number; it defaults to the Docker Compose Redis.
    config.x.redis_url = ENV.fetch("REDIS_URL") { "redis://localhost:#{ENV.fetch("REDIS_PORT", 6380)}" }

    # Redis-backed cache: facets, type counts, rate-limit counters. Namespaced per
    # environment (like ActionCable's channel_prefix): the dev server and the Docker
    # stack share one Redis but not one database, so they mustn't share cached results.
    config.cache_store = :redis_cache_store, {
      url: "#{config.x.redis_url}/0",
      namespace: "property_search:#{Rails.env}:cache",
      expires_in: 1.hour
    }

    # WebSocket origins: the web app (same list as CORS).
    config.action_cable.allowed_request_origins = ENV.fetch("WEB_ORIGINS", "http://localhost:3000").split(",")

    config.generators do |g|
      g.test_framework :rspec, fixtures: false
      g.factory_bot dir: "spec/factories"
    end
  end
end
