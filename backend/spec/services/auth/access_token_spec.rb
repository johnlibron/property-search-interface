require "rails_helper"

RSpec.describe Auth::AccessToken do
  let(:user) { create(:user) }

  it "round-trips the user id" do
    expect(described_class.decode!(described_class.encode(user))).to eq(user.id)
  end

  it "rejects an expired token" do
    token = described_class.encode(user, now: 16.minutes.ago)
    expect { described_class.decode!(token) }.to raise_error(ApiError::Unauthorized) { expect(_1.code).to eq("token_expired") }
  end

  it "rejects a token signed with another secret" do
    token = JWT.encode({ sub: user.id, exp: 5.minutes.from_now.to_i, typ: "access" }, "not-the-secret", "HS256")
    expect { described_class.decode!(token) }.to raise_error(ApiError::Unauthorized) { expect(_1.code).to eq("token_invalid") }
  end

  it "rejects a token that isn't an access token" do
    token = JWT.encode({ sub: user.id, exp: 5.minutes.from_now.to_i, typ: "refresh" }, described_class.secret, "HS256")
    expect { described_class.decode!(token) }.to raise_error(ApiError::Unauthorized) { expect(_1.code).to eq("token_invalid") }
  end

  it "rejects the 'none' algorithm" do
    token = JWT.encode({ sub: user.id, exp: 5.minutes.from_now.to_i, typ: "access" }, nil, "none")
    expect { described_class.decode!(token) }.to raise_error(ApiError::Unauthorized)
  end
end
