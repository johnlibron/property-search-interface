module Auth
  # Issues, rotates and revokes the access + refresh token pair.
  class SessionIssuer
    Session = Data.define(:user, :access_token, :refresh_token, :refresh_expires_at)

    def initialize(user_agent: nil)
      @user_agent = user_agent
    end

    def start(user)
      record, raw = RefreshToken.issue!(user:, user_agent: @user_agent)
      build(user, record, raw)
    end

    # Exchanges a refresh token for a new pair. Replaying a token that was already
    # rotated revokes its whole family.
    def rotate(raw_refresh_token)
      current = RefreshToken.find_by_raw(raw_refresh_token)
      raise ApiError::Unauthorized.new("Session expired", code: "refresh_invalid") unless current

      if current.revoked?
        RefreshToken.revoke_family!(current.family_id)
        raise ApiError::Unauthorized.new("Session expired", code: "refresh_reused")
      end
      raise ApiError::Unauthorized.new("Session expired", code: "refresh_expired") if current.expired?

      RefreshToken.transaction do
        current.update!(revoked_at: Time.current)
        record, raw = RefreshToken.issue!(user: current.user, family_id: current.family_id, user_agent: @user_agent)
        build(current.user, record, raw)
      end
    end

    def stop(raw_refresh_token)
      token = RefreshToken.find_by_raw(raw_refresh_token)
      RefreshToken.revoke_family!(token.family_id) if token
    end

    private

    def build(user, record, raw)
      Session.new(user:, access_token: AccessToken.encode(user, session_id: record.family_id), refresh_token: raw, refresh_expires_at: record.expires_at)
    end
  end
end
