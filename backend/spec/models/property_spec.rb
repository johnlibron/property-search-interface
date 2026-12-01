require "rails_helper"

RSpec.describe Property do
  subject { build(:property) }

  it { is_expected.to belong_to(:suburb) }
  it { is_expected.to have_many(:events).class_name("PropertyEvent").dependent(:delete_all) }
  it { is_expected.to validate_presence_of(:address) }
  it { is_expected.to validate_numericality_of(:price).only_integer.is_greater_than(0) }
  it { is_expected.to validate_inclusion_of(:division).in_array(Property::DIVISIONS) }
  it { is_expected.to allow_value(nil).for(:bedrooms) }

  it "rejects an unknown property type with a validation error, not an exception" do
    property = build(:property, property_type: "castle")
    expect(property).not_to be_valid
    expect(property.errors[:property_type]).to be_present
  end

  it "defaults to active" do
    expect(described_class.new.status).to eq("active")
  end

  it "is backed by database constraints, not only validations" do
    property = create(:property)
    expect { property.update_columns(price: 0) }.to raise_error(ActiveRecord::StatementInvalid, /properties_price_positive/)
  end
end
