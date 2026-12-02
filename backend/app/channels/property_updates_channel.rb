# Public stream of every price and status change, so open search results stay
# current. One shared stream keeps the client simple; see docs/ARCHITECTURE.md
# for when to switch to per-property streams.
class PropertyUpdatesChannel < ApplicationCable::Channel
  STREAM = "properties:changes".freeze

  def subscribed
    stream_from STREAM
  end
end
