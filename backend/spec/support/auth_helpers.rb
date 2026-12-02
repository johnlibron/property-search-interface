module AuthHelpers
  def auth_headers(user)
    { "Authorization" => "Bearer #{Auth::AccessToken.encode(user)}" }
  end

  def refresh_cookie_value
    cookies[RefreshCookie::REFRESH_COOKIE]
  end
end

RSpec.configure do |config|
  config.include AuthHelpers, type: :request
end
