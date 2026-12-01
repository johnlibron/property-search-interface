FactoryBot.define do
  factory :suburb do
    sequence(:name) { |n| "Suburb #{n}" }
    state { "VIC" }
    postcode { "3000" }
    lga { "Melbourne" }
    latitude { -37.8136 }
    longitude { 144.9631 }
  end
end
