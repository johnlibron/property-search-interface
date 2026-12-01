FactoryBot.define do
  factory :property_event do
    property
    kind { "price_changed" }
    from_value { "850000" }
    to_value { "799000" }
  end
end
