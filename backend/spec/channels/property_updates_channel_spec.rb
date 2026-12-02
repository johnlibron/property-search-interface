require "rails_helper"

RSpec.describe PropertyUpdatesChannel, type: :channel do
  it "streams public changes, signed in or not" do
    stub_connection current_user: nil
    subscribe

    expect(subscription).to be_confirmed
    expect(subscription).to have_stream_from("properties:changes")
  end
end
