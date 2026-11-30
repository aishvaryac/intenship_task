/** An error whose message is safe to show to API clients. */
export class ApiError extends Error {
  constructor(status, message, { code = "error", details } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
  static badRequest(msg, opts) { return new ApiError(400, msg, { code: "bad_request", ...opts }); }
  static notFound(msg = "Resource not found") { return new ApiError(404, msg, { code: "not_found" }); }
  static conflict(msg, opts) { return new ApiError(409, msg, { code: "conflict", ...opts }); }
}
