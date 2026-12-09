import {
  createMaterial as createMaterialService,
  getAllMaterials as getAllMaterialsService,
  getActiveMaterials as getActiveMaterialsService,
  getMaterialById as getMaterialByIdService,
  updateMaterial as updateMaterialService,
} from "../services/materialService.js";

import asyncHandler from "../utils/asyncHandler.js";

// Create new material
export const createMaterial = asyncHandler(async (req, res) => {
  const material = await createMaterialService(req.body);

  res.status(201).json({
    success: true,
    message: "Material created successfully",
    data: material,
  });
});

// Get all materials
export const getAllMaterials = asyncHandler(async (req, res) => {
  const materials = await getAllMaterialsService();

  res.status(200).json({
    success: true,
    count: materials.length,
    data: materials,
  });
});

// Get active materials
export const getActiveMaterials = asyncHandler(async (req, res) => {
  const materials = await getActiveMaterialsService();

  res.status(200).json({
    success: true,
    count: materials.length,
    data: materials,
  });
});

// Get material by ID
export const getMaterialById = asyncHandler(async (req, res) => {
  const material = await getMaterialByIdService(req.params.id);

  res.status(200).json({
    success: true,
    data: material,
  });
});

// Update material
export const updateMaterial = asyncHandler(async (req, res) => {
  const material = await updateMaterialService(
    req.params.id,
    req.body
  );

  res.status(200).json({
    success: true,
    message: "Material updated successfully",
    data: material,
  });
});