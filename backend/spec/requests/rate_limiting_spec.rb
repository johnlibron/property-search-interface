require "rails_helper"

RSpec.describe "Rate limiting", :rate_limited do
  let!(:user) { create(:user, email: "buyer@example.com", password: "password123") }

  def login(email: "buyer@example.com", ip: "10.0.0.1")
    post "/api/v1/auth/login", params: { email:, password: "wrong-password" }, as: :json, headers: { "REMOTE_ADDR" => ip }
  end

  it "locks one account after 5 attempts in 30 seconds, even across IPs" do
    5.times { |i| login(ip: "10.0.0.#{i + 1}") }
    expect(response).to have_http_status(:unauthorized)

    login(ip: "10.0.0.99")

    expect(response).to have_http_status(:too_many_requests)
    expect(response.headers["Retry-After"]).to eq("30")
    expect(json["error"]).to include("code" => "rate_limited", "details" => { "retry_after" => 30 })
  end

  it "limits one IP trying many accounts" do
    10.times { |i| login(email: "user#{i}@example.com") }
    login(email: "another@example.com")
    expect(response).to have_http_status(:too_many_requests)
  end

  it "resets after the window" do
    5.times { login }
    travel 31.seconds do
      login
      expect(response).to have_http_status(:unauthorized)
    end
  end

  it "limits registrations per IP" do
    6.times { |i| post "/api/v1/auth/register", params: { user: { email: "new#{i}@example.com", name: "New", password: "password123" } }, as: :json }
    expect(response).to have_http_status(:too_many_requests)
    expect(User.count).to eq(6) # the existing user + 5 registrations
  end

  it "limits watchlist writes per user, not per IP" do
    property = create(:property)
    headers = auth_headers(user)
    60.times { post "/api/v1/watchlist_items", params: { property_id: property.id }, headers:, as: :json }
    expect(response).to have_http_status(:ok)

    delete "/api/v1/watchlist_items/#{property.id}", headers: headers
    expect(response).to have_http_status(:too_many_requests)

    get "/api/v1/watchlist_items", headers: headers
    expect(response).to have_http_status(:ok)
  end
end
