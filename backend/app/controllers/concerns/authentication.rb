# Reads `Authorization: Bearer <access token>`.
#
#   before_action :authenticate_user!   # 401 without a valid token
#   current_user                        # nil for anonymous requests on public endpoints
#
# A token whose sign-in has ended (logged out, possibly in another tab) is
# refused with `session_ended`.
module Authentication
  extend ActiveSupport::Concern

  private

  def authenticate_user!
    current_user || raise(ApiError::Unauthorized.new(code: "token_missing"))
  end

  def current_user
    return @current_user if defined?(@current_user)

    token = bearer_token
    @current_user = token && Auth::AccessToken.authenticate!(token)
  end

  def bearer_token
    header = request.authorization.to_s
    header.start_with?("Bearer ") ? header.delete_prefix("Bearer ").strip.presence : nil
  end
end
