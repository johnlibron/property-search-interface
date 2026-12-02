class SavedSearchResource
  include Alba::Resource

  attributes :id, :name, :filters, :created_at, :updated_at
end
