class EnableSearchExtensions < ActiveRecord::Migration[8.1]
  def change
    enable_extension "citext"        # case-insensitive emails
    enable_extension "pg_trgm"       # trigram index for address/suburb text search
    enable_extension "cube"          # required by earthdistance
    enable_extension "earthdistance" # radius search without PostGIS (docs/ISSUES.md #5)
  end
end
