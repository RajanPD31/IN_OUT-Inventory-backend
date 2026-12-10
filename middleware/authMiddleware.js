import jwt from "jsonwebtoken";

import { ApiError } from "../utils/apiError.js";
import { ADMIN_ROLE, verifyAdminToken } from "../utils/authToken.js";
import { clearAuthCookie, getAuthCookie } from "../utils/cookies.js";

// Authorization boundary for every write. Hidden frontend buttons are not.
export const requireAdmin = (req, res, next) => {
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

  req.admin = {
    username: session.username,
    role: session.role,
    expiresAt: session.expiresAt,
  };
  next();
};
