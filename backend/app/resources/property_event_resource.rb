class PropertyEventResource
  include Alba::Resource

  attributes :id, :kind, :from_value, :to_value, :created_at
end
