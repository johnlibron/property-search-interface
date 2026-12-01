class Property < ApplicationRecord
  include TracksMarketChanges

  PROPERTY_TYPES = %w[house apartment townhouse land acreage rural retail office industrial].freeze
  DIVISIONS = %w[residential commercial rural].freeze

  enum :property_type, PROPERTY_TYPES.index_by(&:itself), validate: true
  enum :status, { active: "active", under_offer: "under_offer", sold: "sold" }, default: :active, validate: true

  belongs_to :suburb
  has_many :events, -> { order(created_at: :desc) }, class_name: "PropertyEvent", inverse_of: :property, dependent: :delete_all
  has_many :watchlist_items, dependent: :delete_all
  has_many :watchers, through: :watchlist_items, source: :user

  validates :address, :listed_at, presence: true
  validates :division, inclusion: { in: DIVISIONS }
  validates :price, numericality: { only_integer: true, greater_than: 0 }
  validates :bedrooms, :bathrooms, :car_spaces, numericality: { only_integer: true, greater_than_or_equal_to: 0 }, allow_nil: true
  validates :latitude, numericality: { in: -90..90 }
  validates :longitude, numericality: { in: -180..180 }

  after_commit { SearchCacheVersion.bump! }
end
