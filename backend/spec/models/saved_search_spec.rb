require "rails_helper"

RSpec.describe SavedSearch do
  subject { build(:saved_search) }

  it { is_expected.to belong_to(:user) }
  it { is_expected.to validate_presence_of(:name) }
  it { is_expected.to validate_length_of(:name).is_at_most(80) }

  it "keeps only search filters, dropping paging and unknown keys" do
    search = create(:saved_search, filters: { "min_price" => "500000", "cursor" => "abc", "limit" => 5, "hack" => 1, "q" => "" })
    expect(search.filters).to eq("min_price" => "500000")
  end

  it "rejects filters the search would reject" do
    search = build(:saved_search, filters: { "min_price" => "lots", "property_types" => %w[castle] })
    expect(search).not_to be_valid
    expect(search.errors[:filters]).to include("min_price must be a whole number", "property_types contains unknown values: castle")
  end

  it "requires unique names per user, ignoring case" do
    existing = create(:saved_search, name: "Family homes")
    expect(build(:saved_search, user: existing.user, name: "family HOMES")).not_to be_valid
    expect(build(:saved_search, name: "family homes")).to be_valid
  end

  it "caps saved searches per user" do
    stub_const("SavedSearch::MAX_PER_USER", 1)
    existing = create(:saved_search)
    expect(build(:saved_search, user: existing.user)).not_to be_valid
  end
end
