# Material Management System — Backend API

Express 5 + MongoDB API for a single combined IN/OUT material register.
Anyone can read the register. Only the admin can create, edit or delete rows.

## Setup

```bash
npm install
cp .env.example .env
npm run gen-secret        # paste the output into JWT_SECRET
npm run hash-password     # paste the printed line into ADMIN_PASSWORD_HASH
npm run db:sync-indexes   # create indexes and drop ones from old schemas
npm run dev               # or: npm start
```

The server checks every environment variable at startup and exits with a list of problems if any is missing or invalid. See [.env.example](.env.example).

`npm test` runs the integration tests. They use a separate database, `material_management_test` (override it with `TEST_MONGODB_URI`), and empty it before and after the run.

## Register fields

| Field | Required | Rule |
|---|---|---|
| `date` | yes | `YYYY-MM-DD` calendar date, stored as UTC midnight, so it never shifts with timezone |
| `time` | yes | `HH:mm`, 24-hour |
| `description` | yes | trimmed text, max 500 characters |
| `qty` | yes | number > 0, sent as a JSON number or a decimal string such as `"2.5"` |
| `type` | yes | exactly `IN` or `OUT` |
| `techName` | yes | trimmed text, max 120 characters |
| `pageNo` | yes | trimmed text, max 50 characters; leading zeroes are kept |
| `gatepassNo` | no | text, max 80 characters; blank, `null` or omitted is stored as `""` |
| `invoiceNo` | no | text, max 80 characters; blank, `null` or omitted is stored as `""` |
| `location` | yes | trimmed text, max 160 characters |

The API rejects any field not in this table, including `_id`, `createdAt` and `updatedAt`.

## API

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/health` | public (returns 503 if the database is down) |
| POST | `/api/auth/login` | public, rate-limited |
| GET | `/api/auth/me` | admin |
| POST | `/api/auth/logout` | anyone (only clears the cookie) |
| GET | `/api/materials` | public |
| GET | `/api/materials/stats` | public; counts and qty totals per IN/OUT; optional `today=YYYY-MM-DD` adds `todayCount` |
| GET | `/api/materials/:id` | public |
| POST | `/api/materials` | admin |
| PUT | `/api/materials/:id` | admin; partial update; required fields cannot be cleared |
| DELETE | `/api/materials/:id` | admin |

`GET /api/materials` accepts these query parameters:

- `page` (default 1)
- `limit` (default 25, max 100)
- `type`: `IN`, `OUT` or `ALL`
- `from`, `to`: `YYYY-MM-DD`, both inclusive
- `search`: max 100 characters; case-insensitive match on description, tech name, page no., gatepass no., invoice no. and location
- `sortBy`: `date`, `createdAt`, `updatedAt`, `qty`, `type`, `description`, `techName`, `pageNo` or `location`
- `order`: `asc` or `desc`

The response has `data` (the rows) and `pagination` (`page`, `limit`, `total`, `totalPages`, `hasNextPage`, `hasPrevPage`).

Errors use this shape:

```json
{ "success": false, "message": "Validation failed", "errors": { "techName": "Tech Name is required" }, "requestId": "…" }
```

## Frontend requirements

Every request must send cookies, using `credentials: "include"` (fetch) or `withCredentials: true` (Axios).

Every POST, PUT and DELETE must also send the header `X-Requested-With: XMLHttpRequest`. This is part of the CSRF protection, and requests without it get a 403. The header applies to login and logout too.

```js
fetch(`${API}/api/materials`, {
  method: "POST",
  credentials: "include",
  headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
  body: JSON.stringify(row),
});
```

When testing with Postman or curl, add the same header to POST, PUT and DELETE requests.

## Security model

- **Session.** The admin session is an HS256 JWT in an HttpOnly cookie. It lasts `JWT_EXPIRES_IN` (default 8h) and slides: once more than half of it has passed, the next admin request gets a fresh cookie, so an active admin stays signed in and only inactivity ends the session. Only one admin session is valid at a time; logging in on another device signs out the previous one. The cookie expires with the token, is `Secure` in production and uses `Path=/`. The token is never returned in a JSON response.
- **Invalidating sessions.** Changing `ADMIN_PASSWORD_HASH` or `ADMIN_USERNAME` invalidates every existing session. Changing `JWT_SECRET` also does.
- **CSRF.** For POST, PUT and DELETE requests, the browser's `Origin` (or `Referer`) must be in `FRONTEND_ORIGIN`, and the custom header above is required.
- **CORS.** Only the exact origins in `FRONTEND_ORIGIN`, plus the production frontend `https://in-out-inventory-frontend.netlify.app` (built into `config/env.js`), get CORS headers. Wildcards are refused at startup.
- **Hosting topology.**
  - If the frontend and API are on the same site (for example `app.example.com` and `api.example.com`), use `COOKIE_SAMESITE=lax`.
  - If they are on different sites, use `COOKIE_SAMESITE=none` with HTTPS.
- **Rate limits.**
  - Login is limited per IP and per username.
  - All other `/api` routes share a general limit (`API_RATE_LIMIT_MAX` per `API_RATE_LIMIT_WINDOW_MINUTES`, default 300 per 15 minutes). Auth routes are not counted against it, so a busy register never blocks signing in.
  - The limiter keeps its counts in memory, so with more than one instance you need a shared store such as Redis.
- **Other protections.** Helmet headers, a 10 KB JSON body limit, strict query parsing and 5-second database query timeouts.
- **Errors.** Production errors never include stack traces.
- **Logs.** Each request is logged as one line of JSON with a request ID. Bodies, query strings, cookies and secrets are never logged.

## Deployment checklist

- [ ] Set `NODE_ENV=production` and serve over HTTPS.
- [ ] Set `TRUST_PROXY` to the number of proxies in front of the app.
- [ ] Use a unique `JWT_SECRET` and admin password for each environment.
- [ ] Give the MongoDB user read/write access to this database only, and restrict network access to it.
- [ ] Run `npm run db:sync-indexes` after each deploy that changes the schema.
- [ ] Point the load balancer or monitoring health check at `/api/health`.
- [ ] Schedule backups (e.g. `mongodump`) and test a restore.
- [ ] The process shuts down gracefully on `SIGTERM`/`SIGINT`, with a 10-second limit. Make sure your process manager sends `SIGTERM`.

## Keeping the API awake (Render free plan)

Render's free instances sleep after about 15 minutes without traffic, and the first request then takes up to a minute. `.github/workflows/keep-alive.yml` pings `/api/health` every 10 minutes from GitHub Actions to prevent that. Update `API_URL` in that file if the backend URL changes. One always-on free service uses about 744 of Render's 750 free instance hours per month.
