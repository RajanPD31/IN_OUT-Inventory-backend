import { z } from "zod";

import {
  FIELD_LIMITS,
  MATERIAL_TYPES,
  MAX_QTY,
  TIME_PATTERN,
} from "../models/Material.js";
import { parseDateOnly } from "../utils/dateOnly.js";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const DATE_ONLY_MESSAGE = "must be a valid date in YYYY-MM-DD format";

const typeError = (label, expected) => (issue) =>
  issue.input === undefined || issue.input === null
    ? `${label} is required`
    : `${label} must be ${expected}`;

const dateOnly = (label) =>
  z
    .string({ error: typeError(label, "a date string (YYYY-MM-DD)") })
    .trim()
    .transform((value, ctx) => {
      const date = parseDateOnly(value);
      if (!date) {
        ctx.addIssue({ code: "custom", message: `${label} ${DATE_ONLY_MESSAGE}` });
        return z.NEVER;
      }
      return date;
    });

const requiredText = (label, max) =>
  z
    .string({ error: typeError(label, "text") })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

// Optional fields accept a string, "", null or omission; all normalise to "".
const optionalText = (label, max) =>
  z
    .string({ error: `${label} must be text` })
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .nullable()
    .optional();

// Accept a JSON number, or a plain decimal string from form inputs. Anything
// else (booleans, "", "1e3", " ", null) is rejected rather than coerced.
const qty = z.preprocess(
  (value) =>
    typeof value === "string" && /^\s*\d+(\.\d+)?\s*$/.test(value)
      ? Number(value)
      : value,
  z
    .number({ error: typeError("Qty", "a number") })
    .gt(0, "Qty must be greater than zero")
    .max(MAX_QTY, `Qty must be at most ${MAX_QTY}`)
);

const materialFields = {
  date: dateOnly("Date"),
  time: z
    .string({ error: typeError("Time", "text") })
    .trim()
    .regex(TIME_PATTERN, "Time must be in 24-hour HH:mm format"),
  description: requiredText("Description", FIELD_LIMITS.description),
  qty,
  type: z.enum(MATERIAL_TYPES, {
    error: (issue) =>
      issue.input === undefined || issue.input === null
        ? "IN/OUT is required"
        : "IN/OUT must be exactly IN or OUT",
  }),
  techName: requiredText("Tech Name", FIELD_LIMITS.techName),
  pageNo: requiredText("Page No.", FIELD_LIMITS.pageNo),
  gatepassNo: optionalText("Gatepass No.", FIELD_LIMITS.gatepassNo),
  invoiceNo: optionalText("Invoice No.", FIELD_LIMITS.invoiceNo),
  location: requiredText("Location", FIELD_LIMITS.location),
};

const normalizeOptional = (data) => {
  const result = { ...data };
  for (const key of ["gatepassNo", "invoiceNo"]) {
    if (key in result) result[key] = result[key] ?? "";
  }
  return result;
};

export const createMaterialSchema = z
  .strictObject(materialFields)
  .transform((data) =>
    normalizeOptional({ gatepassNo: "", invoiceNo: "", ...data })
  );

// Partial update: only allowlisted fields, each validated with the same rule
// as on create, so required fields can never be cleared. The merged record is
// validated again by Mongoose before it is saved.
export const updateMaterialSchema = z
  .strictObject(materialFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  })
  .transform(normalizeOptional);

export const materialIdParamsSchema = z.object({
  id: z.string().regex(OBJECT_ID_PATTERN, "Invalid record ID"),
});

export const SORT_FIELDS = Object.freeze([
  "date",
  "createdAt",
  "updatedAt",
  "qty",
  "type",
  "description",
  "techName",
  "pageNo",
  "location",
]);

const positiveIntParam = (label, max) =>
  z
    .string({ error: `${label} must be a single value` })
    .regex(/^\d+$/, `${label} must be a whole number`)
    .transform(Number)
    .pipe(
      z
        .number()
        .int()
        .min(1, `${label} must be at least 1`)
        .max(max, `${label} must be at most ${max}`)
    );

const emptyToUndefined = (value) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

export const MAX_PAGE_SIZE = 100;

// Unknown query parameters are ignored; known ones are strictly typed so no
// array, object or operator can reach a database query.
export const listMaterialsQuerySchema = z
  .object({
    page: z.preprocess(emptyToUndefined, positiveIntParam("page", 100_000).default(1)),
    limit: z.preprocess(
      emptyToUndefined,
      positiveIntParam("limit", MAX_PAGE_SIZE).default(25)
    ),
    type: z.preprocess(
      (value) => (value === "ALL" ? undefined : emptyToUndefined(value)),
      z.enum(MATERIAL_TYPES, { error: "type must be IN, OUT or ALL" }).optional()
    ),
    from: z.preprocess(emptyToUndefined, dateOnly("from").optional()),
    to: z.preprocess(emptyToUndefined, dateOnly("to").optional()),
    search: z.preprocess(
      emptyToUndefined,
      z
        .string({ error: "search must be a single value" })
        .trim()
        .max(100, "search must be at most 100 characters")
        .optional()
    ),
    sortBy: z.preprocess(
      emptyToUndefined,
      z
        .enum(SORT_FIELDS, { error: `sortBy must be one of: ${SORT_FIELDS.join(", ")}` })
        .default("date")
    ),
    order: z.preprocess(
      emptyToUndefined,
      z.enum(["asc", "desc"], { error: "order must be asc or desc" }).default("desc")
    ),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    path: ["from"],
    message: "from must be on or before to",
  });

// GET /api/materials/stats. "today" is the caller's local calendar date, so
// the "entries today" count matches what the user sees as today.
export const materialStatsQuerySchema = z.object({
  today: z.preprocess(emptyToUndefined, dateOnly("today").optional()),
});
