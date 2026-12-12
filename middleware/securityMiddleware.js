import { rateLimit, ipKeyGenerator } from "express-rate-limit";

import config from "../config/env.js";
import { ApiError } from "../utils/apiError.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const allowedOrigins = new Set(config.frontendOrigins);

export const isAllowedOrigin = (origin) => allowedOrigins.has(origin);

const originOf = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

/**
 * CSRF protection for cookie-authenticated, state-changing requests:
 *  1. If the browser sends Origin (or Referer), it must be an allowed origin.
 *  2. A custom X-Requested-With header is required. Browsers cannot attach
 *     it cross-site without a CORS preflight, which CORS denies for any
 *     origin outside FRONTEND_ORIGIN, so forged form/image requests fail.
 */
export const csrfProtection = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("origin") ?? originOf(req.get("referer"));

  if (origin && !isAllowedOrigin(origin)) {
    return next(new ApiError(403, "Request origin is not allowed"));
  }

  if (req.get("x-requested-with") !== "XMLHttpRequest") {
    return next(new ApiError(403, "Missing or invalid X-Requested-With header"));
  }

  next();
};

const rateLimitHandler = (message) => (_req, _res, next) =>
  next(new ApiError(429, message));

// NOTE: the default in-memory store counts per process. When running more
// than one instance, configure a shared store (e.g. Redis).
// Auth routes are skipped: login has its own stricter per-IP and per-account
// limiters, and /me and /logout are cheap. This way heavy register use can
// never lock an admin out of signing in or checking their session.
export const apiLimiter = rateLimit({
  windowMs: config.rateLimit.apiWindowMs,
  limit: config.rateLimit.apiMax,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => req.path.startsWith("/auth/"),
  handler: rateLimitHandler("Too many requests, please try again later"),
});

// Per-IP throttle on login. Successful logins do not count.
export const loginIpLimiter = rateLimit({
  windowMs: config.rateLimit.loginWindowMs,
  limit: config.rateLimit.loginMax,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: rateLimitHandler("Too many login attempts, please try again later"),
});

// Per-account throttle, so a distributed attack on one username is slowed
// even across many IPs. Looser than the per-IP limit to limit lockout abuse.
export const loginAccountLimiter = rateLimit({
  windowMs: config.rateLimit.loginWindowMs,
  limit: config.rateLimit.loginMax * 4,
  standardHeaders: false,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const username = req.body?.username;
    return typeof username === "string" && username.trim()
      ? `account:${username.trim().toLowerCase().slice(0, 100)}`
      : `ip:${ipKeyGenerator(req.ip)}`;
  },
  handler: rateLimitHandler("Too many login attempts, please try again later"),
});

// Authentication responses must never be cached by browsers or proxies.
export const noStore = (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
};
