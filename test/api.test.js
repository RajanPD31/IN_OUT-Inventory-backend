// Integration tests against a real MongoDB using a dedicated test database.
// Requires MongoDB at TEST_MONGODB_URI (default: local). Run: npm test
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";

const ADMIN_PASSWORD = "correct-horse-battery-staple";
const ORIGIN = "http://localhost:5173";

Object.assign(process.env, {
  NODE_ENV: "test",
  MONGODB_URI:
    process.env.TEST_MONGODB_URI ?? "mongodb://127.0.0.1:27017/material_management_test",
  ADMIN_USERNAME: "admin",
  ADMIN_PASSWORD_HASH: bcrypt.hashSync(ADMIN_PASSWORD, 4),
  JWT_SECRET: "test-secret-that-is-definitely-longer-than-32-chars",
  JWT_EXPIRES_IN: "30m",
  COOKIE_NAME: "adminToken",
  FRONTEND_ORIGIN: ORIGIN,
  LOGIN_RATE_LIMIT_MAX: "4",
  LOG_LEVEL: "error",
});

const { default: app } = await import("../app.js");
const { connectDB, disconnectDB } = await import("../config/db.js");
const { default: Material } = await import("../models/Material.js");
const { default: AdminSession } = await import("../models/AdminSession.js");

let server;
let baseUrl;
let adminCookie;

const request = async (method, path, { body, cookie, headers = {} } = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Origin: ORIGIN,
      ...(method !== "GET" && { "X-Requested-With": "XMLHttpRequest" }),
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...(cookie && { Cookie: cookie }),
      ...headers,
    },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, json: text ? JSON.parse(text) : null };
};

const loginAsAdmin = async () => {
  const res = await request("POST", "/api/auth/login", {
    body: { username: "admin", password: ADMIN_PASSWORD },
  });
  assert.equal(res.status, 200);
  return res.headers.get("set-cookie").split(";")[0];
};

const validRow = (overrides = {}) => ({
  date: "2026-12-10",
  time: "12:30",
  description: "Copper cable",
  qty: 25,
  type: "OUT",
  techName: "Amit Kumar",
  pageNo: "012",
  gatepassNo: "",
  invoiceNo: "",
  location: "Plant 2",
  ...overrides,
});

before(async () => {
  await connectDB();
  await Material.deleteMany({});
  await AdminSession.deleteMany({});
  await Material.syncIndexes();
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await Material.deleteMany({});
  await AdminSession.deleteMany({});
  await new Promise((resolve) => server.close(resolve));
  await disconnectDB();
});

describe("health", () => {
  test("reports database status", async () => {
    const res = await request("GET", "/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.json.database, "connected");
  });
});

describe("auth", () => {
  test("rejects wrong credentials with a generic message", async () => {
    const wrongUser = await request("POST", "/api/auth/login", {
      body: { username: "nobody", password: ADMIN_PASSWORD },
    });
    const wrongPass = await request("POST", "/api/auth/login", {
      body: { username: "admin", password: "nope" },
    });
    assert.equal(wrongUser.status, 401);
    assert.equal(wrongPass.status, 401);
    assert.equal(wrongUser.json.message, wrongPass.json.message);
  });

  test("rejects unknown login fields", async () => {
    const res = await request("POST", "/api/auth/login", {
      body: { username: "admin", password: "x", role: "admin" },
    });
    assert.equal(res.status, 400);
    assert.equal(res.json.errors.role, "Unknown field");
  });

  test("logs in and sets a hardened cookie, never returning the token", async () => {
    const res = await request("POST", "/api/auth/login", {
      body: { username: "admin", password: ADMIN_PASSWORD },
    });
    assert.equal(res.status, 200);
    const setCookie = res.headers.get("set-cookie");
    assert.match(setCookie, /^adminToken=/);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /Path=\//);
    assert.match(setCookie, /SameSite=Lax/i);
    assert.match(setCookie, /Expires=/);
    assert.equal(res.headers.get("cache-control"), "no-store");
    const token = setCookie.split(";")[0].split("=")[1];
    assert.ok(!JSON.stringify(res.json).includes(token));
    adminCookie = setCookie.split(";")[0];
  });

  test("/me requires a valid session", async () => {
    assert.equal((await request("GET", "/api/auth/me")).status, 401);
    assert.equal(
      (await request("GET", "/api/auth/me", { cookie: "adminToken=garbage" })).status,
      401
    );
    const ok = await request("GET", "/api/auth/me", { cookie: adminCookie });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.data.user.username, "admin");
  });

  test("logout clears the cookie", async () => {
    const res = await request("POST", "/api/auth/logout", { cookie: adminCookie });
    assert.equal(res.status, 200);
    assert.match(res.headers.get("set-cookie"), /adminToken=;.*Expires=Thu, 01 Jan 1970/);
  });
});

