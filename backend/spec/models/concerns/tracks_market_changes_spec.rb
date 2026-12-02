require "rails_helper"

RSpec.describe TracksMarketChanges do
  include ActiveJob::TestHelper

  let(:property) { create(:property, price: 900_000, status: "active") }

  it "records a price change and queues one broadcast after commit" do
    property

    expect { property.update!(price: 850_000) }
      .to change(PropertyEvent, :count).by(1)
      .and have_enqueued_job(PropertyChangeBroadcastJob).on_queue("realtime")

    expect(property.events.first).to have_attributes(kind: "price_changed", from_value: "900000", to_value: "850000")
  end

  it "records price and status changed together as two events in one broadcast" do
    property

    expect { property.update!(price: 800_000, status: "sold") }
      .to change(PropertyEvent, :count).by(2)
      .and have_enqueued_job(PropertyChangeBroadcastJob).exactly(:once)
  end

  it "stamps sold_at when a listing sells and clears it if relisted" do
    property.update!(status: "sold")
    expect(property.sold_at).to be_within(1.second).of(Time.current)

    property.update!(status: "active")
    expect(property.sold_at).to be_nil
  end

  it "ignores changes to other fields" do
    property
    expect { property.update!(bedrooms: 5) }.not_to have_enqueued_job(PropertyChangeBroadcastJob)
    expect(PropertyEvent.count).to eq(0)
  end

  it "neither records nor broadcasts a change that rolls back" do
    property
    expect {
      Property.transaction do
        property.update!(price: 1)
        raise ActiveRecord::Rollback
      end
    }.not_to have_enqueued_job(PropertyChangeBroadcastJob)
    expect(PropertyEvent.count).to eq(0)
  end
end
