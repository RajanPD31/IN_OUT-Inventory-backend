
import { z } from "zod";

export const materialSchema = z.object({
  materialCode: z
    .string()
    .trim()
    .min(1, "Material code is required"),

  materialName: z
    .string()
    .trim()
    .min(1, "Material name is required"),

  description: z
    .string()
    .trim()
    .optional()
    .default(""),

  isActive: z.boolean().optional(),
});
