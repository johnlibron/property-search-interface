class WatchlistItemResource
  include Alba::Resource

  attributes :id, :property_id, :created_at

  one :property, resource: PropertyResource
end
