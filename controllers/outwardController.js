import {
  createOutwardTransaction,
} from "../services/transactionService.js";

import asyncHandler from "../utils/asyncHandler.js";

// Create Material OUT transaction
export const createOutward = asyncHandler(async (req, res) => {
  const transaction = await createOutwardTransaction(req.body);

  res.status(201).json({
    success: true,
    message: "Material issued successfully",
    data: transaction,
  });
});