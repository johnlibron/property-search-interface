require "rails_helper"

RSpec.describe PropertySearch do
  let(:richmond) { create(:suburb, name: "Richmond", state: "VIC", postcode: "3121") }
  let(:chatswood) { create(:suburb, name: "Chatswood", state: "NSW", postcode: "2067") }

  # Wraps .new so keyword-style calls (search(limit: 1)) pass a params hash, not kwargs.
  def search(params = {}) = described_class.new(params)
  def ids(params) = search(params).page.records.map(&:id)

  describe "filters" do
    let!(:cheap_unit) { create(:property, suburb: richmond, property_type: "apartment", price: 450_000, bedrooms: 1, address: "1/5 Swan Street, Richmond VIC 3121") }
    let!(:family_house) { create(:property, suburb: richmond, property_type: "house", price: 1_200_000, bedrooms: 4) }
    let!(:sydney_house) { create(:property, suburb: chatswood, property_type: "house", price: 2_400_000, bedrooms: 5, address: "60 Park Avenue, Chatswood NSW 2067") }
    let!(:land) { create(:property, suburb: richmond, property_type: "land", price: 700_000, bedrooms: nil) }
    let!(:sold) { create(:property, :sold, suburb: richmond, price: 900_000) }

    it "hides sold listings by default" do
      expect(ids({})).to contain_exactly(cheap_unit.id, family_house.id, sydney_house.id, land.id)
    end

    it "includes sold listings when asked" do
      expect(ids(statuses: %w[sold])).to eq([ sold.id ])
    end

    it "filters by a price range, inclusive" do
      expect(ids(min_price: 700_000, max_price: 1_200_000)).to contain_exactly(family_house.id, land.id)
    end

    it "treats bedrooms as 'at least' and never matches listings without bedrooms" do
      expect(ids(min_bedrooms: 4)).to contain_exactly(family_house.id, sydney_house.id)
      expect(ids(max_bedrooms: 1)).to eq([ cheap_unit.id ])
    end

    it "filters by property type as an array or a comma-separated string" do
      expect(ids(property_types: %w[house])).to contain_exactly(family_house.id, sydney_house.id)
      expect(ids(property_types: "apartment,land")).to contain_exactly(cheap_unit.id, land.id)
    end

    it "filters by state and suburb" do
      expect(ids(states: %w[NSW])).to eq([ sydney_house.id ])
      expect(ids(suburb_id: richmond.id)).to contain_exactly(cheap_unit.id, family_house.id, land.id)
    end

    it "matches free text anywhere in the address, case-insensitively" do
      expect(ids(q: "park ave")).to eq([ sydney_house.id ])
      expect(ids(q: "2067")).to eq([ sydney_house.id ])
    end

    it "treats LIKE wildcards in the text as literal characters" do
      expect(ids(q: "%")).to be_empty
    end

    it "combines filters" do
      expect(ids(property_types: %w[house], min_price: 2_000_000, states: %w[NSW])).to eq([ sydney_house.id ])
    end

    it "counts the same filtered set" do
      expect(search(property_types: %w[house]).total).to eq(2)
    end
  end

  describe "sorting and cursor pagination" do
    let!(:listings) do
      Array.new(7) { |i| create(:property, suburb: richmond, price: 500_000 + (i % 3) * 100_000, listed_at: (i % 4).hours.ago) }
    end

    def walk(params)
      seen = []
      cursor = nil
      loop do
        page = search(params.merge(limit: 3, cursor:).compact).page
        seen.concat(page.records)
        cursor = page.next_cursor
        break unless cursor
      end
      seen
    end

    it "pages through every row exactly once, newest first, with tied timestamps" do
      seen = walk({})
      expect(seen.map(&:id)).to match_array(listings.map(&:id))
      expect(seen.map { [ _1.listed_at, _1.id ] }).to eq(seen.map { [ _1.listed_at, _1.id ] }.sort.reverse)
    end

    it "pages by price ascending and descending with duplicate prices" do
      asc = walk(sort: "price_asc")
      desc = walk(sort: "price_desc")
      expect(asc.map(&:id)).to match_array(listings.map(&:id))
      expect(asc.map { [ _1.price, _1.id ] }).to eq(asc.map { [ _1.price, _1.id ] }.sort)
      expect(desc.map { [ _1.price, _1.id ] }).to eq(desc.map { [ _1.price, _1.id ] }.sort.reverse)
    end

    it "returns no cursor on the last page" do
      expect(search(limit: 50).page.next_cursor).to be_nil
    end
  end

  describe "validation" do
    def errors_for(params)
      search(params)
      {}
    rescue ApiError => e
      e.details
    end

    it "reports every invalid field at once" do
      errors = errors_for(min_price: "abc", max_bedrooms: -1, sort: "random", limit: 500, statuses: %w[deleted])
      expect(errors.keys).to contain_exactly("min_price", "max_bedrooms", "sort", "limit", "statuses")
    end

    it "rejects an inverted range" do
      expect(errors_for(min_price: 900, max_price: 100)).to have_key("max_price")
    end

    it "rejects a cursor from another sort" do
      create_list(:property, 2, suburb: richmond)
      cursor = search(limit: 1).page.next_cursor
      expect(errors_for(cursor:, sort: "price_asc")).to have_key("cursor")
    end

    it "rejects a tampered cursor" do
      expect(errors_for(cursor: "not-base64!")).to have_key("cursor")
    end
  end

  it "gives the same cache key for equivalent params" do
    a = search(property_types: "house,apartment", min_price: "100")
    b = search(property_types: %w[apartment house], min_price: 100)
    expect(a.cache_key).to eq(b.cache_key)
  end
end