describe("CSRF and CORS", () => {
  test("blocks state-changing requests from other origins", async () => {
    const res = await request("POST", "/api/materials", {
      cookie: adminCookie,
      body: validRow(),
      headers: { Origin: "https://evil.example" },
    });
    assert.equal(res.status, 403);
  });

  test("blocks state-changing requests without X-Requested-With", async () => {
    const res = await request("POST", "/api/materials", {
      cookie: adminCookie,
      body: validRow(),
      headers: { "X-Requested-With": "" },
    });
    assert.equal(res.status, 403);
  });

  test("only allowlisted origins receive CORS headers", async () => {
    const good = await request("GET", "/api/materials");
    assert.equal(good.headers.get("access-control-allow-origin"), ORIGIN);
    assert.equal(good.headers.get("access-control-allow-credentials"), "true");
    const bad = await request("GET", "/api/materials", { headers: { Origin: "https://evil.example" } });
    assert.equal(bad.headers.get("access-control-allow-origin"), null);
  });

  test("the production Netlify frontend is always allowed", async () => {
    const live = "https://in-out-inventory-frontend.netlify.app";
    const read = await request("GET", "/api/materials", { headers: { Origin: live } });
    assert.equal(read.headers.get("access-control-allow-origin"), live);

    const preflight = await fetch(`${baseUrl}/api/materials`, {
      method: "OPTIONS",
      headers: {
        Origin: live,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type,x-requested-with",
      },
    });
    assert.equal(preflight.headers.get("access-control-allow-origin"), live);
    assert.equal(preflight.headers.get("access-control-allow-credentials"), "true");

    // Writes from it pass the CSRF origin check (and then need a session).
    const write = await request("POST", "/api/materials", { body: validRow(), headers: { Origin: live } });
    assert.equal(write.status, 401);
  });
});

