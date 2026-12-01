# Every error leaves the API in one shape:
#
#   { "error": { "code": "not_found", "message": "...", "details": { ... } } }
#
# so the frontend can handle failures in one place.
module ErrorHandling
  extend ActiveSupport::Concern

  included do
    rescue_from ApiError, with: :render_api_error
    rescue_from ActiveRecord::RecordNotFound, with: :render_not_found
    rescue_from ActiveRecord::RecordInvalid, with: :render_record_invalid
    rescue_from ActiveRecord::RecordNotUnique, with: :render_conflict
    rescue_from ActionController::ParameterMissing, with: :render_parameter_missing
  end

  private

  def render_error(status:, code:, message:, details: nil)
    body = { error: { code:, message:, details: }.compact }
    render json: body, status:
  end

  def render_api_error(error)
    render_error(status: error.status, code: error.code, message: error.message, details: error.details)
  end

  def render_not_found(error)
    model = error.model&.underscore&.humanize || "Record"
    render_error(status: :not_found, code: "not_found", message: "#{model} not found")
  end

  def render_record_invalid(error)
    render_validation_errors(error.record)
  end

  def render_validation_errors(record)
    render_error(
      status: :unprocessable_content,
      code: "validation_failed",
      message: record.errors.full_messages.to_sentence,
      details: record.errors.to_hash(true)
    )
  end

  def render_conflict(_error)
    render_error(status: :conflict, code: "conflict", message: "Record already exists")
  end

  def render_parameter_missing(error)
    render_error(status: :bad_request, code: "parameter_missing", message: error.message)
  end
end
