require "rails_helper"

RSpec.describe ApplicationCable::Connection, type: :channel do
  let(:user) { create(:user) }

  it "identifies the user from the token param" do
    connect "/cable", params: { token: Auth::AccessToken.encode(user) }
    expect(connection.current_user).to eq(user)
  end

  it "allows anonymous connections for public channels" do
    connect "/cable"
    expect(connection.current_user).to be_nil
  end

  it "rejects an expired token" do
    expect { connect "/cable", params: { token: Auth::AccessToken.encode(user, now: 1.hour.ago) } }
      .to have_rejected_connection
  end

  it "rejects a token for a user that no longer exists" do
    token = Auth::AccessToken.encode(user)
    user.destroy!
    expect { connect "/cable", params: { token: } }.to have_rejected_connection
  end
end
