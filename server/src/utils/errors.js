/** An error we expect and want to show to the user (as opposed to a bug). */
class ApiError extends Error {
  constructor(status, code, message, field) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
  }

  static badRequest(code, message, field) {
    return new ApiError(400, code, message, field);
  }
  static unauthorized(message = 'Please log in to continue.') {
    return new ApiError(401, 'UNAUTHORIZED', message);
  }
  static notFound(message = 'Not found.') {
    return new ApiError(404, 'NOT_FOUND', message);
  }
  static conflict(code, message, field) {
    return new ApiError(409, code, message, field);
  }
}

module.exports = { ApiError };
