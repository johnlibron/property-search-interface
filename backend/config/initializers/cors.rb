# The Next.js app calls the API from another origin in development.
# Credentials are allowed so the httpOnly refresh-token cookie is sent.
Rails.application.config.middleware.insert_before 0, Rack::Cors do
  allow do
    origins(*ENV.fetch("WEB_ORIGINS", "http://localhost:3000").split(","))

    resource "/api/*",
      headers: :any,
      methods: %i[get post put patch delete options head],
      credentials: true,
      expose: %w[ETag Retry-After]
  end
end
