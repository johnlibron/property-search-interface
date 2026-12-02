# The original sort indexes led with status: (status, listed_at, id). Search
# filters status IN ('active', 'under_offer'), and an index can't return rows
# in listed_at order across two status values, so Postgres fell back to a
# sequential scan and sort (docs/evidence/query-plans.md, docs/ISSUES.md #23).
#
# Partial indexes over exactly the statuses search shows by default return
# rows already in order, and the keyset cursor walks them directly. Plain
# indexes cover searches that include sold listings.
class UsePartialIndexesForSearchSorts < ActiveRecord::Migration[8.1]
  VISIBLE = "status IN ('active', 'under_offer')".freeze

  def change
    remove_index :properties, %i[status listed_at id], order: { listed_at: :desc, id: :desc },
      name: "index_properties_on_status_and_listed_at"
    remove_index :properties, %i[status price id], name: "index_properties_on_status_and_price"

    add_index :properties, %i[listed_at id], order: { listed_at: :desc, id: :desc }, where: VISIBLE,
      name: "index_properties_visible_on_listed_at"
    add_index :properties, %i[price id], where: VISIBLE, name: "index_properties_visible_on_price"
    add_index :properties, %i[listed_at id], order: { listed_at: :desc, id: :desc }, name: "index_properties_on_listed_at"
    add_index :properties, %i[price id], name: "index_properties_on_price"
  end
end
