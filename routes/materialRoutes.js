import express from "express";

import {
  createMaterial,
  deleteMaterial,
  getMaterial,
  listMaterials,
  materialStats,
  updateMaterial,
} from "../controllers/materialController.js";
import { requireAdmin } from "../middleware/authMiddleware.js";
import validateRequest from "../middleware/validateRequest.js";
import {
  createMaterialSchema,
  listMaterialsQuerySchema,
  materialIdParamsSchema,
  materialStatsQuerySchema,
  updateMaterialSchema,
} from "../validators/materialValidator.js";

const router = express.Router();

// Public: read the combined register.
router.get("/", validateRequest({ query: listMaterialsQuerySchema }), listMaterials);
// Must be registered before "/:id", or "stats" would be read as an ID.
router.get("/stats", validateRequest({ query: materialStatsQuerySchema }), materialStats);
router.get("/:id", validateRequest({ params: materialIdParamsSchema }), getMaterial);

// Admin only: auth is checked before the body is validated.
router.post("/", requireAdmin, validateRequest({ body: createMaterialSchema }), createMaterial);

router.put(
  "/:id",
  requireAdmin,
  validateRequest({ params: materialIdParamsSchema, body: updateMaterialSchema }),
  updateMaterial
);

router.delete(
  "/:id",
  requireAdmin,
  validateRequest({ params: materialIdParamsSchema }),
  deleteMaterial
);

export default router;
