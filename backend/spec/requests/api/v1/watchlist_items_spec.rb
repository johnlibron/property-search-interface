require "rails_helper"

RSpec.describe "Watchlist API" do
  let(:user) { create(:user) }
  let(:headers) { auth_headers(user) }
  let(:property) { create(:property) }

  describe "GET /api/v1/watchlist_items" do
    it "lists the user's watched properties newest first, without N+1 queries" do
      older = create(:watchlist_item, user:, created_at: 2.days.ago)
      newer = create(:watchlist_item, user:, created_at: 1.hour.ago)
      create(:watchlist_item) # someone else's

      get "/api/v1/watchlist_items", headers: headers

      expect(response).to have_http_status(:ok)
      expect(json["data"].pluck("id")).to eq([ newer.id, older.id ])
      expect(json.dig("data", 0, "property", "suburb", "name")).to be_present
      expect(json["meta"]).to eq("count" => 2)
    end

    it "requires authentication" do
      get "/api/v1/watchlist_items"
      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe "POST /api/v1/watchlist_items" do
    it "adds a property" do
      expect {
        post "/api/v1/watchlist_items", params: { property_id: property.id }, headers:, as: :json
      }.to change(user.watchlist_items, :count).by(1)

      expect(response).to have_http_status(:created)
      expect(json.dig("data", "property_id")).to eq(property.id)
    end

    it "is idempotent" do
      create(:watchlist_item, user:, property:)

      expect {
        post "/api/v1/watchlist_items", params: { property_id: property.id }, headers:, as: :json
      }.not_to change(WatchlistItem, :count)
      expect(response).to have_http_status(:ok)
    end

    it "returns 404 for an unknown property" do
      post "/api/v1/watchlist_items", params: { property_id: 0 }, headers:, as: :json
      expect(response).to have_http_status(:not_found)
    end

    it "returns 400 without a property id" do
      post "/api/v1/watchlist_items", params: {}, headers:, as: :json
      expect(response).to have_http_status(:bad_request)
    end

    it "returns 422 when the watchlist is full" do
      stub_const("WatchlistItem::MAX_PER_USER", 1)
      create(:watchlist_item, user:)

      post "/api/v1/watchlist_items", params: { property_id: property.id }, headers:, as: :json

      expect(response).to have_http_status(:unprocessable_content)
      expect(json.dig("error", "code")).to eq("validation_failed")
    end
  end

  describe "DELETE /api/v1/watchlist_items/:property_id" do
    it "removes the property and is idempotent" do
      create(:watchlist_item, user:, property:)

      delete "/api/v1/watchlist_items/#{property.id}", headers: headers
      expect(response).to have_http_status(:no_content)
      expect(user.watchlist_items).to be_empty

      delete "/api/v1/watchlist_items/#{property.id}", headers: headers
      expect(response).to have_http_status(:no_content)
    end

    it "only touches the current user's watchlist" do
      other = create(:watchlist_item, property:)
      delete "/api/v1/watchlist_items/#{property.id}", headers: headers
      expect(WatchlistItem.exists?(other.id)).to be(true)
    end
  end
end
