import { createHash, timingSafeEqual } from "node:crypto";
import bcrypt from "bcrypt";

import config from "../config/env.js";
import asyncHandler from "../utils/asyncHandler.js";
import { ApiError } from "../utils/apiError.js";
import { signAdminToken, verifyAdminToken } from "../utils/authToken.js";
import { startAdminSession, endAdminSession } from "../utils/adminSession.js";
import { clearAuthCookie, getAuthCookie, setAuthCookie } from "../utils/cookies.js";
import logger from "../utils/logger.js";

const digest = (value) => createHash("sha256").update(value, "utf8").digest();

const expectedUsernameDigest = digest(config.admin.username);

// Constant-time comparison; hashing first makes the lengths equal.
const usernameMatches = (username) =>
  timingSafeEqual(digest(username), expectedUsernameDigest);

// POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
  const { username, password } = req.validated.body;

  // Always run bcrypt so a wrong username takes as long as a wrong password.
  const passwordMatches = await bcrypt.compare(password, config.admin.passwordHash);
  const isValid = usernameMatches(username) && passwordMatches;

  if (!isValid) {
    logger.warn("admin login failed", { requestId: req.id, ip: req.ip });
    throw new ApiError(401, "Invalid username or password");
  }

  // Starting a new session invalidates the admin's session on any other device.
  const sid = await startAdminSession(config.admin.username);
  const { token, expiresAt } = signAdminToken(config.admin.username, sid);
  setAuthCookie(res, token, expiresAt);

  logger.info("admin login succeeded", { requestId: req.id, ip: req.ip });

  res.status(200).json({
    success: true,
    message: "Logged in successfully",
    data: {
      user: { username: config.admin.username, role: "admin" },
      expiresAt,
    },
  });
});

// GET /api/auth/me
export const me = (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      authenticated: true,
      user: { username: req.admin.username, role: req.admin.role },
      expiresAt: req.admin.expiresAt,
    },
  });
};

// POST /api/auth/logout
export const logout = asyncHandler(async (req, res) => {
  // Also end the session server-side, so a copied cookie stops working too.
  const token = getAuthCookie(req);
  if (token) {
    try {
      const session = verifyAdminToken(token);
      await endAdminSession(session.username, session.sid);
    } catch {
      // Invalid or expired token: nothing to end.
    }
  }

  clearAuthCookie(res);

  res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
});
