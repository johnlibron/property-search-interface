require "rails_helper"

RSpec.describe "Auth sessions" do
  let!(:user) { create(:user, email: "buyer@example.com", password: "password123") }

  def login(email: "buyer@example.com", password: "password123")
    post "/api/v1/auth/login", params: { email:, password: }, as: :json
  end

  describe "POST /api/v1/auth/login" do
    it "returns an access token and sets the refresh cookie" do
      login(email: "BUYER@example.com ")

      expect(response).to have_http_status(:ok)
      expect(json.dig("user", "id")).to eq(user.id)
      expect(json["access_token"]).to be_present
      expect(refresh_cookie_value).to be_present
    end

    it "gives the same answer for a wrong password and an unknown email" do
      login(password: "wrong-password")
      wrong_password = [ response.status, json ]
      login(email: "nobody@example.com")

      expect(wrong_password).to eq([ 401, json ])
      expect(json.dig("error", "code")).to eq("invalid_credentials")
    end

    it "requires both fields" do
      post "/api/v1/auth/login", params: { email: "buyer@example.com" }, as: :json
      expect(response).to have_http_status(:bad_request)
    end
  end

  describe "POST /api/v1/auth/refresh" do
    it "rotates the refresh token and issues a new access token" do
      login
      first_refresh = refresh_cookie_value

      post "/api/v1/auth/refresh"

      expect(response).to have_http_status(:ok)
      expect(json["access_token"]).to be_present
      expect(refresh_cookie_value).not_to eq(first_refresh)
      expect(RefreshToken.find_by_raw(first_refresh)).to be_revoked
    end

    it "revokes the whole session when an old refresh token is replayed" do
      login
      stolen = refresh_cookie_value
      post "/api/v1/auth/refresh"
      latest = refresh_cookie_value

      cookies[RefreshCookie::REFRESH_COOKIE] = stolen
      post "/api/v1/auth/refresh"

      expect(response).to have_http_status(:unauthorized)
      expect(json.dig("error", "code")).to eq("refresh_reused")
      expect(RefreshToken.find_by_raw(latest)).to be_revoked
    end

    it "rejects a missing cookie" do
      post "/api/v1/auth/refresh"
      expect(response).to have_http_status(:unauthorized)
      expect(json.dig("error", "code")).to eq("refresh_invalid")
    end

    it "rejects an expired refresh token" do
      login
      RefreshToken.update_all(expires_at: 1.minute.ago)
      post "/api/v1/auth/refresh"
      expect(json.dig("error", "code")).to eq("refresh_expired")
    end
  end

  describe "DELETE /api/v1/auth/logout" do
    it "revokes the refresh token and clears the cookie" do
      login
      token = refresh_cookie_value

      delete "/api/v1/auth/logout"

      expect(response).to have_http_status(:no_content)
      expect(RefreshToken.find_by_raw(token)).to be_revoked
      expect(refresh_cookie_value).to be_blank
    end

    it "ends the access token too, so another tab holding it is signed out" do
      login
      headers = { "Authorization" => "Bearer #{json["access_token"]}" }
      get "/api/v1/watchlist_items", headers: headers
      expect(response).to have_http_status(:ok)

      delete "/api/v1/auth/logout"
      get "/api/v1/watchlist_items", headers: headers

      expect(response).to have_http_status(:unauthorized)
      expect(json.dig("error", "code")).to eq("session_ended")
    end

    it "succeeds even without a session" do
      delete "/api/v1/auth/logout"
      expect(response).to have_http_status(:no_content)
    end
  end
end

RSpec.describe "Refresh cookie security flag" do
  before { create(:user, email: "buyer@example.com", password: "password123") }

  it "is Secure on HTTPS requests" do
    https!
    post "/api/v1/auth/login", params: { email: "buyer@example.com", password: "password123" }, as: :json
    expect(response.headers["Set-Cookie"]).to include("secure")
  end

  it "is still set (without Secure) on plain HTTP, e.g. the local Docker stack" do
    post "/api/v1/auth/login", params: { email: "buyer@example.com", password: "password123" }, as: :json
    expect(response.headers["Set-Cookie"]).to include("refresh_token=").and(satisfy { !_1.include?("secure") })
  end
end
