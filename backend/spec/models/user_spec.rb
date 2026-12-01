require "rails_helper"

RSpec.describe User do
  subject { build(:user) }

  it { is_expected.to have_secure_password }
  it { is_expected.to validate_presence_of(:name) }
  it { is_expected.to validate_length_of(:password).is_at_least(8) }

  it "normalises email" do
    expect(described_class.new(email: "  Mixed@Example.COM ").email).to eq("mixed@example.com")
  end
end
