redis_config = { url: "#{Rails.application.config.x.redis_url}/2" }

Sidekiq.configure_server { |config| config.redis = redis_config }
Sidekiq.configure_client { |config| config.redis = redis_config }
