import config from "../config/env.js";

// Setting and clearing must use identical name/path/flags, or browsers keep
// the old cookie.
const baseCookieOptions = Object.freeze({
  httpOnly: true,
  secure: config.cookie.secure,
  sameSite: config.cookie.sameSite,
  path: "/",
});

export const setAuthCookie = (res, token, expiresAt) => {
  res.cookie(config.cookie.name, token, {
    ...baseCookieOptions,
    expires: expiresAt,
  });
};

export const clearAuthCookie = (res) => {
  res.clearCookie(config.cookie.name, baseCookieOptions);
};

export const getAuthCookie = (req) => {
  const value = req.cookies?.[config.cookie.name];
  return typeof value === "string" && value.length > 0 ? value : null;
};
