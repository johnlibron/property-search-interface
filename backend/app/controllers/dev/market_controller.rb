module Dev
  # Development/test only (see config/routes.rb): lets the end-to-end tests and
  # demos trigger a market change without a console.
  class MarketController < ApplicationController
    def tick
      property = Property.find(params[:property_id]) if params[:property_id].present?
      changed = Market::Simulator.new.tick(property:, kind: params[:kind].presence)
      render json: { data: changed && PropertyResource.new(changed).to_h }
    rescue ArgumentError => e
      raise ApiError.new(e.message, status: :unprocessable_content, code: "invalid_change")
    end
  end
end
