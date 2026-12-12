import { randomBytes } from "node:crypto";

import AdminSession from "../models/AdminSession.js";

const QUERY_TIMEOUT_MS = 5_000;

// Single active session per admin: the database holds the one valid session
// ID, and every admin request checks its token's ID against it. Reading it
// from the database (not a memory cache) keeps this correct across restarts
// and with more than one server instance.

export const startAdminSession = async (username) => {
  const sid = randomBytes(18).toString("base64url");
  await AdminSession.findByIdAndUpdate(username, { sid }, { upsert: true }).maxTimeMS(QUERY_TIMEOUT_MS);
  return sid;
};

export const isCurrentAdminSession = async (username, sid) => {
  if (typeof sid !== "string" || !sid) return false;
  const current = await AdminSession.findById(username).select("sid").lean().maxTimeMS(QUERY_TIMEOUT_MS);
  return current?.sid === sid;
};

// Only ends the session if it is still the current one, so logging out on an
// old device cannot sign out the device that replaced it.
export const endAdminSession = async (username, sid) => {
  if (typeof sid !== "string" || !sid) return;
  await AdminSession.deleteOne({ _id: username, sid }).maxTimeMS(QUERY_TIMEOUT_MS);
};
