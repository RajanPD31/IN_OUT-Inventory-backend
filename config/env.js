import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

const DURATION_PATTERN = /^\d+(ms|s|m|h|d)?$/;

// Production frontend(s), always allowed in addition to FRONTEND_ORIGIN, so a
// missing or stale FRONTEND_ORIGIN on the host cannot lock the live site out.
const BUILT_IN_FRONTEND_ORIGINS = Object.freeze(["https://in-out-inventory-frontend.netlify.app"]);
const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),

    MONGODB_URI: z
      .string()
      .trim()
      .regex(/^mongodb(\+srv)?:\/\//, "must be a mongodb:// or mongodb+srv:// URI"),

    ADMIN_USERNAME: z.string().trim().min(3).max(100),
    ADMIN_PASSWORD_HASH: z
      .string()
      .trim()
      .regex(BCRYPT_HASH_PATTERN, "must be a bcrypt hash (run: npm run hash-password)"),

    JWT_SECRET: z
      .string()
      .min(32, "must be at least 32 characters (run: npm run gen-secret)"),
    JWT_EXPIRES_IN: z
      .string()
      .trim()
      .regex(DURATION_PATTERN, "must look like 30m, 8h, 1d")
      .default("30m"),

    COOKIE_NAME: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]+$/, "may contain only letters, digits, _ and -")
      .default("adminToken"),
    COOKIE_SAMESITE: z.enum(["strict", "lax", "none"]).default("lax"),
    COOKIE_SECURE: z.enum(["true", "false"]).optional(),

    // Comma-separated list of exact origins, e.g. https://app.example.com
    FRONTEND_ORIGIN: z
      .string()
      .trim()
      .min(1)
      .transform((value) =>
        value
          .split(",")
          .map((origin) => origin.trim().replace(/\/+$/, ""))
          .filter(Boolean)
      )
      .pipe(
        z
          .array(z.url({ protocol: /^https?$/ }))
          .min(1)
          .refine((origins) => !origins.includes("*"), "wildcard origin is not allowed")
      ),

    // Number of reverse-proxy hops in front of the app (0 = none).
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),

    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(5),
    LOGIN_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().min(1).default(15),
    API_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
    API_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().min(1).default(15),

    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  })
  .superRefine((env, ctx) => {
    const secure =
      env.COOKIE_SECURE !== undefined
        ? env.COOKIE_SECURE === "true"
        : env.NODE_ENV === "production";

    if (env.COOKIE_SAMESITE === "none" && !secure) {
      ctx.addIssue({
        code: "custom",
        path: ["COOKIE_SAMESITE"],
        message: "SameSite=None requires a Secure cookie (COOKIE_SECURE=true)",
      });
    }

    if (env.NODE_ENV === "production") {
      if (!secure) {
        ctx.addIssue({
          code: "custom",
          path: ["COOKIE_SECURE"],
          message: "cookies must be Secure in production",
        });
      }

      if (/replace_with|change_this/i.test(env.JWT_SECRET + env.ADMIN_USERNAME)) {
        ctx.addIssue({
          code: "custom",
          path: ["JWT_SECRET"],
          message: "placeholder values are not allowed in production",
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("\n");

  // Logger depends on env, so write directly. Never print the values themselves.
  process.stderr.write(`Invalid environment configuration:\n${problems}\n`);
  process.exit(1);
}

const env = parsed.data;

const config = Object.freeze({
  nodeEnv: env.NODE_ENV,
  isProduction: env.NODE_ENV === "production",
  port: env.PORT,
  mongodbUri: env.MONGODB_URI,
  admin: Object.freeze({
    username: env.ADMIN_USERNAME,
    passwordHash: env.ADMIN_PASSWORD_HASH,
  }),
  jwt: Object.freeze({
    secret: env.JWT_SECRET,
    expiresIn: env.JWT_EXPIRES_IN,
    issuer: "material-management-api",
    audience: "material-management-admin",
  }),
  cookie: Object.freeze({
    name: env.COOKIE_NAME,
    sameSite: env.COOKIE_SAMESITE,
    secure:
      env.COOKIE_SECURE !== undefined
        ? env.COOKIE_SECURE === "true"
        : env.NODE_ENV === "production",
  }),
  frontendOrigins: Object.freeze([...new Set([...env.FRONTEND_ORIGIN, ...BUILT_IN_FRONTEND_ORIGINS])]),
  trustProxy: env.TRUST_PROXY,
  rateLimit: Object.freeze({
    loginMax: env.LOGIN_RATE_LIMIT_MAX,
    loginWindowMs: env.LOGIN_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
    apiMax: env.API_RATE_LIMIT_MAX,
    apiWindowMs: env.API_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
  }),
  logLevel: env.LOG_LEVEL,
});

export default config;
