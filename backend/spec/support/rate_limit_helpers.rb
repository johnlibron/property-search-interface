# Specs run with a null cache, so rate limits never trigger. Tag an example
# with :rate_limited to count requests in memory.
RSpec.configure do |config|
  config.around(:each, :rate_limited) do |example|
    original = Rails.cache
    Rails.cache = ActiveSupport::Cache::MemoryStore.new
    example.run
  ensure
    Rails.cache = original
  end
end
