require "rails_helper"

RSpec::Matchers.define_negated_matcher :not_have_broadcasted_to, :have_broadcasted_to

RSpec.describe PropertyChangeBroadcastJob do
  let(:property) { create(:property, price: 900_000) }
  let(:event) { create(:property_event, property:, kind: "price_changed", from_value: "900000", to_value: "850000") }

  it "broadcasts on the public stream" do
    expect { described_class.perform_now([ event.id ]) }
      .to have_broadcasted_to("properties:changes").with { |payload|
        expect(payload["type"]).to eq("property.changed")
        expect(payload.dig("property", "id")).to eq(property.id)
        expect(payload.dig("changes", 0)).to include("kind" => "price_changed", "to_value" => "850000")
      }
  end

  it "notifies each watcher privately and nobody else" do
    first, second = create_list(:watchlist_item, 2, property:).map(&:user)
    bystander = create(:user)

    expect { described_class.perform_now([ event.id ]) }
      .to have_broadcasted_to(WatchlistChannel.broadcasting_for(first)).exactly(:once).with(hash_including("type" => "watchlist.changed"))
      .and have_broadcasted_to(WatchlistChannel.broadcasting_for(second)).exactly(:once)
      .and not_have_broadcasted_to(WatchlistChannel.broadcasting_for(bystander))
  end

  it "does nothing when the events are gone" do
    expect { described_class.perform_now([ 0 ]) }.not_to have_broadcasted_to("properties:changes")
  end
end
