
import mongoose from "mongoose";

const materialSchema = new mongoose.Schema(
  {
    materialCode: {
      type: String,
      required: [true, "Material code is required"],
      unique: true,
      trim: true,
    },

    materialName: {
      type: String,
      required: [true, "Material name is required"],
      trim: true,
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const Material = mongoose.model("Material", materialSchema);

export default Material;
