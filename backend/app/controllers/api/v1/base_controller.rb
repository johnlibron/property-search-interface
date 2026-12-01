module Api
  module V1
    # Parent for every versioned endpoint.
    class BaseController < ApplicationController
      include Authentication
    end
  end
end
