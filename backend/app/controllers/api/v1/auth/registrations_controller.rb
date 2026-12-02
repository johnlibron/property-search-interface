module Api
  module V1
    module Auth
      class RegistrationsController < BaseController
        include ActionController::Cookies
        include RefreshCookie

        limit_requests :register, to: 5, within: 10.minutes, only: :create

        def create
          user = User.create!(params.require(:user).permit(:email, :name, :password))
          render_session(issuer.start(user), status: :created)
        end
      end
    end
  end
end
