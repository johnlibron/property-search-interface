# Fail any request spec that triggers an N+1 query.
Prosopite.rails_logger = true
Prosopite.raise = true

RSpec.configure do |config|
  config.around(:each, type: :request) do |example|
    Prosopite.scan
    example.run
  ensure
    Prosopite.finish
  end
end
