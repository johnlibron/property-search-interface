class CreateProperties < ActiveRecord::Migration[8.1]
  PROPERTY_TYPES = %w[house apartment townhouse land acreage rural retail office industrial].freeze
  STATUSES = %w[active under_offer sold].freeze

  def change
    create_table :properties do |t|
      t.references :suburb, null: false, foreign_key: true, index: true
      t.integer :source_id, null: false # id in the seed file, keeps imports idempotent

      t.string :address, null: false
      t.string :street_number
      t.string :street_name
      t.string :street_suffix

      t.string :property_type, null: false
      t.string :category # finer type, e.g. "Prestige House", "Warehouse"
      t.string :division, null: false # residential / commercial / rural
      t.string :status, null: false, default: "active"
      t.string :sale_method

      t.bigint :price, null: false # whole AUD
      t.integer :bedrooms, limit: 2
      t.integer :bathrooms, limit: 2
      t.integer :car_spaces, limit: 2
      t.integer :land_area_sqm
      t.integer :year_built, limit: 2

      t.decimal :latitude, precision: 9, scale: 6, null: false
      t.decimal :longitude, precision: 9, scale: 6, null: false

      t.jsonb :details, null: false, default: {} # type-specific extras (yield, lettable area, ...)

      t.datetime :listed_at, null: false
      t.datetime :sold_at
      t.timestamps
    end

    add_index :properties, :source_id, unique: true

    # Default sort (newest first) and its keyset cursor: ORDER BY listed_at DESC, id DESC
    add_index :properties, %i[status listed_at id], order: { listed_at: :desc, id: :desc },
      name: "index_properties_on_status_and_listed_at"
    # Price sorts and price-range filters with their keyset cursor
    add_index :properties, %i[status price id], name: "index_properties_on_status_and_price"
    # Most common filter combination: type + status + price range
    add_index :properties, %i[property_type status price], name: "index_properties_on_type_status_price"
    # Bedroom filter ("at least N"); nulls (land, commercial) never match, so leave them out
    add_index :properties, %i[bedrooms status], where: "bedrooms IS NOT NULL",
      name: "index_properties_on_bedrooms_and_status"
    # Free-text search on the full address (street, suburb, state, postcode) with ILIKE
    add_index :properties, :address, using: :gin, opclass: :gin_trgm_ops,
      name: "index_properties_on_address_trgm"
    # Radius search: earth_box(ll_to_earth(...)) @> ll_to_earth(latitude, longitude)
    add_index :properties, "ll_to_earth(latitude::float8, longitude::float8)", using: :gist,
      name: "index_properties_on_location"

    add_check_constraint :properties, "property_type IN (#{PROPERTY_TYPES.map { "'#{_1}'" }.join(',')})",
      name: "properties_property_type_valid"
    add_check_constraint :properties, "status IN (#{STATUSES.map { "'#{_1}'" }.join(',')})",
      name: "properties_status_valid"
    add_check_constraint :properties, "price > 0", name: "properties_price_positive"
    add_check_constraint :properties, "bedrooms IS NULL OR bedrooms >= 0", name: "properties_bedrooms_non_negative"
    add_check_constraint :properties, "latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180",
      name: "properties_coordinates_valid"
  end
end
