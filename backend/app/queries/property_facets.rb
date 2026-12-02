# Options for the filter UI: types with counts, price and bedroom bounds, states
# and suburbs. Counts cover listings visible by default (active + under offer).
# Cached in Redis until any listing changes (see SearchCacheVersion).
class PropertyFacets
  def self.call
    Rails.cache.fetch([ "properties/facets", SearchCacheVersion.current ]) { new.build }
  end

  def build
    visible = Property.where(status: PropertySearch::DEFAULT_STATUSES)
    price_min, price_max, bedrooms_max = visible.pick(Arel.sql("MIN(price)"), Arel.sql("MAX(price)"), Arel.sql("MAX(bedrooms)"))
    suburb_counts = visible.group(:suburb_id).count
    type_counts = visible.group(:property_type).count

    {
      property_types: Property::PROPERTY_TYPES.map { { value: _1, count: type_counts.fetch(_1, 0) } },
      statuses: Property.statuses.values,
      price: { min: price_min, max: price_max },
      bedrooms: { max: bedrooms_max },
      suburbs: Suburb.order(:state, :name).map { { id: _1.id, name: _1.name, state: _1.state, postcode: _1.postcode, count: suburb_counts.fetch(_1.id, 0) } },
      sorts: PropertySearch::SORTS.keys
    }
  end
end
