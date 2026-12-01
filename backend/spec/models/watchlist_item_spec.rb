require "rails_helper"

RSpec.describe WatchlistItem do
  subject { build(:watchlist_item) }

  it { is_expected.to belong_to(:user) }
  it { is_expected.to belong_to(:property) }
  it { is_expected.to validate_uniqueness_of(:property_id).scoped_to(:user_id) }

  it "caps the watchlist size" do
    user = create(:user)
    stub_const("WatchlistItem::MAX_PER_USER", 2)
    create_list(:watchlist_item, 2, user:)

    item = build(:watchlist_item, user:)
    expect(item).not_to be_valid
    expect(item.errors[:base].first).to include("full")
  end

  it "is removed with its user or property" do
    item = create(:watchlist_item)
    expect { item.property.destroy! }.to change(described_class, :count).by(-1)
  end
end
