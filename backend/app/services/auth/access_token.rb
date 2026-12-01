module Auth
  # Short-lived JWT sent as `Authorization: Bearer <token>`.
  module AccessToken
    TTL = 15.minutes
    ALGORITHM = "HS256".freeze

    module_function

    def encode(user, now: Time.current)
      payload = { sub: user.id, iat: now.to_i, exp: (now + TTL).to_i, jti: SecureRandom.uuid, typ: "access" }
      JWT.encode(payload, secret, ALGORITHM)
    end

    # Returns the user id, or raises ApiError::Unauthorized.
    def decode!(token)
      raise ApiError::Unauthorized.new(code: "token_missing") if token.blank?

      payload, = JWT.decode(token, secret, true, algorithm: ALGORITHM, required_claims: %w[sub exp typ])
      raise ApiError::Unauthorized.new("Invalid token", code: "token_invalid") unless payload["typ"] == "access"

      payload["sub"]
    rescue JWT::ExpiredSignature
      raise ApiError::Unauthorized.new("Token expired", code: "token_expired")
    rescue JWT::DecodeError
      raise ApiError::Unauthorized.new("Invalid token", code: "token_invalid")
    end

    def secret = ENV.fetch("JWT_SECRET") { Rails.application.secret_key_base }
  end
end
