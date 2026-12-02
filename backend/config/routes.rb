Rails.application.routes.draw do
  # Health check for load balancers and Docker.
  get "up" => "rails/health#show", as: :rails_health_check

  namespace :api, defaults: { format: :json } do
    namespace :v1 do
      namespace :auth do
        post "register", to: "registrations#create"
        post "login", to: "sessions#create"
        post "refresh", to: "sessions#refresh"
        delete "logout", to: "sessions#destroy"
      end

      resource :me, only: :show, controller: "me"

      resources :watchlist_items, only: %i[index create destroy], param: :property_id
      resources :saved_searches, only: %i[index create update destroy]

      resources :properties, only: %i[index show] do
        get :facets, on: :collection
        get :type_counts, on: :collection
      end
    end
  end

  # Development and test only: trigger a market change (used by the demo and E2E tests).
  if Rails.env.local?
    namespace :dev do
      post "market/tick", to: "market#tick"
    end
  end
end
