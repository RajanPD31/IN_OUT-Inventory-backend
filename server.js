// Loads and validates the environment first; exits if it is invalid.
import config from "./config/env.js";

import app from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import logger from "./utils/logger.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

let server;
let shuttingDown = false;

const shutdown = async (reason, exitCode = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;

  logger.info("shutting down", { reason });

  const forceExit = setTimeout(() => {
    logger.error("graceful shutdown timed out, forcing exit");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  try {
    if (server) {
      // Stop accepting connections and let in-flight requests finish.
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeIdleConnections();
      });
      logger.info("HTTP server closed");
    }
    await disconnectDB();
  } catch (error) {
    logger.error("error during shutdown", { error });
    exitCode = 1;
  }

  process.exit(exitCode);
};

const start = async () => {
  try {
    await connectDB();
  } catch (error) {
    logger.error("startup failed: could not connect to MongoDB", { error });
    process.exit(1);
  }

  server = app.listen(config.port, () => {
    logger.info("server started", { port: config.port, env: config.nodeEnv });
  });

  // Explicit timeouts guard against slow clients holding sockets open.
  server.requestTimeout = 30_000;
  server.headersTimeout = 20_000;
  server.keepAliveTimeout = 5_000;

  server.on("error", (error) => {
    logger.error("HTTP server error", { error });
    shutdown("server error", 1);
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("unhandledRejection", (error) => {
  logger.error("unhandled promise rejection", { error });
  shutdown("unhandledRejection", 1);
});

process.on("uncaughtException", (error) => {
  logger.error("uncaught exception", { error });
  shutdown("uncaughtException", 1);
});

start();
