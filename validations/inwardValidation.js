
import { z } from "zod";

export const inwardSchema = z.object({
  date: z.coerce.date({
    required_error: "Date is required",
    invalid_type_error: "Invalid date",
  }),

  time: z
    .string()
    .trim()
    .min(1, "Time is required"),

  materialId: z
    .string()
    .trim()
    .optional()
    .nullable(),

  materialName: z
    .string()
    .trim()
    .min(1, "Material is required"),

  quantity: z.coerce
    .number()
    .positive("Quantity must be greater than zero"),

  from: z
    .string()
    .trim()
    .min(1, "From is required"),

  serialNo: z
    .string()
    .trim()
    .optional()
    .default(""),

  to: z
    .string()
    .trim()
    .min(1, "To is required"),
});
