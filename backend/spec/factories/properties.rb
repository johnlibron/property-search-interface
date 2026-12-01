FactoryBot.define do
  factory :property do
    suburb
    sequence(:source_id)
    sequence(:address) { |n| "#{n} Example Street, Richmond VIC 3121" }
    property_type { "house" }
    division { "residential" }
    status { "active" }
    price { 850_000 }
    bedrooms { 3 }
    bathrooms { 2 }
    car_spaces { 1 }
    latitude { -37.8230 }
    longitude { 144.9980 }
    listed_at { 3.days.ago }

    trait :sold do
      status { "sold" }
      sold_at { 1.day.ago }
    end
  end
end
