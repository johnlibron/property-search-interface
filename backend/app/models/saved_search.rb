# A named set of search filters. Filters are checked by the same PropertySearch
# that runs them, so a saved search can always be replayed.
class SavedSearch < ApplicationRecord
  MAX_PER_USER = 50
  # Everything PropertySearch accepts except paging.
  FILTER_KEYS = (
    %w[q sort suburb_id] + PropertySearch::LOCATION_PARAMS + PropertySearch::LIST_FILTERS.keys +
    PropertySearch::RANGES.keys.flat_map { [ "min_#{_1}", "max_#{_1}" ] }
  ).freeze

  belongs_to :user

  normalizes :name, with: ->(name) { name.squish }

  before_validation :normalize_filters
  validates :name, presence: true, length: { maximum: 80 }, uniqueness: { scope: :user_id, case_sensitive: false }
  validate :filters_runnable
  validate :within_limit, on: :create

  private

  def normalize_filters
    self.filters = filters.to_h.stringify_keys.slice(*FILTER_KEYS).compact_blank
  end

  def filters_runnable
    PropertySearch.new(filters)
  rescue ApiError => e
    e.details.each { |field, messages| messages.each { errors.add(:filters, "#{field} #{_1}") } }
  end

  def within_limit
    return unless user && user.saved_searches.count >= MAX_PER_USER

    errors.add(:base, "You can save up to #{MAX_PER_USER} searches")
  end
end
