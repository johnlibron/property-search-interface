# Records price and status changes as PropertyEvents inside the same transaction
# as the update, then queues the broadcast once the transaction has committed
# (so clients never hear about a change that was rolled back).
module TracksMarketChanges
  extend ActiveSupport::Concern

  included do
    before_save :stamp_sold_at, if: :will_save_change_to_status?
    after_update :record_market_events
    after_update_commit :broadcast_market_events
  end

  private

  def stamp_sold_at
    self.sold_at = sold? ? (sold_at || Time.current) : nil
  end

  def record_market_events
    @market_event_ids = []
    if saved_change_to_price?
      @market_event_ids << events.create!(kind: "price_changed", from_value: price_before_last_save, to_value: price).id
    end
    if saved_change_to_status?
      @market_event_ids << events.create!(kind: "status_changed", from_value: status_before_last_save, to_value: status).id
    end
  end

  def broadcast_market_events
    ids = @market_event_ids
    @market_event_ids = nil
    PropertyChangeBroadcastJob.perform_later(ids) if ids.present?
  end
end
