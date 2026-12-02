require "rails_helper"

RSpec.describe Auth::AccessToken do
  include AuthHelpers

  let(:user) { create(:user) }

  it "round-trips the user and session ids" do
    claims = described_class.decode!(described_class.encode(user, session_id: "family-1"))
    expect(claims).to have_attributes(user_id: user.id, session_id: "family-1")
  end

  it "rejects an expired token" do
    token = described_class.encode(user, session_id: "family-1", now: 16.minutes.ago)
    expect { described_class.decode!(token) }.to raise_error(ApiError::Unauthorized) { expect(_1.code).to eq("token_expired") }
  end

  it "rejects a token signed with another secret" do
    token = JWT.encode({ sub: user.id, sid: "family-1", exp: 5.minutes.from_now.to_i, typ: "access" }, "not-the-secret", "HS256")
    expect { described_class.decode!(token) }.to raise_error(ApiError::Unauthorized) { expect(_1.code).to eq("token_invalid") }
  end

  it "rejects a token that isn't an access token" do
    token = JWT.encode({ sub: user.id, sid: "family-1", exp: 5.minutes.from_now.to_i, typ: "refresh" }, described_class.secret, "HS256")
    expect { described_class.decode!(token) }.to raise_error(ApiError::Unauthorized) { expect(_1.code).to eq("token_invalid") }
  end

  it "rejects a token without a session id" do
    token = JWT.encode({ sub: user.id, exp: 5.minutes.from_now.to_i, typ: "access" }, described_class.secret, "HS256")
    expect { described_class.decode!(token) }.to raise_error(ApiError::Unauthorized) { expect(_1.code).to eq("token_invalid") }
  end

  it "rejects the 'none' algorithm" do
    token = JWT.encode({ sub: user.id, sid: "family-1", exp: 5.minutes.from_now.to_i, typ: "access" }, nil, "none")
    expect { described_class.decode!(token) }.to raise_error(ApiError::Unauthorized)
  end

  describe ".authenticate!" do
    it "returns the user while the sign-in is active" do
      expect(described_class.authenticate!(access_token_for(user))).to eq(user)
    end

    it "stays valid after the refresh token rotates" do
      session = Auth::SessionIssuer.new.start(user)
      Auth::SessionIssuer.new.rotate(session.refresh_token)
      expect(described_class.authenticate!(session.access_token)).to eq(user)
    end

    it "rejects the token once that sign-in has logged out" do
      session = Auth::SessionIssuer.new.start(user)
      Auth::SessionIssuer.new.stop(session.refresh_token)
      expect { described_class.authenticate!(session.access_token) }
        .to raise_error(ApiError::Unauthorized) { expect(_1.code).to eq("session_ended") }
    end

    it "keeps other sign-ins of the same user working" do
      other = access_token_for(user)
      session = Auth::SessionIssuer.new.start(user)
      Auth::SessionIssuer.new.stop(session.refresh_token)
      expect(described_class.authenticate!(other)).to eq(user)
    end
  end
end
