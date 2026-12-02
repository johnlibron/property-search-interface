# Fail any request that triggers an N+1 query.
#
# The scan wraps each controller action rather than each example, so an example
# that makes the same request many times (rate-limit specs) isn't mistaken for
# an N+1.
Prosopite.rails_logger = true
Prosopite.raise = true

module ProsopitePerRequest
  extend ActiveSupport::Concern

  included do
    around_action :scan_for_n_plus_one
  end

  private

  def scan_for_n_plus_one
    Prosopite.scan
    yield
  ensure
    Prosopite.finish
  end
end

ActionController::API.include(ProsopitePerRequest)
