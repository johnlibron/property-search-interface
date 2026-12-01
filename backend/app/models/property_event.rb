# One row per price or status change on a property.
class PropertyEvent < ApplicationRecord
  enum :kind, { price_changed: "price_changed", status_changed: "status_changed" }, validate: true

  belongs_to :property, inverse_of: :events

  validates :to_value, presence: true
end
