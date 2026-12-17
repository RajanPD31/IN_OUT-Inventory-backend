import jwt from "jsonwebtoken";

import { ApiError } from "../utils/apiError.js";
import { isCurrentAdminSession } from "../utils/adminSession.js";
import { ADMIN_ROLE, signAdminToken, verifyAdminToken } from "../utils/authToken.js";
import { clearAuthCookie, getAuthCookie, setAuthCookie } from "../utils/cookies.js";

export const SESSION_REPLACED_MESSAGE =
  "You were logged out because this admin account signed in on another device";

// Authorization boundary for every write. Hidden frontend buttons are not.
export const requireAdmin = async (req, res, next) => {
  const token = getAuthCookie(req);

  if (!token) {
    return next(new ApiError(401, "Authentication required"));
  }

  let session;
  try {
    session = verifyAdminToken(token);
  } catch (error) {
    clearAuthCookie(res);
    const message =
      error instanceof jwt.TokenExpiredError
        ? "Session expired, please log in again"
        : "Invalid session, please log in again";
    return next(new ApiError(401, message));
  }

  if (!session.isCurrentCredential) {
    clearAuthCookie(res);
    return next(new ApiError(401, "Invalid session, please log in again"));
  }

  if (session.role !== ADMIN_ROLE) {
    return next(new ApiError(403, "You do not have permission to perform this action"));
  }

  // Only the most recent login is valid: a login elsewhere replaces it.
  let isCurrent;
  try {
    isCurrent = await isCurrentAdminSession(session.username, session.sid);
  } catch (error) {
    return next(error);
  }
  if (!isCurrent) {
    clearAuthCookie(res);
    return next(new ApiError(401, SESSION_REPLACED_MESSAGE));
  }

  // Sliding session: once more than half the token's lifetime has passed,
  // issue a fresh token for the same session. An admin who keeps using the app
  // stays signed in; only real inactivity (or a login elsewhere) ends it.
  let { expiresAt } = session;
  const lifetimeMs = session.expiresAt - session.issuedAt;
  if (lifetimeMs > 0 && session.expiresAt - Date.now() < lifetimeMs / 2) {
    const renewed = signAdminToken(session.username, session.sid);
    setAuthCookie(res, renewed.token, renewed.expiresAt);
    expiresAt = renewed.expiresAt;
  }

  req.admin = {
    username: session.username,
    role: session.role,
    expiresAt,
  };
  next();
};
