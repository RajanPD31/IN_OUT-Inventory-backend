import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import config from "./config/env.js";
import { isDBConnected } from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import materialRoutes from "./routes/materialRoutes.js";
import requestContext from "./middleware/requestContext.js";
import {
  apiLimiter,
  csrfProtection,
  isAllowedOrigin,
} from "./middleware/securityMiddleware.js";
import errorMiddleware, { notFoundHandler } from "./middleware/errorMiddleware.js";

const app = express();

// Number of trusted reverse-proxy hops; needed for correct req.ip and
// rate limiting behind a load balancer. 0 trusts no proxy.
app.set("trust proxy", config.trustProxy);
app.set("query parser", "simple");
app.disable("x-powered-by");

app.use(requestContext);
app.use(helmet());

app.use(
  cors({
    // Exact allowlist. Unknown origins get no CORS headers, so browsers
    // refuse the response and refuse to send credentialed preflights.
    origin: (origin, callback) => callback(null, !origin || isAllowedOrigin(origin)),
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "X-Requested-With", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id", "RateLimit", "RateLimit-Policy", "Retry-After"],
    maxAge: 600,
  })
);

app.use(express.json({ limit: "10kb", strict: true }));
app.use(cookieParser());

// Health check: before the rate limiter so probes are never throttled.
app.get("/api/health", (_req, res) => {
  const database = isDBConnected() ? "connected" : "disconnected";
  const healthy = database === "connected";

  res.set("Cache-Control", "no-store");
  res.status(healthy ? 200 : 503).json({
    success: healthy,
    status: healthy ? "ok" : "degraded",
    database,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.use("/api", apiLimiter, csrfProtection);
app.use("/api/auth", authRoutes);
app.use("/api/materials", materialRoutes);

app.use(notFoundHandler);
app.use(errorMiddleware);

export default app;
