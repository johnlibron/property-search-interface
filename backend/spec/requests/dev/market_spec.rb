require "rails_helper"

RSpec.describe "POST /dev/market/tick" do
  include ActiveJob::TestHelper

  it "applies the requested change and queues the broadcast" do
    property = create(:property, status: "active")

    expect { post "/dev/market/tick", params: { property_id: property.id, kind: "sold" }, as: :json }
      .to have_enqueued_job(PropertyChangeBroadcastJob)

    expect(response).to have_http_status(:ok)
    expect(json.dig("data", "status")).to eq("sold")
  end

  it "rejects an unknown change" do
    property = create(:property)
    post "/dev/market/tick", params: { property_id: property.id, kind: "demolish" }, as: :json
    expect(response).to have_http_status(:unprocessable_content)
  end
end
