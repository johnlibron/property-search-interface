class WatchlistItem < ApplicationRecord
  MAX_PER_USER = 500

  belongs_to :user
  belongs_to :property

  validates :property_id, uniqueness: { scope: :user_id }
  validate :within_limit, on: :create

  private

  def within_limit
    return unless user && user.watchlist_items.count >= MAX_PER_USER

    errors.add(:base, "Watchlist is full (#{MAX_PER_USER} properties)")
  end
end
