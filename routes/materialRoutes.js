import express from "express";

import {
  createMaterial,
  getAllMaterials,
  getActiveMaterials,
  getMaterialById,
  updateMaterial,
} from "../controllers/materialController.js";

import validateMiddleware from "../middleware/validateMiddleware.js";
import { materialSchema } from "../validations/materialValidation.js";

const router = express.Router();

// Create material
router.post(
  "/",
  validateMiddleware(materialSchema),
  createMaterial
);

// Get all materials
router.get("/", getAllMaterials);

// Get active materials
router.get("/active", getActiveMaterials);

// Get material by ID
router.get("/:id", getMaterialById);

// Update material
router.put(
  "/:id",
  validateMiddleware(materialSchema),
  updateMaterial
);

export default router;