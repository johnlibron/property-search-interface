# Private stream: changes to properties on the signed-in user's watchlist.
class WatchlistChannel < ApplicationCable::Channel
  def subscribed
    return reject unless current_user

    stream_for current_user
  end
end
