require "rails_helper"

RSpec.describe PropertyEvent do
  it { is_expected.to belong_to(:property) }
  it { is_expected.to validate_presence_of(:to_value) }

  it "orders a property's events newest first" do
    property = create(:property)
    older = create(:property_event, property:, created_at: 2.days.ago)
    newer = create(:property_event, property:, created_at: 1.hour.ago)
    expect(property.events).to eq([ newer, older ])
  end
end
