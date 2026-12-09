
import { randomUUID } from "crypto";

const generateTransactionNo = (transactionType) => {
  const prefix = transactionType.toUpperCase();

  if (!["IN", "OUT"].includes(prefix)) {
    throw new Error("Invalid transaction type");
  }

  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");

  const uniqueId = randomUUID()
    .replace(/-/g, "")
    .slice(0, 8)
    .toUpperCase();

  return `${prefix}-${date}-${uniqueId}`;
};

export default generateTransactionNo;
