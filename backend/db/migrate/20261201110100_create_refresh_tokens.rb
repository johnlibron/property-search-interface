# Refresh tokens are stored hashed. Each login starts a "family"; every refresh
# revokes the presented token and issues the next one in the same family. If a
# revoked token is presented again (stolen and replayed), the whole family is revoked.
class CreateRefreshTokens < ActiveRecord::Migration[8.1]
  def change
    create_table :refresh_tokens do |t|
      t.references :user, null: false, foreign_key: { on_delete: :cascade }
      t.string :token_digest, null: false
      t.uuid :family_id, null: false
      t.datetime :expires_at, null: false
      t.datetime :revoked_at
      t.string :user_agent
      t.datetime :created_at, null: false
    end

    add_index :refresh_tokens, :token_digest, unique: true
    add_index :refresh_tokens, :family_id
  end
end
