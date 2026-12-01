require "rails_helper"

RSpec.describe Market::Simulator do
  subject(:simulator) { described_class.new(random: Random.new(1)) }

  let(:property) { create(:property, price: 1_000_000, status: "active") }

  it "drops the price by 2-8%, rounded to $1,000" do
    simulator.tick(property:, kind: "price_drop")
    expect(property.reload.price).to be_between(920_000, 980_000)
    expect(property.price % 1000).to eq(0)
  end

  it "marks a listing under offer and then sold" do
    simulator.tick(property:, kind: "under_offer")
    expect(property.reload).to be_under_offer
    simulator.tick(property:, kind: "sold")
    expect(property.reload).to be_sold
  end

  it "picks a random visible listing when none is given" do
    create(:property, :sold)
    property
    expect(simulator.tick).to eq(property)
  end

  it "rejects unknown changes" do
    expect { simulator.tick(property:, kind: "demolish") }.to raise_error(ArgumentError)
  end
end
