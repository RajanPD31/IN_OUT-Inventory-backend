import express from "express";

import {
  createInward,
} from "../controllers/inwardController.js";

import validateMiddleware from "../middleware/validateMiddleware.js";
import { inwardSchema } from "../validations/inwardValidation.js";

const router = express.Router();

// Create Material IN transaction
router.post(
  "/",
  validateMiddleware(inwardSchema),
  createInward
);

export default router;