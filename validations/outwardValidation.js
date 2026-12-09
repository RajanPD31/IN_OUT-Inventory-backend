
import { z } from "zod";

export const outwardSchema = z.object({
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

  location: z
    .string()
    .trim()
    .min(1, "Location is required"),

  gp: z
    .string()
    .trim()
    .min(1, "G.P. is required"),

  techName: z
    .string()
    .trim()
    .min(1, "Tech Name is required"),
});
