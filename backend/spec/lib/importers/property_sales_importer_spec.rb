require "rails_helper"

RSpec.describe Importers::PropertySalesImporter do
  subject(:importer) do
    described_class.new(
      sales_path: file_fixture("sales_sample.json"),
      suburbs_path: Rails.root.join("db/seeds/suburbs.csv"),
      now: Time.zone.parse("2026-12-01 12:00"),
      logger: Logger.new(nil)
    )
  end

  it "imports valid rows and skips bad ones without stopping the batch" do
    result = importer.call

    expect(result.total).to eq(4)
    expect(result.imported).to eq(2)
    expect(result.failures.map { _1[:source_id] }).to contain_exactly(3, 4)
    expect(result.failures.find { _1[:source_id] == 3 }[:error]).to include("no centroid")
    expect(result.failures.find { _1[:source_id] == 4 }[:error]).to include("Price")
    expect(result).not_to be_ok
  end

  it "maps the sale record onto a listing" do
    importer.call
    house = Property.find_by!(source_id: 1)

    expect(house).to have_attributes(
      property_type: "house", division: "residential", category: "Detached House",
      sale_method: "private_treaty", price: 2_379_000, bedrooms: 3
    )
    expect(house.suburb).to have_attributes(name: "Chatswood", state: "NSW", lga: "Willoughby")
    expect(house.latitude).to be_within(0.02).of(-33.7969)
  end

  it "keeps type-specific fields in details and leaves residential fields empty for commercial" do
    importer.call
    shop = Property.find_by!(source_id: 2)

    expect(shop.bedrooms).to be_nil
    expect(shop.details).to include("lettable_area" => 180, "passing_yield" => 5.4)
  end

  it "is idempotent and deterministic" do
    importer.call
    snapshot = Property.order(:source_id).pluck(:source_id, :status, :latitude, :listed_at)

    expect { importer.call }.not_to change(Property, :count)
    expect(Property.order(:source_id).pluck(:source_id, :status, :latitude, :listed_at)).to eq(snapshot)
  end
end
