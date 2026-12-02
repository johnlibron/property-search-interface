module Api
  module V1
    # The signed-in user's watchlist. Items are addressed by property id, so
    # adding and removing are idempotent: repeating either has no further effect.
    class WatchlistItemsController < BaseController
      before_action :authenticate_user!
      limit_requests :watchlist_writes, to: 60, by: -> { current_user.id }, only: %i[create destroy]

      # GET /api/v1/watchlist_items
      def index
        items = current_user.watchlist_items.includes(property: :suburb).order(created_at: :desc, id: :desc)
        render json: { data: WatchlistItemResource.new(items).to_h, meta: { count: items.size } }
      end

      # POST /api/v1/watchlist_items  { property_id: }
      def create
        property = Property.find(params.require(:property_id))
        item = current_user.watchlist_items.find_by(property:)
        status = item ? :ok : :created
        item ||= current_user.watchlist_items.create!(property:)

        render json: { data: WatchlistItemResource.new(item).to_h }, status:
      rescue ActiveRecord::RecordNotUnique
        # Two tabs added the same property at once; the other request won.
        render json: { data: WatchlistItemResource.new(current_user.watchlist_items.find_by!(property:)).to_h }
      end

      # DELETE /api/v1/watchlist_items/:property_id
      def destroy
        current_user.watchlist_items.where(property_id: params[:property_id]).delete_all
        head :no_content
      end
    end
  end
end
