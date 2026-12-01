require "rails_helper"

RSpec.describe Suburb do
  subject { build(:suburb) }

  it { is_expected.to have_many(:properties) }
  it { is_expected.to validate_inclusion_of(:state).in_array(Suburb::STATES) }
  it { is_expected.to validate_uniqueness_of(:name).scoped_to(:state, :postcode) }

  it "formats a label" do
    expect(build(:suburb, name: "Richmond", state: "VIC", postcode: "3121").label).to eq("Richmond VIC 3121")
  end
end
