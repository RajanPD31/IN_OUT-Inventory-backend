
import Material from "../models/Material.js";

// Add new material
export const createMaterial = async (data) => {
  const existingMaterial = await Material.findOne({
    materialCode: data.materialCode,
  });

  if (existingMaterial) {
    const error = new Error("Material code already exists");
    error.statusCode = 409;
    throw error;
  }

  return await Material.create(data);
};

// Get all materials
export const getAllMaterials = async () => {
  return await Material.find().sort({ createdAt: -1 });
};

// Get active materials
export const getActiveMaterials = async () => {
  return await Material.find({ isActive: true }).sort({
    materialName: 1,
  });
};

// Get material by ID
export const getMaterialById = async (id) => {
  const material = await Material.findById(id);

  if (!material) {
    const error = new Error("Material not found");
    error.statusCode = 404;
    throw error;
  }

  return material;
};

// Update material
export const updateMaterial = async (id, data) => {
  const material = await Material.findByIdAndUpdate(
    id,
    data,
    {
      new: true,
      runValidators: true,
    }
  );

  if (!material) {
    const error = new Error("Material not found");
    error.statusCode = 404;
    throw error;
  }

  return material;
};
