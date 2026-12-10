import config from "../config/env.js";
import { ApiError } from "../utils/apiError.js";
import logger from "../utils/logger.js";

export const notFoundHandler = (_req, _res, next) => {
  next(new ApiError(404, "Route not found"));
};

// Map known library errors to safe client responses.
const normalizeError = (err) => {
  if (err instanceof ApiError) return err;

  // body-parser errors
  if (err.type === "entity.parse.failed") {
    return new ApiError(400, "Request body must be valid JSON");
  }
  if (err.type === "entity.too.large") {
    return new ApiError(413, "Request body is too large");
  }
  if (err.type === "encoding.unsupported" || err.type === "charset.unsupported") {
    return new ApiError(415, "Unsupported request encoding");
  }

  if (err.name === "ValidationError" && err.errors) {
    const errors = Object.fromEntries(
      Object.entries(err.errors).map(([field, error]) => [field, error.message])
    );
    return new ApiError(400, "Validation failed", errors);
  }

  if (err.name === "StrictModeError") {
    return new ApiError(400, "Validation failed", { [err.path]: "Unknown field" });
  }

  if (err.name === "CastError") {
    return new ApiError(400, "Invalid value provided", { [err.path]: "Invalid value" });
  }

  if (err.code === 11000) {
    return new ApiError(409, "A record with the same value already exists");
  }

  if (err.code === 50 || err.codeName === "MaxTimeMSExpired") {
    return new ApiError(503, "The request took too long, please try again");
  }

  if (
    err.name === "MongoServerSelectionError" ||
    err.name === "MongoNetworkError" ||
    err.name === "MongoNotConnectedError"
  ) {
    return new ApiError(503, "Service temporarily unavailable");
  }

  return null;
};

// eslint-disable-next-line no-unused-vars
const errorMiddleware = (err, req, res, _next) => {
  if (res.headersSent) {
    logger.error("error after response started", { requestId: req.id, error: err });
    return req.socket.destroy();
  }

  const known = normalizeError(err);
  const statusCode = known?.statusCode ?? 500;

  if (statusCode >= 500) {
    logger.error("request failed", {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl.split("?")[0],
      error: err,
    });
  }

  const body = {
    success: false,
    message: known?.message ?? "Internal server error",
  };

  if (known?.errors) body.errors = known.errors;
  if (req.id) body.requestId = req.id;

  // Stack traces only outside production, and only for unexpected errors.
  if (!config.isProduction && !known) body.stack = err.stack;

  res.status(statusCode).json(body);
};

export default errorMiddleware;
