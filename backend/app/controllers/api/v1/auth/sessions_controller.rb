module Api
  module V1
    module Auth
      # Login, token refresh and logout.
      #
      # The access token goes in the JSON body (the web app keeps it in memory).
      # The refresh token goes in an httpOnly cookie scoped to /api/v1/auth, so
      # page scripts can't read it and it's only sent to these endpoints.
      class SessionsController < BaseController
        include ActionController::Cookies
        include RefreshCookie

        # Slow down password guessing: per IP, and per account across IPs. Short
        # windows, so someone who mistypes a few times waits seconds, not minutes.
        limit_requests :login_ip, to: 10, within: 30.seconds, only: :create
        limit_requests :login_email, to: 5, within: 30.seconds, by: -> { params[:email].to_s.strip.downcase }, only: :create
        limit_requests :refresh, to: 30, only: :refresh

        def create
          user = User.find_by(email: params.require(:email).to_s.strip.downcase)
          unless user&.authenticate(params.require(:password).to_s)
            raise ApiError::Unauthorized.new("Email or password is incorrect", code: "invalid_credentials")
          end

          render_session(issuer.start(user))
        end

        def refresh
          render_session(issuer.rotate(cookies[REFRESH_COOKIE]))
        rescue ApiError::Unauthorized
          clear_refresh_cookie
          raise
        end

        def destroy
          issuer.stop(cookies[REFRESH_COOKIE])
          clear_refresh_cookie
          head :no_content
        end
      end
    end
  end
end
