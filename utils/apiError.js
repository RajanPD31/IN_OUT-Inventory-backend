// Operational error with an HTTP status. Its message is safe to show clients.
export class ApiError extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    if (errors) this.errors = errors;
  }
}

export const notFound = (message = "Record not found") => new ApiError(404, message);
