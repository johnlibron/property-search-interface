class PropertyDetailResource < PropertyResource
  attributes :year_built, :division, :details

  # Latest 20 price/status changes (the association is already newest-first).
  many :events, proc { |events| events.first(20) }, resource: PropertyEventResource
end
