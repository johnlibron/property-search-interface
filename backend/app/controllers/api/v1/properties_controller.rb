module Api
  module V1
    # Public listing search. Anyone can search; signed-in users get the same data.
    class PropertiesController < BaseController
      SEARCH_PARAMS = [
        :q, :sort, :limit, :cursor, :suburb_id,
        *PropertySearch::LOCATION_PARAMS.map(&:to_sym), { near_suburb_ids: [] },
        *PropertySearch::RANGES.keys.flat_map { [ :"min_#{_1}", :"max_#{_1}" ] },
        *PropertySearch::LIST_FILTERS.keys.flat_map { [ _1.to_sym, { _1.to_sym => [] } ] }
      ].freeze

      # GET /api/v1/properties
      def index
        search = PropertySearch.new(params.permit(*SEARCH_PARAMS))
        return unless stale?(etag: [ SearchCacheVersion.current, search.cache_key ])

        page = search.page
        meta = { next_cursor: page.next_cursor, limit: search.limit, sort: search.sort }
        meta[:total] = search.total if search.first_page?

        render json: { data: PropertyResource.new(page.records).to_h, meta: }
      end

      # GET /api/v1/properties/:id
      def show
        property = Property.includes(:suburb, :events).find(params[:id])
        return unless stale?(property, etag: SearchCacheVersion.current)

        render json: { data: PropertyDetailResource.new(property).to_h }
      end

      # GET /api/v1/properties/type_counts
      # Takes the search params; counts follow every filter except property_types.
      def type_counts
        search = PropertySearch.new(params.permit(*SEARCH_PARAMS))
        key = [ "properties/type_counts", SearchCacheVersion.current, search.type_counts_cache_key ]
        return unless stale?(etag: key)

        render json: { data: Rails.cache.fetch(key, expires_in: 1.hour) { search.type_counts } }
      end

      # GET /api/v1/properties/facets
      def facets
        return unless stale?(etag: [ "facets", SearchCacheVersion.current ])

        render json: { data: PropertyFacets.call }
      end
    end
  end
end
