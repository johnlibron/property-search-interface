# List view of a listing. PropertyDetailResource adds history and extra fields.
class PropertyResource
  include Alba::Resource

  attributes :id, :address, :property_type, :category, :status, :price,
    :bedrooms, :bathrooms, :car_spaces, :land_area_sqm, :sale_method, :listed_at, :sold_at

  attribute(:latitude) { _1.latitude.to_f }
  attribute(:longitude) { _1.longitude.to_f }

  one :suburb, resource: SuburbResource
end
