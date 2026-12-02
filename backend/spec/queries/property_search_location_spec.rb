require "rails_helper"

RSpec.describe PropertySearch, "location" do
  def search(params = {}) = described_class.new(params)

  let(:box_hill) { create(:suburb, name: "Box Hill", state: "VIC", postcode: "3128", latitude: -37.8189, longitude: 145.1225) }
  # ~1 km and ~4 km east of Box Hill's centre, and Geelong ~80 km away
  let!(:near) { create(:property, suburb: box_hill, latitude: -37.8189, longitude: 145.1339) }
  let!(:mid) { create(:property, suburb: box_hill, latitude: -37.8189, longitude: 145.1680) }
  let!(:far) { create(:property, latitude: -38.1499, longitude: 144.3617) }

  it "finds listings within a radius of a point, with their distance" do
    rows = search(near_lat: -37.8189, near_lng: 145.1225, radius_km: 2).page.records
    expect(rows).to eq([ near ])
    expect(rows.first.distance_m).to be_within(100).of(1_000)
  end

  it "widens with the radius" do
    expect(search(near_lat: -37.8189, near_lng: 145.1225, radius_km: 5).page.records).to contain_exactly(near, mid)
  end

  it "searches around a suburb's centre" do
    expect(search(near_suburb_id: box_hill.id, radius_km: 5).page.records).to contain_exactly(near, mid)
  end

  it "searches around several suburbs at once, with the distance to the nearest" do
    geelong = create(:suburb, name: "Geelong", state: "VIC", postcode: "3220", latitude: -38.1499, longitude: 144.3517)
    rows = search(near_suburb_ids: [ box_hill.id, geelong.id ], radius_km: 2).page.records
    expect(rows).to contain_exactly(near, far)
    expect(rows.find { _1 == far }.distance_m).to be_within(100).of(880)
    expect(search(near_suburb_ids: "#{geelong.id},#{box_hill.id}", radius_km: 2).total).to eq(2)
  end

  it "gives the same cache key whatever order the suburbs come in" do
    other = create(:suburb)
    expect(search(near_suburb_ids: "#{box_hill.id},#{other.id}").cache_key).to eq(search(near_suburb_ids: "#{other.id},#{box_hill.id}").cache_key)
  end

  it "defaults to 10 km" do
    expect(search(near_suburb_id: box_hill.id).page.records).to contain_exactly(near, mid)
  end

  it "counts with the location filter applied" do
    expect(search(near_suburb_id: box_hill.id, radius_km: 2).total).to eq(1)
  end

  it "combines with other filters and cursors" do
    first = search(near_suburb_id: box_hill.id, radius_km: 5, limit: 1).page
    second = search(near_suburb_id: box_hill.id, radius_km: 5, limit: 1, cursor: first.next_cursor).page
    expect(first.records + second.records).to contain_exactly(near, mid)
  end

  it "validates the inputs" do
    expect { search(near_lat: -37.8) }.to raise_error(ApiError) { expect(_1.details).to have_key("near_lat") }
    expect { search(near_lat: 100, near_lng: 0) }.to raise_error(ApiError) { expect(_1.details).to have_key("near_lat") }
    expect { search(near_suburb_id: 0) }.to raise_error(ApiError) { expect(_1.details).to have_key("near_suburb_id") }
    expect { search(near_suburb_id: box_hill.id, radius_km: 101) }.to raise_error(ApiError) { expect(_1.details).to have_key("radius_km") }
    expect { search(near_suburb_ids: "#{box_hill.id},abc") }.to raise_error(ApiError) { expect(_1.details["near_suburb_ids"]).to eq([ "must be whole numbers" ]) }
    expect { search(near_suburb_ids: (1..11).to_a) }.to raise_error(ApiError) { expect(_1.details["near_suburb_ids"]).to eq([ "can list up to 10 suburbs" ]) }
    expect { search(near_suburb_ids: [ box_hill.id, 0 ]) }.to raise_error(ApiError) { expect(_1.details["near_suburb_ids"]).to eq([ "contains unknown suburbs: 0" ]) }
  end
end
