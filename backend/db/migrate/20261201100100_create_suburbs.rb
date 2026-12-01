class CreateSuburbs < ActiveRecord::Migration[8.1]
  def change
    create_table :suburbs do |t|
      t.string :name, null: false
      t.string :state, null: false, limit: 3
      t.string :postcode, null: false, limit: 4
      t.string :lga
      t.decimal :latitude, precision: 9, scale: 6, null: false
      t.decimal :longitude, precision: 9, scale: 6, null: false
      t.timestamps
    end

    add_index :suburbs, %i[name state postcode], unique: true
    add_index :suburbs, :state
    add_check_constraint :suburbs, "state IN ('ACT','NSW','NT','QLD','SA','TAS','VIC','WA')", name: "suburbs_state_valid"
  end
end