describe("materials", () => {
  let createdId;

  // The auth tests logged out, which ends that session server-side.
  before(async () => {
    adminCookie = await loginAsAdmin();
  });

  test("public cannot write", async () => {
    assert.equal((await request("POST", "/api/materials", { body: validRow() })).status, 401);
  });

  test("admin creates a row; optional fields may be blank or omitted", async () => {
    const blank = await request("POST", "/api/materials", { cookie: adminCookie, body: validRow() });
    assert.equal(blank.status, 201);
    assert.equal(blank.json.data.pageNo, "012");
    assert.equal(blank.json.data.date, "2026-12-10");
    createdId = blank.json.data.id;

    const { gatepassNo: _g, invoiceNo: _i, ...withoutOptional } = validRow({ type: "IN", qty: "2.5" });
    const omitted = await request("POST", "/api/materials", { cookie: adminCookie, body: withoutOptional });
    assert.equal(omitted.status, 201);
    assert.equal(omitted.json.data.gatepassNo, "");
    assert.equal(omitted.json.data.qty, 2.5);
  });

  test("required fields are enforced with field-level messages", async () => {
    const res = await request("POST", "/api/materials", {
      cookie: adminCookie,
      body: validRow({ techName: "   ", pageNo: undefined }),
    });
    assert.equal(res.status, 400);
    assert.equal(res.json.message, "Validation failed");
    assert.equal(res.json.errors.techName, "Tech Name is required");
    assert.equal(res.json.errors.pageNo, "Page No. is required");
  });

  for (const [field, value] of [
    ["date", "2026-02-30"],
    ["date", "10/12/2026"],
    ["time", "24:00"],
    ["time", "9:5"],
    ["type", "in"],
    ["qty", 0],
    ["qty", -1],
    ["qty", ""],
    ["qty", "1e3"],
    ["qty", true],
    ["qty", null],
    ["pageNo", 12],
    ["description", "x".repeat(501)],
  ]) {
    test(`rejects ${field}=${JSON.stringify(value).slice(0, 20)}`, async () => {
      const res = await request("POST", "/api/materials", {
        cookie: adminCookie,
        body: validRow({ [field]: value }),
      });
      assert.equal(res.status, 400);
      assert.ok(res.json.errors[field], `expected error for ${field}`);
    });
  }

  test("rejects unknown and system fields", async () => {
    const res = await request("POST", "/api/materials", {
      cookie: adminCookie,
      body: { ...validRow(), _id: "abc", createdAt: "x", isAdmin: true },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.json.errors).sort(), ["_id", "createdAt", "isAdmin"]);
  });

  test("rejects malformed JSON and malformed IDs", async () => {
    const json = await request("POST", "/api/materials", { cookie: adminCookie, body: "{bad" });
    assert.equal(json.status, 400);
    assert.equal((await request("GET", "/api/materials/not-an-id")).status, 400);
    assert.equal((await request("GET", "/api/materials/507f1f77bcf86cd799439011")).status, 404);
  });

  test("update changes only allowlisted fields and cannot clear required ones", async () => {
    const ok = await request("PUT", `/api/materials/${createdId}`, {
      cookie: adminCookie,
      body: { qty: 30, invoiceNo: "INV-7" },
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.data.qty, 30);
    assert.equal(ok.json.data.invoiceNo, "INV-7");
    assert.equal(ok.json.data.techName, "Amit Kumar");

    const clear = await request("PUT", `/api/materials/${createdId}`, {
      cookie: adminCookie,
      body: { location: "" },
    });
    assert.equal(clear.status, 400);

    const empty = await request("PUT", `/api/materials/${createdId}`, { cookie: adminCookie, body: {} });
    assert.equal(empty.status, 400);

    const system = await request("PUT", `/api/materials/${createdId}`, {
      cookie: adminCookie,
      body: { updatedAt: "2020-01-01" },
    });
    assert.equal(system.status, 400);
  });

  test("lists with pagination, filters, search and sort allowlist", async () => {
    await Material.insertMany(
      Array.from({ length: 5 }, (_, i) =>
        validRow({ date: new Date(Date.UTC(2026, 0, i + 1)), type: "IN", description: `Bolt ${i}` })
      )
    );

    const page = await request("GET", "/api/materials?limit=2&page=1");
    assert.equal(page.status, 200);
    assert.equal(page.json.data.length, 2);
    assert.equal(page.json.pagination.total, 7);
    assert.equal(page.json.pagination.totalPages, 4);
    assert.equal(page.json.data[0].date, "2026-12-10");

    const typed = await request("GET", "/api/materials?type=OUT");
    assert.ok(typed.json.data.every((row) => row.type === "OUT"));

    const ranged = await request("GET", "/api/materials?from=2026-01-02&to=2026-01-03");
    assert.equal(ranged.json.pagination.total, 2);

    const searched = await request("GET", "/api/materials?search=bolt%203");
    assert.equal(searched.json.pagination.total, 1);

    const regexy = await request("GET", "/api/materials?search=.*");
    assert.equal(regexy.json.pagination.total, 0);

    assert.equal((await request("GET", "/api/materials?limit=101")).status, 400);
    assert.equal((await request("GET", "/api/materials?sortBy=password")).status, 400);
    assert.equal((await request("GET", "/api/materials?type[$ne]=IN")).status, 200);
    assert.equal((await request("GET", "/api/materials?type=IN&type=OUT")).status, 400);
    assert.equal((await request("GET", "/api/materials?from=2026-02-01&to=2026-01-01")).status, 400);
  });

  test("stats returns per-type counts, qty totals and today's count", async () => {
    const stats = await request("GET", "/api/materials/stats?today=2026-01-03");
    assert.equal(stats.status, 200);

    const inTotal = (await request("GET", "/api/materials?type=IN")).json.pagination.total;
    const outTotal = (await request("GET", "/api/materials?type=OUT")).json.pagination.total;
    const { total, inCount, outCount, inQty, outQty, todayCount } = stats.json.data;

    assert.equal(total, 7);
    assert.equal(inCount, inTotal);
    assert.equal(outCount, outTotal);
    assert.equal(typeof inQty, "number");
    assert.equal(typeof outQty, "number");
    assert.equal(todayCount, 1);

    assert.equal((await request("GET", "/api/materials/stats")).json.data.todayCount, null);
    assert.equal((await request("GET", "/api/materials/stats?today=2026-02-30")).status, 400);
  });

  test("admin deletes a row; second delete is 404", async () => {
    const res = await request("DELETE", `/api/materials/${createdId}`, { cookie: adminCookie });
    assert.equal(res.status, 200);
    const again = await request("DELETE", `/api/materials/${createdId}`, { cookie: adminCookie });
    assert.equal(again.status, 404);
  });
});

describe("single active admin session", () => {
  test("a new login signs out the previous device", async () => {
    const laptop = await loginAsAdmin();
    const phone = await loginAsAdmin();

    const stale = await request("GET", "/api/auth/me", { cookie: laptop });
    assert.equal(stale.status, 401);
    assert.match(stale.json.message, /another device/);
    assert.match(stale.headers.get("set-cookie"), /adminToken=;/);

    assert.equal((await request("POST", "/api/materials", { cookie: laptop, body: validRow() })).status, 401);
    assert.equal((await request("GET", "/api/auth/me", { cookie: phone })).status, 200);
    assert.equal((await request("POST", "/api/materials", { cookie: phone, body: validRow() })).status, 201);
  });

  test("logging out an old device does not sign out the current one; logout ends the session", async () => {
    const laptop = await loginAsAdmin();
    const phone = await loginAsAdmin();

    await request("POST", "/api/auth/logout", { cookie: laptop });
    assert.equal((await request("GET", "/api/auth/me", { cookie: phone })).status, 200);

    await request("POST", "/api/auth/logout", { cookie: phone });
    assert.equal((await request("GET", "/api/auth/me", { cookie: phone })).status, 401);
  });
});

describe("sliding admin session", () => {
  test("renews the cookie once more than half the session has passed", async () => {
    const cookie = await loginAsAdmin();
    const { default: jwt } = await import("jsonwebtoken");
    const fresh = jwt.decode(cookie.split("=")[1]);

    // Fresh token: no renewal.
    const early = await request("GET", "/api/auth/me", { cookie });
    assert.equal(early.status, 200);
    assert.equal(early.headers.get("set-cookie"), null);

    // Same session, but 20 of its 30 minutes already used.
    const now = Math.floor(Date.now() / 1000);
    const aged = jwt.sign(
      { role: fresh.role, cv: fresh.cv, sid: fresh.sid, iat: now - 20 * 60, exp: now + 10 * 60 },
      process.env.JWT_SECRET,
      { algorithm: "HS256", issuer: fresh.iss, audience: fresh.aud, subject: fresh.sub }
    );
    const renewed = await request("GET", "/api/auth/me", { cookie: `adminToken=${aged}` });
    assert.equal(renewed.status, 200);
    const newCookie = renewed.headers.get("set-cookie");
    assert.match(newCookie, /^adminToken=/);
    assert.ok(new Date(renewed.json.data.expiresAt) - Date.now() > 25 * 60 * 1000);

    // The renewed token works and belongs to the same session.
    const next = await request("GET", "/api/auth/me", { cookie: newCookie.split(";")[0] });
    assert.equal(next.status, 200);
  });
});

describe("login rate limiting", () => {
  test("throttles repeated failed logins", async () => {
    let last;
    for (let i = 0; i < 4; i += 1) {
      last = await request("POST", "/api/auth/login", {
        body: { username: "admin", password: "wrong" },
      });
    }
    assert.equal(last.status, 429);
  });
});
