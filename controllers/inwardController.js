import {
  createInwardTransaction,
} from "../services/transactionService.js";

import asyncHandler from "../utils/asyncHandler.js";

// Create Material IN transaction
export const createInward = asyncHandler(async (req, res) => {
  const transaction = await createInwardTransaction(req.body);

  res.status(201).json({
    success: true,
    message: "Material received successfully",
    data: transaction,
  });
});