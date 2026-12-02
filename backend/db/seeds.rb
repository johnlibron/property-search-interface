# Loads 5,000 synthetic Australian listings. Safe to run more than once.
#   bin/rails db:seed

seeds = Rails.root.join("db/seeds")

result = Importers::PropertySalesImporter.new(
  sales_path: seeds.join("property_sales_seed.json"),
  suburbs_path: seeds.join("suburbs.csv"),
  logger: Logger.new($stdout)
).call

puts "Suburbs: #{Suburb.count}, properties: #{result.imported}/#{result.total} (#{result.failures.size} skipped)"

# Demo login for local use (documented in the README). Only created in
# production when SEED_DEMO_USER=true (the local docker compose stack).
if !Rails.env.production? || ENV["SEED_DEMO_USER"] == "true"
  User.find_or_create_by!(email: "demo@example.com") do |user|
    user.name = "Demo Buyer"
    user.password = "password123"
  end
  puts "Demo login: demo@example.com / password123"
end
