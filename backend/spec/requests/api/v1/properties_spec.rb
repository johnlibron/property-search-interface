require "rails_helper"

RSpec.describe "Properties API" do
  let(:suburb) { create(:suburb, name: "Richmond", state: "VIC", postcode: "3121") }

  describe "GET /api/v1/properties" do
    # Separate suburbs, so a missing eager load would issue different queries
    # per row and Prosopite would flag it.
    before { create_list(:property, 4) && create(:property, suburb:) }

    it "returns a page of listings with their suburb, without N+1 queries" do
      get "/api/v1/properties", params: { limit: 3 }

      expect(response).to have_http_status(:ok)
      expect(json["data"].size).to eq(3)
      expect(json["data"].first["suburb"]).to include("name", "state", "postcode")
      expect(json["meta"]).to include("limit" => 3, "sort" => "newest", "total" => 5)
      expect(json["meta"]["next_cursor"]).to be_present
    end

    it "follows the cursor to the next page and leaves total out" do
      get "/api/v1/properties", params: { limit: 3 }
      first_ids = json["data"].pluck("id")

      get "/api/v1/properties", params: { limit: 3, cursor: json["meta"]["next_cursor"] }

      expect(json["data"].pluck("id")).not_to include(*first_ids)
      expect(json["data"].size).to eq(2)
      expect(json["meta"]["next_cursor"]).to be_nil
      expect(json["meta"]).not_to have_key("total")
    end

    it "accepts array-style filter params" do
      create(:property, suburb:, property_type: "townhouse")
      get "/api/v1/properties", params: { property_types: %w[townhouse] }
      expect(json["data"].pluck("property_type")).to eq(%w[townhouse])
    end

    it "answers 422 with details for invalid filters" do
      get "/api/v1/properties", params: { min_price: "lots" }

      expect(response).to have_http_status(:unprocessable_content)
      expect(json.dig("error", "details", "min_price")).to eq([ "must be a whole number" ])
    end

    context "with HTTP caching" do
      before { Rails.cache = ActiveSupport::Cache::MemoryStore.new }
      after { Rails.cache = ActiveSupport::Cache::NullStore.new }

      it "returns 304 when nothing changed" do
        get "/api/v1/properties"
        etag = response.headers["ETag"]

        get "/api/v1/properties", headers: { "If-None-Match" => etag }
        expect(response).to have_http_status(:not_modified)
      end

      it "returns fresh data after any listing changes" do
        get "/api/v1/properties"
        etag = response.headers["ETag"]
        Property.first.update!(price: 123_456)

        get "/api/v1/properties", headers: { "If-None-Match" => etag }
        expect(response).to have_http_status(:ok)
      end
    end
  end

  describe "GET /api/v1/properties/:id" do
    it "returns the listing with details and recent price history" do
      property = create(:property, suburb:, details: { "sale_type" => "Normal Sale" })
      create(:property_event, property:, from_value: "900000", to_value: "850000")

      get "/api/v1/properties/#{property.id}"

      expect(response).to have_http_status(:ok)
      expect(json["data"]).to include("id" => property.id, "details" => { "sale_type" => "Normal Sale" })
      expect(json.dig("data", "events", 0)).to include("kind" => "price_changed", "to_value" => "850000")
    end

    it "returns 404 for an unknown id" do
      get "/api/v1/properties/0"
      expect(response).to have_http_status(:not_found)
      expect(json.dig("error", "code")).to eq("not_found")
    end
  end

  describe "GET /api/v1/properties/facets" do
    it "returns filter options with counts for visible listings" do
      create(:property, suburb:, property_type: "house", price: 500_000, bedrooms: 2)
      create(:property, suburb:, property_type: "house", price: 900_000, bedrooms: 4)
      create(:property, :sold, suburb:, property_type: "apartment", price: 5_000_000)

      get "/api/v1/properties/facets"

      data = json["data"]
      expect(data["property_types"]).to include({ "value" => "house", "count" => 2 }, { "value" => "apartment", "count" => 0 })
      expect(data["price"]).to eq("min" => 500_000, "max" => 900_000)
      expect(data["bedrooms"]).to eq("max" => 4)
      expect(data["suburbs"]).to contain_exactly(include("name" => "Richmond", "count" => 2))
    end
  end

  describe "GET /api/v1/properties/type_counts" do
    before do
      create(:property, suburb:, property_type: "house", price: 500_000)
      create(:property, suburb:, property_type: "house", price: 900_000)
      create(:property, suburb:, property_type: "land", price: 300_000)
      create(:property, :sold, suburb:, property_type: "land", price: 400_000)
    end

    let(:counts) { json["data"].to_h { [ _1["value"], _1["count"] ] } }

    it "counts every type of visible listing without filters" do
      get "/api/v1/properties/type_counts"

      expect(counts).to include("house" => 2, "land" => 1, "apartment" => 0)
      expect(counts.keys).to eq(Property::PROPERTY_TYPES)
    end

    it "follows the other filters but not the type filter itself" do
      get "/api/v1/properties/type_counts", params: { max_price: 600_000, property_types: "house", statuses: "active,sold" }

      expect(counts).to include("house" => 1, "land" => 2)
    end

    it "rejects invalid filters like the search does" do
      get "/api/v1/properties/type_counts", params: { min_price: "lots" }

      expect(response).to have_http_status(:unprocessable_content)
      expect(json.dig("error", "code")).to eq("invalid_search")
    end
  end
end

RSpec.describe "Properties API location search" do
  it "returns distance_km only on location searches" do
    suburb = create(:suburb, latitude: -37.8189, longitude: 145.1225)
    create(:property, suburb:, latitude: -37.8189, longitude: 145.1339)

    get "/api/v1/properties", params: { near_suburb_id: suburb.id, radius_km: 5 }
    expect(json.dig("data", 0, "distance_km")).to eq(1.0)

    get "/api/v1/properties"
    expect(json.dig("data", 0)).not_to have_key("distance_km")
  end

  it "searches near several suburbs, as a comma list or an array" do
    box_hill = create(:suburb, latitude: -37.8189, longitude: 145.1225)
    geelong = create(:suburb, latitude: -38.1499, longitude: 144.3517)
    create(:property, suburb: box_hill, latitude: -37.8189, longitude: 145.1339)
    create(:property, suburb: geelong, latitude: -38.1499, longitude: 144.3617)

    get "/api/v1/properties", params: { near_suburb_ids: "#{box_hill.id},#{geelong.id}", radius_km: 2 }
    expect(json.dig("meta", "total")).to eq(2)
    get "/api/v1/properties", params: { near_suburb_ids: [ geelong.id ], radius_km: 2 }
    expect(json.dig("meta", "total")).to eq(1)
  end
end
