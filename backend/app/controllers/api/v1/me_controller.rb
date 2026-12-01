module Api
  module V1
    class MeController < BaseController
      before_action :authenticate_user!

      def show
        render json: { user: UserResource.new(current_user).to_h }
      end
    end
  end
end
