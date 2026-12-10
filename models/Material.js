import mongoose from "mongoose";

import { formatDateOnly } from "../utils/dateOnly.js";

export const MATERIAL_TYPES = Object.freeze(["IN", "OUT"]);

// Shared with the Zod validator so both layers enforce the same contract.
export const FIELD_LIMITS = Object.freeze({
  description: 500,
  techName: 120,
  pageNo: 50,
  gatepassNo: 80,
  invoiceNo: 80,
  location: 160,
});

export const MAX_QTY = 1_000_000_000;

export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const isUtcMidnight = (value) =>
  value instanceof Date &&
  !Number.isNaN(value.getTime()) &&
  value.getUTCHours() === 0 &&
  value.getUTCMinutes() === 0 &&
  value.getUTCSeconds() === 0 &&
  value.getUTCMilliseconds() === 0;

const requiredText = (label, max) => ({
  type: String,
  required: [true, `${label} is required`],
  trim: true,
  maxlength: [max, `${label} must be at most ${max} characters`],
});

const optionalText = (label, max) => ({
  type: String,
  trim: true,
  default: "",
  maxlength: [max, `${label} must be at most ${max} characters`],
});

const materialSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: [true, "Date is required"],
      validate: {
        validator: isUtcMidnight,
        message: "Date must be a calendar date (YYYY-MM-DD)",
      },
    },
    time: {
      type: String,
      required: [true, "Time is required"],
      trim: true,
      match: [TIME_PATTERN, "Time must be in 24-hour HH:mm format"],
    },
    description: requiredText("Description", FIELD_LIMITS.description),
    qty: {
      type: Number,
      required: [true, "Qty is required"],
      validate: {
        validator: (value) => Number.isFinite(value) && value > 0 && value <= MAX_QTY,
        message: "Qty must be a finite number greater than zero",
      },
    },
    type: {
      type: String,
      required: [true, "IN/OUT is required"],
      enum: {
        values: MATERIAL_TYPES,
        message: "IN/OUT must be exactly IN or OUT",
      },
    },
    techName: requiredText("Tech Name", FIELD_LIMITS.techName),
    pageNo: requiredText("Page No.", FIELD_LIMITS.pageNo),
    gatepassNo: optionalText("Gatepass No.", FIELD_LIMITS.gatepassNo),
    invoiceNo: optionalText("Invoice No.", FIELD_LIMITS.invoiceNo),
    location: requiredText("Location", FIELD_LIMITS.location),
  },
  {
    timestamps: true,
    strict: "throw",
    versionKey: false,
    toJSON: {
      transform: (_doc, ret) => toMaterialResponse(ret),
    },
  }
);

// Default register order (newest first) and the common type filter.
materialSchema.index({ date: -1, time: -1, _id: -1 });
materialSchema.index({ type: 1, date: -1, time: -1, _id: -1 });

// Fields returned to API clients. Used for query projections and responses.
export const PUBLIC_FIELDS =
  "date time description qty type techName pageNo gatepassNo invoiceNo location createdAt updatedAt";

export const toMaterialResponse = (doc) => ({
  id: String(doc._id),
  date: formatDateOnly(doc.date),
  time: doc.time,
  description: doc.description,
  qty: doc.qty,
  type: doc.type,
  techName: doc.techName,
  pageNo: doc.pageNo,
  gatepassNo: doc.gatepassNo ?? "",
  invoiceNo: doc.invoiceNo ?? "",
  location: doc.location,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

const Material = mongoose.model("Material", materialSchema);

export default Material;
