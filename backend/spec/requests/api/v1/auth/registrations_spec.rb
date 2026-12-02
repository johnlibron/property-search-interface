require "rails_helper"

RSpec.describe "POST /api/v1/auth/register" do
  let(:params) { { user: { email: "  New.Buyer@Example.com ", name: "New Buyer", password: "password123" } } }

  it "creates the user and starts a session" do
    expect { post "/api/v1/auth/register", params:, as: :json }.to change(User, :count).by(1)

    expect(response).to have_http_status(:created)
    expect(json["user"]).to include("email" => "new.buyer@example.com", "name" => "New Buyer")
    expect(json).to include("token_type" => "Bearer", "expires_in" => 900)
    expect(Auth::AccessToken.decode!(json["access_token"]).user_id).to eq(User.last.id)
    expect(refresh_cookie_value).to be_present
    expect(response.headers["Set-Cookie"]).to include("httponly", "samesite=strict", "path=/api/v1/auth")
  end

  it "returns field errors for invalid input" do
    post "/api/v1/auth/register", params: { user: { email: "nope", name: "", password: "short" } }, as: :json

    expect(response).to have_http_status(:unprocessable_content)
    expect(json.dig("error", "code")).to eq("validation_failed")
    expect(json.dig("error", "details").keys).to include("email", "name", "password")
  end

  it "rejects a duplicate email regardless of case" do
    create(:user, email: "new.buyer@example.com")
    post "/api/v1/auth/register", params:, as: :json

    expect(response).to have_http_status(:unprocessable_content)
    expect(json.dig("error", "details", "email")).to include("Email has already been taken")
  end

  it "never returns the password digest" do
    post "/api/v1/auth/register", params:, as: :json
    expect(response.body).not_to include("password")
  end
end
