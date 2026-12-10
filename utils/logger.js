import config from "../config/env.js";

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = LEVELS[config.logLevel];

// Keys whose values must never reach the logs, wherever they appear.
const REDACTED_KEYS = /pass(word)?|secret|token|cookie|authorization|hash|jwt/i;

const sanitize = (value, depth = 0) => {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      ...(value.code !== undefined && { code: value.code }),
      ...(!config.isProduction && { stack: value.stack }),
    };
  }

  if (value === null || typeof value !== "object" || depth > 4) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitize(item, depth + 1));
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      REDACTED_KEYS.test(key) ? "[REDACTED]" : sanitize(item, depth + 1),
    ])
  );
};

const write = (level, message, fields = {}) => {
  if (LEVELS[level] < threshold) return;

  const line = JSON.stringify({
    time: new Date().toISOString(),
    level,
    message,
    ...sanitize(fields),
  });

  if (LEVELS[level] >= LEVELS.warn) {
    process.stderr.write(`${line}\n`);
  } else {
    process.stdout.write(`${line}\n`);
  }
};

const logger = {
  debug: (message, fields) => write("debug", message, fields),
  info: (message, fields) => write("info", message, fields),
  warn: (message, fields) => write("warn", message, fields),
  error: (message, fields) => write("error", message, fields),
};

export default logger;
