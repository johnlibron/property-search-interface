require "rails_helper"

RSpec.describe "Saved searches API" do
  let(:user) { create(:user) }
  let(:headers) { auth_headers(user) }

  it "creates, lists, renames and deletes a saved search" do
    post "/api/v1/saved_searches", headers:, as: :json,
      params: { saved_search: { name: "Houses near Box Hill", filters: { property_types: %w[house], near_suburb_ids: create_list(:suburb, 2).map(&:id), radius_km: 5 } } }
    expect(response).to have_http_status(:created)
    id = json.dig("data", "id")
    expect(json.dig("data", "filters")).to include("property_types" => %w[house], "radius_km" => 5)
    expect(json.dig("data", "filters", "near_suburb_ids").size).to eq(2)

    get "/api/v1/saved_searches", headers: headers
    expect(json["data"].pluck("name")).to eq([ "Houses near Box Hill" ])

    patch "/api/v1/saved_searches/#{id}", headers:, as: :json, params: { saved_search: { name: "Box Hill houses" } }
    expect(json.dig("data", "name")).to eq("Box Hill houses")

    delete "/api/v1/saved_searches/#{id}", headers: headers
    expect(response).to have_http_status(:no_content)
    expect(user.saved_searches).to be_empty
  end

  it "returns validation errors for bad filters" do
    post "/api/v1/saved_searches", headers:, as: :json, params: { saved_search: { name: "Bad", filters: { sort: "random" } } }
    expect(response).to have_http_status(:unprocessable_content)
    expect(json.dig("error", "details", "filters").first).to start_with("Filters sort must be one of")
  end

  it "hides other users' searches" do
    other = create(:saved_search)
    get "/api/v1/saved_searches", headers: headers
    expect(json["data"]).to be_empty

    delete "/api/v1/saved_searches/#{other.id}", headers: headers
    expect(response).to have_http_status(:not_found)
    expect(SavedSearch.exists?(other.id)).to be(true)
  end

  it "requires authentication" do
    get "/api/v1/saved_searches"
    expect(response).to have_http_status(:unauthorized)
  end
end
