class CreateSavedSearches < ActiveRecord::Migration[8.1]
  def change
    create_table :saved_searches do |t|
      t.references :user, null: false, foreign_key: { on_delete: :cascade }, index: false
      t.string :name, null: false
      t.jsonb :filters, null: false, default: {}
      t.timestamps
    end

    add_index :saved_searches, "user_id, lower(name)", unique: true, name: "index_saved_searches_on_user_and_name"
    add_index :saved_searches, %i[user_id created_at], order: { created_at: :desc }
  end
end
