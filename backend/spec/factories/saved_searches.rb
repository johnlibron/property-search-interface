FactoryBot.define do
  factory :saved_search do
    user
    sequence(:name) { |n| "Search #{n}" }
    filters { { "property_types" => %w[house], "min_bedrooms" => 3 } }
  end
end
