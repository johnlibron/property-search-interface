module Api
  module V1
    # Parent for every versioned endpoint.
    class BaseController < ApplicationController
      include Authentication
      include RateLimited

      # General ceiling for every endpoint: per user when signed in, else per IP.
      limit_requests :api, to: 300, by: -> { current_user&.id&.then { "user:#{_1}" } || "ip:#{request.remote_ip}" }
    end
  end
end
