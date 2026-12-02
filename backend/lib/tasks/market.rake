namespace :market do
  desc "Apply one market change. Optional: KIND=price_drop|price_rise|under_offer|sold PROPERTY_ID=123"
  task tick: :environment do
    property = Property.find(ENV["PROPERTY_ID"]) if ENV["PROPERTY_ID"].present?
    changed = Market::Simulator.new.tick(property:, kind: ENV["KIND"].presence)
    puts changed ? "#{changed.address}: $#{changed.price.to_fs(:delimited)}, #{changed.status}" : "No active listings"
  end

  desc "Keep changing random listings. INTERVAL=seconds (default 5), COUNT=changes (default unlimited)"
  task simulate: :environment do
    interval = ENV.fetch("INTERVAL", 5).to_f
    count = ENV["COUNT"]&.to_i
    simulator = Market::Simulator.new
    $stdout.sync = true
    puts "Simulating market changes every #{interval}s. Ctrl-C to stop."

    changes = 0
    loop do
      property = simulator.tick
      changes += 1
      puts "[#{Time.current.strftime('%T')}] #{property.address}: $#{property.price.to_fs(:delimited)}, #{property.status}" if property
      break if count && changes >= count

      sleep interval
    end
  end
end
