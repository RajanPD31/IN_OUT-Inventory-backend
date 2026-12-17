import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";

import config from "../config/env.js";

const ALGORITHM = "HS256";
export const ADMIN_ROLE = "admin";

// Changes whenever ADMIN_PASSWORD_HASH is rotated, which invalidates every
// session issued under the old password.
const credentialVersion = createHash("sha256")
  .update(config.admin.passwordHash)
  .digest("base64url")
  .slice(0, 16);

// `sid` ties the token to one server-side session (see utils/adminSession.js).
export const signAdminToken = (username, sid) => {
  const token = jwt.sign({ role: ADMIN_ROLE, cv: credentialVersion, sid }, config.jwt.secret, {
    algorithm: ALGORITHM,
    expiresIn: config.jwt.expiresIn,
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
    subject: username,
  });

  const { exp } = jwt.decode(token);

  return { token, expiresAt: new Date(exp * 1000) };
};

/**
 * Verify signature, algorithm, expiry, issuer and audience, then the claims
 * that bind the token to the currently configured admin.
 * Throws jsonwebtoken errors for invalid/expired tokens.
 */
export const verifyAdminToken = (token) => {
  const payload = jwt.verify(token, config.jwt.secret, {
    algorithms: [ALGORITHM],
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
  });

  return {
    username: payload.sub,
    role: payload.role,
    sid: payload.sid,
    issuedAt: new Date(payload.iat * 1000),
    expiresAt: new Date(payload.exp * 1000),
    isCurrentCredential:
      payload.sub === config.admin.username && payload.cv === credentialVersion,
  };
};
