class CreateWatchlistItems < ActiveRecord::Migration[8.1]
  def change
    create_table :watchlist_items do |t|
      t.references :user, null: false, foreign_key: { on_delete: :cascade }, index: false
      t.references :property, null: false, foreign_key: { on_delete: :cascade }, index: true # who to notify when it changes
      t.timestamps
    end

    # One row per user and property; also serves "my watchlist, newest first".
    add_index :watchlist_items, %i[user_id property_id], unique: true
    add_index :watchlist_items, %i[user_id created_at], order: { created_at: :desc }
  end
end
