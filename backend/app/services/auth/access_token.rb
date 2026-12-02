module Auth
  # Short-lived JWT sent as `Authorization: Bearer <token>`.
  #
  # Each token carries the id of the sign-in it belongs to (`sid`, the refresh
  # token family). Signing out revokes that family, and `authenticate!` checks
  # it, so a token stops working at logout instead of living out its 15 minutes
  # in another tab.
  module AccessToken
    TTL = 15.minutes
    ALGORITHM = "HS256".freeze

    Claims = Data.define(:user_id, :session_id)

    module_function

    def encode(user, session_id:, now: Time.current)
      payload = { sub: user.id, sid: session_id, iat: now.to_i, exp: (now + TTL).to_i, jti: SecureRandom.uuid, typ: "access" }
      JWT.encode(payload, secret, ALGORITHM)
    end

    # Returns the token's Claims, or raises ApiError::Unauthorized.
    def decode!(token)
      raise ApiError::Unauthorized.new(code: "token_missing") if token.blank?

      payload, = JWT.decode(token, secret, true, algorithm: ALGORITHM, required_claims: %w[sub sid exp typ])
      raise ApiError::Unauthorized.new("Invalid token", code: "token_invalid") unless payload["typ"] == "access"

      Claims.new(user_id: payload["sub"], session_id: payload["sid"])
    rescue JWT::ExpiredSignature
      raise ApiError::Unauthorized.new("Token expired", code: "token_expired")
    rescue JWT::DecodeError
      raise ApiError::Unauthorized.new("Invalid token", code: "token_invalid")
    end

    # Returns the token's user while its sign-in is still active (one query),
    # or raises ApiError::Unauthorized.
    def authenticate!(token)
      claims = decode!(token)
      active_session = RefreshToken.usable.where(family_id: claims.session_id).where("refresh_tokens.user_id = users.id")

      User.where(id: claims.user_id).where(active_session.arel.exists).first ||
        raise(ApiError::Unauthorized.new("Your session has ended. Please sign in again.", code: "session_ended"))
    end

    def secret = ENV.fetch("JWT_SECRET") { Rails.application.secret_key_base }
  end
end
