# Shared by the auth controllers: writes the session response and the refresh cookie.
module RefreshCookie
  REFRESH_COOKIE = "refresh_token".freeze
  COOKIE_PATH = "/api/v1/auth".freeze

  private

  def issuer = ::Auth::SessionIssuer.new(user_agent: request.user_agent)

  def render_session(session, status: :ok)
    cookies[REFRESH_COOKIE] = {
      value: session.refresh_token,
      expires: session.refresh_expires_at,
      httponly: true,
      secure: request.ssl?, # true behind TLS (config.assume_ssl); Rails drops Secure cookies on plain HTTP
      same_site: :strict,
      path: COOKIE_PATH
    }

    render status:, json: {
      user: UserResource.new(session.user).to_h,
      access_token: session.access_token,
      token_type: "Bearer",
      expires_in: ::Auth::AccessToken::TTL.to_i
    }
  end

  def clear_refresh_cookie = cookies.delete(REFRESH_COOKIE, path: COOKIE_PATH)
end
