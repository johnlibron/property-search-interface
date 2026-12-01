# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_01_140000) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "citext"
  enable_extension "cube"
  enable_extension "earthdistance"
  enable_extension "pg_catalog.plpgsql"
  enable_extension "pg_trgm"

  create_table "properties", force: :cascade do |t|
    t.bigint "suburb_id", null: false
    t.integer "source_id", null: false
    t.string "address", null: false
    t.string "street_number"
    t.string "street_name"
    t.string "street_suffix"
    t.string "property_type", null: false
    t.string "category"
    t.string "division", null: false
    t.string "status", default: "active", null: false
    t.string "sale_method"
    t.bigint "price", null: false
    t.integer "bedrooms", limit: 2
    t.integer "bathrooms", limit: 2
    t.integer "car_spaces", limit: 2
    t.integer "land_area_sqm"
    t.integer "year_built", limit: 2
    t.decimal "latitude", precision: 9, scale: 6, null: false
    t.decimal "longitude", precision: 9, scale: 6, null: false
    t.jsonb "details", default: {}, null: false
    t.datetime "listed_at", null: false
    t.datetime "sold_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "ll_to_earth((latitude)::double precision, (longitude)::double precision)", name: "index_properties_on_location", using: :gist
    t.index ["address"], name: "index_properties_on_address_trgm", opclass: :gin_trgm_ops, using: :gin
    t.index ["bedrooms", "status"], name: "index_properties_on_bedrooms_and_status", where: "(bedrooms IS NOT NULL)"
    t.index ["listed_at", "id"], name: "index_properties_on_listed_at", order: :desc
    t.index ["listed_at", "id"], name: "index_properties_visible_on_listed_at", order: :desc, where: "((status)::text = ANY ((ARRAY['active'::character varying, 'under_offer'::character varying])::text[]))"
    t.index ["price", "id"], name: "index_properties_on_price"
    t.index ["price", "id"], name: "index_properties_visible_on_price", where: "((status)::text = ANY ((ARRAY['active'::character varying, 'under_offer'::character varying])::text[]))"
    t.index ["property_type", "status", "price"], name: "index_properties_on_type_status_price"
    t.index ["source_id"], name: "index_properties_on_source_id", unique: true
    t.index ["suburb_id"], name: "index_properties_on_suburb_id"
    t.check_constraint "bedrooms IS NULL OR bedrooms >= 0", name: "properties_bedrooms_non_negative"
    t.check_constraint "latitude >= '-90'::integer::numeric AND latitude <= 90::numeric AND longitude >= '-180'::integer::numeric AND longitude <= 180::numeric", name: "properties_coordinates_valid"
    t.check_constraint "price > 0", name: "properties_price_positive"
    t.check_constraint "property_type::text = ANY (ARRAY['house'::character varying::text, 'apartment'::character varying::text, 'townhouse'::character varying::text, 'land'::character varying::text, 'acreage'::character varying::text, 'rural'::character varying::text, 'retail'::character varying::text, 'office'::character varying::text, 'industrial'::character varying::text])", name: "properties_property_type_valid"
    t.check_constraint "status::text = ANY (ARRAY['active'::character varying::text, 'under_offer'::character varying::text, 'sold'::character varying::text])", name: "properties_status_valid"
  end

  create_table "property_events", force: :cascade do |t|
    t.bigint "property_id", null: false
    t.string "kind", null: false
    t.string "from_value"
    t.string "to_value", null: false
    t.datetime "created_at", null: false
    t.index ["property_id", "created_at"], name: "index_property_events_on_property_id_and_created_at", order: { created_at: :desc }
    t.check_constraint "kind::text = ANY (ARRAY['price_changed'::character varying::text, 'status_changed'::character varying::text])", name: "property_events_kind_valid"
  end

  create_table "refresh_tokens", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "token_digest", null: false
    t.uuid "family_id", null: false
    t.datetime "expires_at", null: false
    t.datetime "revoked_at"
    t.string "user_agent"
    t.datetime "created_at", null: false
    t.index ["family_id"], name: "index_refresh_tokens_on_family_id"
    t.index ["token_digest"], name: "index_refresh_tokens_on_token_digest", unique: true
    t.index ["user_id"], name: "index_refresh_tokens_on_user_id"
  end

  create_table "saved_searches", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "name", null: false
    t.jsonb "filters", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "user_id, lower((name)::text)", name: "index_saved_searches_on_user_and_name", unique: true
    t.index ["user_id", "created_at"], name: "index_saved_searches_on_user_id_and_created_at", order: { created_at: :desc }
  end

  create_table "suburbs", force: :cascade do |t|
    t.string "name", null: false
    t.string "state", limit: 3, null: false
    t.string "postcode", limit: 4, null: false
    t.string "lga"
    t.decimal "latitude", precision: 9, scale: 6, null: false
    t.decimal "longitude", precision: 9, scale: 6, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["name", "state", "postcode"], name: "index_suburbs_on_name_and_state_and_postcode", unique: true
    t.index ["state"], name: "index_suburbs_on_state"
    t.check_constraint "state::text = ANY (ARRAY['ACT'::character varying::text, 'NSW'::character varying::text, 'NT'::character varying::text, 'QLD'::character varying::text, 'SA'::character varying::text, 'TAS'::character varying::text, 'VIC'::character varying::text, 'WA'::character varying::text])", name: "suburbs_state_valid"
  end

  create_table "users", force: :cascade do |t|
    t.citext "email", null: false
    t.string "password_digest", null: false
    t.string "name", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["email"], name: "index_users_on_email", unique: true
  end

  create_table "watchlist_items", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "property_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["property_id"], name: "index_watchlist_items_on_property_id"
    t.index ["user_id", "created_at"], name: "index_watchlist_items_on_user_id_and_created_at", order: { created_at: :desc }
    t.index ["user_id", "property_id"], name: "index_watchlist_items_on_user_id_and_property_id", unique: true
  end

  add_foreign_key "properties", "suburbs"
  add_foreign_key "property_events", "properties", on_delete: :cascade
  add_foreign_key "refresh_tokens", "users", on_delete: :cascade
  add_foreign_key "saved_searches", "users", on_delete: :cascade
  add_foreign_key "watchlist_items", "properties", on_delete: :cascade
  add_foreign_key "watchlist_items", "users", on_delete: :cascade
end
