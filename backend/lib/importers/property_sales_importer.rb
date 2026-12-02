require "csv"
require "json"

module Importers
  # Loads the synthetic sales file (db/seeds/property_sales_seed.json) as listings.
  #
  # - Every row is mapped and validated on its own, so one bad row is logged and
  #   skipped instead of failing the whole batch.
  # - Rows are upserted on source_id, so running it again updates instead of duplicating.
  # - The file has no coordinates, so each listing gets its suburb's centre plus a
  #   small offset (up to ~1.5 km). The offset is seeded by the row id, so it's stable.
  # - It's a sales file, so status and listing date are derived from the row id too:
  #   about 70% active, 12% under offer, 18% sold, listed within the last 120 days.
  # - At the end the database count is checked against the file, so silent gaps show up.
  class PropertySalesImporter
    Result = Data.define(:total, :imported, :failures) do
      def ok? = failures.empty? && imported == total
    end

    TYPE_MAP = {
      "HOUSE" => "house", "UNIT" => "apartment", "TOWNHOUSE" => "townhouse", "LAND" => "land",
      "ACREAGE" => "acreage", "RURAL" => "rural", "RETAIL" => "retail", "OFFICE" => "office",
      "INDUSTRIAL" => "industrial"
    }.freeze

    SALE_METHODS = {
      "Auction" => "auction", "Private Treaty" => "private_treaty", "Tender" => "tender",
      "Expression of Interest" => "expression_of_interest"
    }.freeze

    DETAIL_KEYS = %w[sale_type lettable_area passing_yield unimproved_ha price_per_ha asset_type].freeze
    BATCH_SIZE = 1_000
    MAX_OFFSET_DEGREES = 0.012

    def initialize(sales_path:, suburbs_path:, now: Time.current, logger: Rails.logger)
      @sales_path = sales_path
      @suburbs_path = suburbs_path
      @now = now
      @logger = logger
    end

    def call
      centroids = load_centroids
      rows = JSON.parse(File.read(@sales_path))
      failures = []

      attributes = rows.filter_map do |row|
        build_attributes(row, centroids)
      rescue StandardError => e
        failures << { source_id: row["id"], error: e.message }
        @logger.warn("[seed] skipped sale #{row['id']}: #{e.message}")
        nil
      end

      attributes.each_slice(BATCH_SIZE) do |batch|
        Property.upsert_all(batch, unique_by: :source_id)
      end

      SearchCacheVersion.bump! # upsert_all skips callbacks

      imported = Property.where(source_id: rows.map { _1["id"] }).count
      result = Result.new(total: rows.size, imported:, failures:)
      log_reconciliation(result)
      result
    end

    private

    def load_centroids
      CSV.foreach(@suburbs_path, headers: true).to_h do |row|
        [ [ row["name"], row["state"], row["postcode"] ], { lat: row["latitude"].to_f, lng: row["longitude"].to_f } ]
      end
    end

    def build_attributes(row, centroids)
      key = [ row["suburb"], row["state"], row["postcode"] ]
      centroid = centroids.fetch(key) { raise ArgumentError, "no centroid for #{key.join(' ')}" }
      suburb = suburb_for(key, row["lga"], centroid)
      rng = Random.new(row.fetch("id"))
      status, listed_at, sold_at = derive_listing(rng)

      property = Property.new(
        suburb:,
        source_id: row.fetch("id"),
        address: row.fetch("address"),
        street_number: row["street_number"],
        street_name: row["street_name"],
        street_suffix: row["street_suffix"],
        property_type: TYPE_MAP.fetch(row["property_type_code"]) { raise ArgumentError, "unknown type #{row['property_type_code']}" },
        category: row["asset_sub_type"],
        division: row.fetch("division").downcase,
        status:,
        sale_method: SALE_METHODS[row["method_sale"]],
        price: row.fetch("sale_price"),
        bedrooms: row["bedrooms"],
        bathrooms: row["bathrooms"],
        car_spaces: row["car_spaces"],
        land_area_sqm: row["land_area_sqm"],
        year_built: row["year_built"],
        latitude: (centroid[:lat] + offset(rng)).round(6),
        longitude: (centroid[:lng] + offset(rng)).round(6),
        details: row.slice(*DETAIL_KEYS).compact,
        listed_at:,
        sold_at:
      )
      property.validate!

      property.attributes.except("id", "created_at", "updated_at")
    end

    def suburb_for((name, state, postcode), lga, centroid)
      @suburbs ||= {}
      @suburbs[[ name, state, postcode ]] ||= Suburb.find_or_create_by!(name:, state:, postcode:) do |s|
        s.lga = lga
        s.latitude = centroid[:lat]
        s.longitude = centroid[:lng]
      end
    end

    def derive_listing(rng)
      listed_at = @now - rng.rand(0..120).days - rng.rand(0..86_399).seconds
      roll = rng.rand(100)
      if roll < 70
        [ "active", listed_at, nil ]
      elsif roll < 82
        [ "under_offer", listed_at, nil ]
      else
        [ "sold", listed_at, [ listed_at + rng.rand(14..60).days, @now ].min ]
      end
    end

    def offset(rng) = rng.rand(-MAX_OFFSET_DEGREES..MAX_OFFSET_DEGREES)

    def log_reconciliation(result)
      message = "[seed] properties: #{result.imported}/#{result.total} in database, #{result.failures.size} skipped"
      result.ok? ? @logger.info(message) : @logger.warn(message)
    end
  end
end
