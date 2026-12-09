import {
  getStockSummary,
} from "../services/stockService.js";

import asyncHandler from "../utils/asyncHandler.js";

// Get current stock summary
export const getCurrentStock = asyncHandler(async (req, res) => {
  const stock = await getStockSummary();

  res.status(200).json({
    success: true,
    count: stock.length,
    data: stock,
  });
});