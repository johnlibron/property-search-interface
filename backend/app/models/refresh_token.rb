class RefreshToken < ApplicationRecord
  TTL = 30.days

  belongs_to :user

  scope :usable, -> { where(revoked_at: nil).where("expires_at > ?", Time.current) }

  # Returns [record, raw_token]. Only the SHA-256 digest is stored.
  def self.issue!(user:, family_id: SecureRandom.uuid, user_agent: nil)
    raw = SecureRandom.urlsafe_base64(48)
    record = create!(user:, family_id:, token_digest: digest(raw), expires_at: TTL.from_now, user_agent: user_agent&.truncate(255))
    [ record, raw ]
  end

  def self.digest(raw) = OpenSSL::Digest::SHA256.hexdigest(raw.to_s)

  def self.find_by_raw(raw) = raw.present? ? find_by(token_digest: digest(raw)) : nil

  def self.revoke_family!(family_id) = where(family_id:, revoked_at: nil).update_all(revoked_at: Time.current)

  def revoked? = revoked_at.present?
  def expired? = expires_at <= Time.current
  def usable? = !revoked? && !expired?
end
