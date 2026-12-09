import express from "express";

import {
  getCurrentStock,
} from "../controllers/inventoryController.js";

const router = express.Router();

// Get current stock summary
router.get("/stock", getCurrentStock);

export default router;