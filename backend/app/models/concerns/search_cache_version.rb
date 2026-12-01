# One number that changes whenever any listing changes. Search ETags and the
# cached facets include it, so a 304 or a cache hit never needs a database query,
# and every change invalidates them at once.
module SearchCacheVersion
  KEY = "properties/search_version".freeze

  module_function

  def current = Rails.cache.fetch(KEY) { Time.current.to_f.to_s }

  def bump! = Rails.cache.write(KEY, "#{Time.current.to_f}-#{SecureRandom.hex(4)}")
end
