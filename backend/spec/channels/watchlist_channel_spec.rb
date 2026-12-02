require "rails_helper"

RSpec.describe WatchlistChannel, type: :channel do
  it "streams the signed-in user's changes" do
    user = create(:user)
    stub_connection current_user: user
    subscribe

    expect(subscription).to be_confirmed
    expect(subscription).to have_stream_for(user)
  end

  it "rejects anonymous subscribers" do
    stub_connection current_user: nil
    subscribe
    expect(subscription).to be_rejected
  end
end
