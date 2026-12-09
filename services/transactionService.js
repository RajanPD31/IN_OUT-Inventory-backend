
import Material from "../models/Material.js";
import Transaction from "../models/Transaction.js";

import generateTransactionNo from "../utils/generateTransactionNo.js";
import { getAvailableStock } from "./stockService.js";

// Resolve material from Material Master or manual entry
const resolveMaterial = async (materialId, materialName) => {
  let material = null;

  if (materialId) {
    material = await Material.findOne({
      _id: materialId,
      isActive: true,
    });

    if (!material) {
      const error = new Error("Material not found or inactive");
      error.statusCode = 404;
      throw error;
    }
  } else {
    // Check whether manually entered material exists in master
    const escapedName = materialName.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    material = await Material.findOne({
      materialName: {
        $regex: `^${escapedName}$`,
        $options: "i",
      },
      isActive: true,
    });
  }

  return {
    materialId: material ? material._id : null,
    materialName: material ? material.materialName : materialName,
  };
};

// Create Material IN transaction
export const createInwardTransaction = async (data) => {
  const material = await resolveMaterial(
    data.materialId,
    data.materialName
  );

  const transaction = await Transaction.create({
    ...data,
    ...material,
    transactionNo: generateTransactionNo("IN"),
    transactionType: "IN",
  });

  return transaction;
};

// Create Material OUT transaction
export const createOutwardTransaction = async (data) => {
  const material = await resolveMaterial(
    data.materialId,
    data.materialName
  );

  // Check available stock
  const stock = await getAvailableStock(
    material.materialId,
    material.materialName
  );

  if (data.quantity > stock.availableStock) {
    const error = new Error(
      `Insufficient stock. Available quantity: ${stock.availableStock}`
    );

    error.statusCode = 400;
    throw error;
  }

  const transaction = await Transaction.create({
    ...data,
    ...material,
    transactionNo: generateTransactionNo("OUT"),
    transactionType: "OUT",
  });

  return transaction;
};
