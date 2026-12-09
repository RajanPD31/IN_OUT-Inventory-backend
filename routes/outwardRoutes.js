import express from "express";

import {
  createOutward,
} from "../controllers/outwardController.js";

import validateMiddleware from "../middleware/validateMiddleware.js";
import { outwardSchema } from "../validations/outwardValidation.js";

const router = express.Router();

// Create Material OUT transaction
router.post(
  "/",
  validateMiddleware(outwardSchema),
  createOutward
);

export default router;