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
