module Api
  module V1
    class SavedSearchesController < BaseController
      before_action :authenticate_user!
      before_action :set_saved_search, only: %i[update destroy]
      limit_requests :saved_search_writes, to: 30, by: -> { current_user.id }, only: %i[create update destroy]

      def index
        searches = current_user.saved_searches.order(created_at: :desc, id: :desc)
        render json: { data: SavedSearchResource.new(searches).to_h }
      end

      def create
        search = current_user.saved_searches.create!(saved_search_params)
        render json: { data: SavedSearchResource.new(search).to_h }, status: :created
      end

      def update
        @saved_search.update!(saved_search_params)
        render json: { data: SavedSearchResource.new(@saved_search).to_h }
      end

      def destroy
        @saved_search.destroy!
        head :no_content
      end

      private

      # Scoped to the current user, so another user's id is a 404, not a 403.
      def set_saved_search
        @saved_search = current_user.saved_searches.find(params[:id])
      end

      def saved_search_params
        params.expect(saved_search: [ :name, filters: {} ])
      end
    end
  end
end
