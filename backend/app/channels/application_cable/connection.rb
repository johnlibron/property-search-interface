module ApplicationCable
  # WebSocket handshake: ws://host/cable?token=<access token>
  #
  # Browsers can't set an Authorization header on a WebSocket, so the access token
  # travels as a query param. Without a token the connection is anonymous and can
  # only use public channels; a bad or expired token is rejected outright.
  class Connection < ActionCable::Connection::Base
    identified_by :current_user

    def connect
      self.current_user = find_user
    end

    private

    def find_user
      token = request.params[:token].presence
      return nil unless token

      User.find_by(id: Auth::AccessToken.decode!(token)) || reject_unauthorized_connection
    rescue ApiError::Unauthorized
      reject_unauthorized_connection
    end
  end
end
