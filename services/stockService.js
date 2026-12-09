
import Transaction from "../models/Transaction.js";

// Get available stock for one material
export const getAvailableStock = async (materialId, materialName) => {
  const query = materialId
    ? { materialId }
    : {
        materialId: null,
        materialName: {
          $regex: `^${materialName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i",
        },
      };

  const transactions = await Transaction.find(query).lean();

  let totalIn = 0;
  let totalOut = 0;

  for (const transaction of transactions) {
    if (transaction.transactionType === "IN") {
      totalIn += transaction.quantity;
    } else if (transaction.transactionType === "OUT") {
      totalOut += transaction.quantity;
    }
  }

  return {
    totalIn,
    totalOut,
    availableStock: totalIn - totalOut,
  };
};

// Get stock summary for all materials
export const getStockSummary = async () => {
  const transactions = await Transaction.find().lean();

  const stockMap = new Map();

  for (const transaction of transactions) {
    const key = transaction.materialId
      ? transaction.materialId.toString()
      : transaction.materialName.trim().toLowerCase();

    if (!stockMap.has(key)) {
      stockMap.set(key, {
        materialId: transaction.materialId,
        materialName: transaction.materialName,
        totalIn: 0,
        totalOut: 0,
        availableStock: 0,
      });
    }

    const stock = stockMap.get(key);

    if (transaction.transactionType === "IN") {
      stock.totalIn += transaction.quantity;
    } else if (transaction.transactionType === "OUT") {
      stock.totalOut += transaction.quantity;
    }

    stock.availableStock = stock.totalIn - stock.totalOut;
  }

  return Array.from(stockMap.values()).sort((a, b) =>
    a.materialName.localeCompare(b.materialName)
  );
};
