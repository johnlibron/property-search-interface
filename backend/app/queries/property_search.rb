# Turns search params into one indexed SQL query with keyset (cursor) pagination.
#
#   search = PropertySearch.new(params)
#   page = search.page            # => Page(records:, next_cursor:)
#   search.total                  # => count for the same filters
#
# Invalid input raises ApiError (422 "invalid_search") listing every bad field.
class PropertySearch
  Page = Data.define(:records, :next_cursor)

  DEFAULT_LIMIT = 20
  MAX_LIMIT = 50
  DEFAULT_STATUSES = %w[active under_offer].freeze
  DEFAULT_RADIUS_KM = 10
  MAX_RADIUS_KM = 100
  MAX_NEAR_SUBURBS = 10
  # near_suburb_ids takes a list; near_suburb_id (one suburb) still works for older links.
  LOCATION_PARAMS = %w[near_lat near_lng near_suburb_id near_suburb_ids radius_km].freeze

  # sort name => ordered [column, direction] pairs; id breaks ties so the cursor is unique
  SORTS = {
    "newest" => [ %w[listed_at desc], %w[id desc] ],
    "price_asc" => [ %w[price asc], %w[id asc] ],
    "price_desc" => [ %w[price desc], %w[id desc] ]
  }.freeze

  # Shared min/max helper: "min_price" / "max_price" etc. Adding a numeric filter is one line.
  RANGES = {
    "price" => "price",
    "bedrooms" => "bedrooms",
    "bathrooms" => "bathrooms",
    "land_area" => "land_area_sqm"
  }.freeze

  LIST_FILTERS = {
    "property_types" => Property::PROPERTY_TYPES,
    "statuses" => Property.statuses.values,
    "states" => Suburb::STATES
  }.freeze

  attr_reader :sort, :limit

  def initialize(params, scope: Property.all)
    @params = params.to_h.stringify_keys
    @scope = scope
    @errors = Hash.new { |h, k| h[k] = [] }
    parse!
    raise ApiError.new("Some search filters are invalid", status: :unprocessable_content, code: "invalid_search", details: @errors) if @errors.any?
  end

  def page
    scope = @cursor ? ordered.where(*cursor_condition) : ordered
    scope = scope.select("properties.*", distance_select) if @filters["near"]
    rows = scope.limit(limit + 1).includes(:suburb).to_a
    has_more = rows.size > limit
    rows = rows.first(limit)
    Page.new(records: rows, next_cursor: has_more ? encode_cursor(rows.last) : nil)
  end

  def total = filtered.count

  # Listings per property type, with every filter applied except the type filter
  # itself: each count is what ticking that type would add to the results.
  def type_counts
    counts = apply_filters(@filters.except("property_types")).group(:property_type).count
    Property::PROPERTY_TYPES.map { { value: _1, count: counts.fetch(_1, 0) } }
  end

  # Stable key for the normalised query, used for ETags and caching.
  def cache_key
    ActiveSupport::Digest.hexdigest([ @filters, @sort, @limit, @cursor ].to_json)
  end

  # The same for type_counts, which ignore the type filter, sort and paging.
  def type_counts_cache_key
    ActiveSupport::Digest.hexdigest(@filters.except("property_types").to_json)
  end

  def first_page? = @cursor.nil?

  private

  def parse!
    @filters = {}
    parse_ranges
    parse_lists
    @filters["suburb_id"] = integer_param("suburb_id", min: 1) if @params["suburb_id"].present?
    parse_text
    parse_location
    @sort = parse_sort
    @limit = @params["limit"].present? ? integer_param("limit", min: 1, max: MAX_LIMIT) : DEFAULT_LIMIT
    @cursor = decode_cursor(@params["cursor"]) if @params["cursor"].present?
  end

  def parse_ranges
    RANGES.each_key do |name|
      min = integer_param("min_#{name}", min: 0) if @params["min_#{name}"].present?
      max = integer_param("max_#{name}", min: 0) if @params["max_#{name}"].present?
      @errors["max_#{name}"] << "must be greater than or equal to min_#{name}" if min && max && max < min
      @filters[name] = [ min, max ] if min || max
    end
  end

  def parse_lists
    LIST_FILTERS.each do |name, allowed|
      values = Array(@params[name]).flat_map { _1.to_s.split(",") }.map(&:strip).compact_blank.uniq
      invalid = values - allowed
      @errors[name] << "contains unknown values: #{invalid.join(', ')}" if invalid.any?
      @filters[name] = values.sort if values.any?
    end
    @filters["statuses"] ||= DEFAULT_STATUSES
  end

  def parse_text
    q = @params["q"].to_s.squish
    return if q.empty?

    @errors["q"] << "must be 100 characters or fewer" if q.length > 100
    @filters["q"] = q.downcase
  end

  def parse_sort
    sort = @params["sort"].presence || "newest"
    @errors["sort"] << "must be one of: #{SORTS.keys.join(', ')}" unless SORTS.key?(sort)
    sort
  end

  # "Within radius_km of a point": either near_lat + near_lng, or the centre of
  # any of the near_suburb_ids. Stored as [[[lat, lng], ...], radius].
  def parse_location
    return unless LOCATION_PARAMS.any? { @params[_1].present? }

    radius = @params["radius_km"].present? ? integer_param("radius_km", min: 1, max: MAX_RADIUS_KM) : DEFAULT_RADIUS_KM
    points =
      if @params["near_suburb_id"].present? || @params["near_suburb_ids"].present?
        suburb_points
      elsif @params["near_lat"].present? && @params["near_lng"].present?
        lat, lng = float_param("near_lat", -90..90), float_param("near_lng", -180..180)
        lat && lng ? [ [ lat.round(5), lng.round(5) ] ] : []
      else
        @errors["near_lat"] << "and near_lng (or near_suburb_ids) are required for a location search"
        []
      end

    @filters["near"] = [ points, radius ] if points.any? && radius
  end

  # Centres of the chosen suburbs, in id order so equal searches share a cache key.
  def suburb_points
    field = @params["near_suburb_ids"].present? ? "near_suburb_ids" : "near_suburb_id"
    raw = [ @params["near_suburb_id"], *Array(@params["near_suburb_ids"]) ].flat_map { _1.to_s.split(",") }.map(&:strip).compact_blank.uniq
    ids = raw.filter_map { Integer(_1, 10, exception: false) }
    @errors[field] << "must be whole numbers" if ids.size < raw.size
    @errors[field] << "can list up to #{MAX_NEAR_SUBURBS} suburbs" if ids.uniq.size > MAX_NEAR_SUBURBS
    return [] if @errors.key?(field)

    suburbs = Suburb.where(id: ids).order(:id).pluck(:id, :latitude, :longitude)
    unknown = ids - suburbs.map(&:first)
    @errors[field] << (field == "near_suburb_id" ? "is not a known suburb" : "contains unknown suburbs: #{unknown.join(', ')}") if unknown.any?
    suburbs.map { |_, lat, lng| [ lat.to_f.round(5), lng.to_f.round(5) ] }
  end

  def float_param(name, range)
    value = Float(@params[name].to_s)
    @errors[name] << "must be between #{range.min} and #{range.max}" unless range.cover?(value)
    value
  rescue ArgumentError
    @errors[name] << "must be a number"
    nil
  end

  def integer_param(name, min: nil, max: nil)
    value = Integer(@params[name].to_s, 10)
    @errors[name] << "must be at least #{min}" if min && value < min
    @errors[name] << "must be at most #{max}" if max && value > max
    value
  rescue ArgumentError
    @errors[name] << "must be a whole number"
    nil
  end

  def filtered
    @filtered ||= apply_filters(@filters)
  end

  def apply_filters(filters)
    filters.reduce(@scope) do |scope, (name, value)|
      case name
      when *RANGES.keys then apply_range(scope, RANGES[name], *value)
      when "property_types" then scope.where(property_type: value)
      when "statuses" then scope.where(status: value)
      when "states" then scope.where(suburb_id: Suburb.where(state: value).select(:id))
      when "suburb_id" then scope.where(suburb_id: value)
      when "q" then scope.where("properties.address ILIKE ?", "%#{Property.sanitize_sql_like(value)}%")
      when "near" then apply_near(scope, *value)
      else scope
      end
    end
  end

  # earth_box is a fast, index-backed (GiST) square around the point; the
  # earth_distance check then trims its corners to an exact circle. The
  # point expression matches index_properties_on_location exactly. Several
  # points are ORed, which Postgres runs as a BitmapOr of index scans.
  WITHIN_BOX_SQL = "earth_box(ll_to_earth(:lat, :lng), :meters) @> ll_to_earth(properties.latitude::float8, properties.longitude::float8)".freeze
  DISTANCE_SQL = "earth_distance(ll_to_earth(:lat, :lng), ll_to_earth(properties.latitude::float8, properties.longitude::float8))".freeze

  def apply_near(scope, points, radius_km)
    circles = points.map do |lat, lng|
      Property.sanitize_sql_array([ "(#{WITHIN_BOX_SQL} AND #{DISTANCE_SQL} <= :meters)", { lat:, lng:, meters: radius_km * 1000 } ])
    end
    scope.where(circles.join(" OR "))
  end

  # Distance to the nearest of the points.
  def distance_select
    points, = @filters.fetch("near")
    distances = points.map { |lat, lng| Property.sanitize_sql_array([ DISTANCE_SQL, { lat:, lng: } ]) }
    "LEAST(#{distances.join(', ')}) AS distance_m"
  end

  def apply_range(scope, column, min, max)
    table = Property.arel_table
    scope = scope.where(table[column].gteq(min)) if min
    scope = scope.where(table[column].lteq(max)) if max
    scope
  end

  def ordered
    filtered.order(SORTS.fetch(sort).to_h { |col, dir| [ col, dir.to_sym ] })
  end

  # Keyset pagination: "rows after the last one I saw" instead of OFFSET, so page
  # 500 costs the same as page 1 and inserts don't shift results between pages.
  def cursor_condition
    (column, direction), = SORTS.fetch(sort)
    operator = direction == "desc" ? "<" : ">"
    [ "(properties.#{column}, properties.id) #{operator} (?, ?)", @cursor[:value], @cursor[:id] ]
  end

  def encode_cursor(record)
    (column, _), = SORTS.fetch(sort)
    value = record.public_send(column)
    value = value.utc.iso8601(6) if value.respond_to?(:iso8601)
    Base64.urlsafe_encode64({ s: sort, v: value, id: record.id }.to_json, padding: false)
  end

  def decode_cursor(raw)
    data = JSON.parse(Base64.urlsafe_decode64(raw.to_s))
    raise ArgumentError unless data["s"] == sort && data["id"].is_a?(Integer)

    value = sort == "newest" ? Time.iso8601(data["v"]) : Integer(data["v"])
    { value:, id: data["id"] }
  rescue ArgumentError, JSON::ParserError, TypeError
    @errors["cursor"] << "is invalid or belongs to a different sort"
    nil
  end
end
