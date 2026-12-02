# Thin wrapper over Rails 8's `rate_limit`, counting in the Redis cache.
#
#   limit_requests :login_ip, to: 10, by: -> { request.remote_ip }, only: :create
#
# Over the limit the API answers 429 with a Retry-After header, and the same
# number of seconds in `details.retry_after` for the message. RATE_LIMIT_SCALE
# multiplies every limit (for example 100 for end-to-end test runs).
module RateLimited
  extend ActiveSupport::Concern

  # Looks up Rails.cache on every call instead of capturing the store at boot,
  # so the store can be swapped (tests use an in-memory store).
  module Store
    def self.increment(...) = Rails.cache.increment(...)
  end

  class_methods do
    def limit_requests(name, to:, within: 1.minute, by: -> { request.remote_ip }, **options)
      rate_limit(
        to: (to * Integer(ENV.fetch("RATE_LIMIT_SCALE", 1))),
        within:,
        by:,
        name: name.to_s,
        store: Store,
        with: -> { render_rate_limited(within) },
        **options
      )
    end
  end

  private

  def render_rate_limited(window)
    response.set_header("Retry-After", window.to_i.to_s)
    render_error(
      status: :too_many_requests,
      code: "rate_limited",
      message: "Too many requests. Please wait a moment and try again.",
      details: { retry_after: window.to_i }
    )
  end
end
