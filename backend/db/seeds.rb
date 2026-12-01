# Loads 5,000 synthetic Australian listings. Safe to run more than once.
#   bin/rails db:seed

seeds = Rails.root.join("db/seeds")

result = Importers::PropertySalesImporter.new(
  sales_path: seeds.join("property_sales_seed.json"),
  suburbs_path: seeds.join("suburbs.csv"),
  logger: Logger.new($stdout)
).call

puts "Suburbs: #{Suburb.count}, properties: #{result.imported}/#{result.total} (#{result.failures.size} skipped)"
