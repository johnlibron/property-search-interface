module Market
  # Fakes market activity for demos and end-to-end tests: price drops/rises,
  # offers and sales on random listings. Each change goes through the normal
  # model callbacks, so it's recorded and broadcast like a real update.
  class Simulator
    def initialize(random: Random.new)
      @random = random
    end

    # Applies one change. Pass a property to target it, and a kind
    # ("price_drop", "price_rise", "under_offer", "sold") to choose the change.
    def tick(property: nil, kind: nil)
      property ||= Property.where(status: %w[active under_offer]).order("RANDOM()").first
      return nil unless property

      kind ||= pick_kind(property)
      case kind.to_s
      when "price_drop" then property.update!(price: adjust(property.price, -1))
      when "price_rise" then property.update!(price: adjust(property.price, 1))
      when "under_offer" then property.update!(status: "under_offer")
      when "sold" then property.update!(status: "sold")
      else raise ArgumentError, "unknown change #{kind.inspect}"
      end
      property
    end

    private

    def pick_kind(property)
      roll = @random.rand(100)
      return "sold" if property.under_offer? && roll < 50
      return "price_drop" if roll < 55
      return "price_rise" if roll < 75

      property.active? ? "under_offer" : "sold"
    end

    # Moves the price 2-8% and rounds to the nearest $1,000.
    def adjust(price, direction)
      percent = @random.rand(2..8) / 100.0
      [ (price * (1 + direction * percent) / 1000.0).round * 1000, 1000 ].max
    end
  end
end
