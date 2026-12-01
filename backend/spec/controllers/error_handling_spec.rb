require "rails_helper"

RSpec.describe ErrorHandling, type: :controller do
  controller(ApplicationController) do
    def not_found = raise(ActiveRecord::RecordNotFound.new("missing", "Property"))
    def api_error = raise(ApiError::Unauthorized)
    def missing_param = params.require(:property)
    def custom = raise(ApiError.new("Too far", status: :unprocessable_content, code: "radius_too_large", details: { max_km: 50 }))
  end

  before do
    routes.draw do
      get "not_found" => "anonymous#not_found"
      get "api_error" => "anonymous#api_error"
      get "missing_param" => "anonymous#missing_param"
      get "custom" => "anonymous#custom"
    end
  end

  it "renders RecordNotFound as a 404 with the model name" do
    get :not_found
    expect(response).to have_http_status(:not_found)
    expect(json).to eq("error" => { "code" => "not_found", "message" => "Property not found" })
  end

  it "renders ApiError subclasses with their status" do
    get :api_error
    expect(response).to have_http_status(:unauthorized)
    expect(json.dig("error", "code")).to eq("unauthorized")
  end

  it "renders a missing parameter as a 400" do
    get :missing_param
    expect(response).to have_http_status(:bad_request)
    expect(json.dig("error", "code")).to eq("parameter_missing")
  end

  it "passes custom codes and details through" do
    get :custom
    expect(response).to have_http_status(:unprocessable_content)
    expect(json["error"]).to eq("code" => "radius_too_large", "message" => "Too far", "details" => { "max_km" => 50 })
  end
end
