import { z } from "zod";

export const loginSchema = z.strictObject({
  username: z
    .string({ error: "Username is required" })
    .trim()
    .min(1, "Username is required")
    .max(100, "Username must be at most 100 characters"),
  // Not trimmed: whitespace can be part of a password. bcrypt only uses the
  // first 72 bytes, so cap the input to keep hashing cost bounded.
  password: z
    .string({ error: "Password is required" })
    .min(1, "Password is required")
    .max(200, "Password must be at most 200 characters"),
});
