import { randomUUID } from "node:crypto";

import logger from "../utils/logger.js";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

// Assign a request ID (reusing a well-formed upstream one) and log one line
// per request. Only method, path, status and timing are logged: never query
// strings, bodies, cookies or headers.
const requestContext = (req, res, next) => {
  const incoming = req.get("x-request-id");
  req.id = incoming && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();
  res.set("X-Request-Id", req.id);

  const startedAt = process.hrtime.bigint();

  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const level = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";

    logger[level]("request completed", {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl.split("?")[0],
      status: res.statusCode,
      durationMs: Math.round(durationMs * 10) / 10,
      ip: req.ip,
    });
  });

  next();
};

export default requestContext;
