module AuthHelpers
  # An access token backed by a real sign-in (refresh token family), as the API issues them.
  def access_token_for(user, now: Time.current)
    record, = RefreshToken.issue!(user:)
    Auth::AccessToken.encode(user, session_id: record.family_id, now:)
  end

  def auth_headers(user)
    { "Authorization" => "Bearer #{access_token_for(user)}" }
  end

  def refresh_cookie_value
    cookies[RefreshCookie::REFRESH_COOKIE]
  end
end

RSpec.configure do |config|
  config.include AuthHelpers, type: :request
  config.include AuthHelpers, type: :channel
end
