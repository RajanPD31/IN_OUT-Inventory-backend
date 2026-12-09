
import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    transactionNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    transactionType: {
      type: String,
      required: true,
      enum: ["IN", "OUT"],
    },

    date: {
      type: Date,
      required: true,
    },

    time: {
      type: String,
      required: true,
      trim: true,
    },

    materialId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Material",
      default: null,
    },

    materialName: {
      type: String,
      required: true,
      trim: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: [0.01, "Quantity must be greater than zero"],
    },

    // IN fields
    from: {
      type: String,
      trim: true,
      default: "",
    },

    serialNo: {
      type: String,
      trim: true,
      default: "",
    },

    to: {
      type: String,
      trim: true,
      default: "",
    },

    // OUT fields
    location: {
      type: String,
      trim: true,
      default: "",
    },

    gp: {
      type: String,
      trim: true,
      default: "",
    },

    techName: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

const Transaction = mongoose.model("Transaction", transactionSchema);

export default Transaction;
