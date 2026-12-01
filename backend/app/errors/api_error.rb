# Raised by controllers and services for expected failures. ErrorHandling turns it
# into the standard JSON error response.
class ApiError < StandardError
  attr_reader :status, :code, :details

  def initialize(message = nil, status: :bad_request, code: nil, details: nil)
    @status = status
    @code = code || Rack::Utils::SYMBOL_TO_STATUS_CODE.key(Rack::Utils.status_code(status)).to_s
    @details = details
    super(message || Rack::Utils::HTTP_STATUS_CODES[Rack::Utils.status_code(status)])
  end

  class Unauthorized < ApiError
    def initialize(message = "Authentication required", **opts) = super(message, status: :unauthorized, **opts)
  end

  class Forbidden < ApiError
    def initialize(message = "Not allowed", **opts) = super(message, status: :forbidden, **opts)
  end
end
