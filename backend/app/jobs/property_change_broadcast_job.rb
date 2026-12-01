# Fans a price/status change out over ActionCable: once on the public stream and
# once per watcher. Runs on Sidekiq so the request that changed the listing
# doesn't wait for the fan-out, and failures retry.
class PropertyChangeBroadcastJob < ApplicationJob
  queue_as :realtime

  def perform(event_ids)
    events = PropertyEvent.where(id: event_ids).includes(property: :suburb).order(:id).to_a
    return if events.empty?

    property = events.first.property
    payload = {
      type: "property.changed",
      property: PropertyResource.new(property).to_h,
      changes: PropertyEventResource.new(events).to_h
    }

    ActionCable.server.broadcast(PropertyUpdatesChannel::STREAM, payload)

    User.where(id: property.watchlist_items.select(:user_id)).select(:id).find_each do |user|
      WatchlistChannel.broadcast_to(user, payload.merge(type: "watchlist.changed"))
    end
  end
end
