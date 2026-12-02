require "rails_helper"

RSpec.describe "GET /api/v1/me" do
  let(:user) { create(:user) }

  it "returns the current user" do
    get "/api/v1/me", headers: auth_headers(user)
    expect(response).to have_http_status(:ok)
    expect(json["user"]).to include("id" => user.id, "email" => user.email)
  end

  it "requires a token" do
    get "/api/v1/me"
    expect(response).to have_http_status(:unauthorized)
    expect(json.dig("error", "code")).to eq("token_missing")
  end

  it "tells the client when the token has expired so it can refresh" do
    token = Auth::AccessToken.encode(user, now: 1.hour.ago)
    get "/api/v1/me", headers: { "Authorization" => "Bearer #{token}" }
    expect(json.dig("error", "code")).to eq("token_expired")
  end

  it "rejects a valid token for a deleted user" do
    headers = auth_headers(user)
    user.destroy!
    get "/api/v1/me", headers: headers
    expect(response).to have_http_status(:unauthorized)
  end
end
