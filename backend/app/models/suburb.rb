class Suburb < ApplicationRecord
  STATES = %w[ACT NSW NT QLD SA TAS VIC WA].freeze

  has_many :properties, dependent: :restrict_with_error

  validates :name, :postcode, presence: true
  validates :state, inclusion: { in: STATES }
  validates :name, uniqueness: { scope: %i[state postcode] }
  validates :latitude, numericality: { in: -90..90 }
  validates :longitude, numericality: { in: -180..180 }

  def label = "#{name} #{state} #{postcode}"
end
