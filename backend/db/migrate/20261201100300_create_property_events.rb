# Price and status history. A row is written whenever a listing's price or status
# changes; the realtime layer broadcasts the same change to watchers.
class CreatePropertyEvents < ActiveRecord::Migration[8.1]
  def change
    create_table :property_events do |t|
      t.references :property, null: false, foreign_key: { on_delete: :cascade }, index: false
      t.string :kind, null: false
      t.string :from_value
      t.string :to_value, null: false
      t.datetime :created_at, null: false
    end

    add_index :property_events, %i[property_id created_at], order: { created_at: :desc }
    add_check_constraint :property_events, "kind IN ('price_changed','status_changed')", name: "property_events_kind_valid"
  end
end
