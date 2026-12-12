import Material, { PUBLIC_FIELDS, toMaterialResponse } from "../models/Material.js";
import asyncHandler from "../utils/asyncHandler.js";
import { notFound } from "../utils/apiError.js";

const QUERY_TIMEOUT_MS = 5_000;
const SEARCH_FIELDS = ["description", "techName", "pageNo", "gatepassNo", "invoiceNo", "location"];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Every value here comes from the Zod-validated query; no client object or
// operator is passed through to MongoDB.
const buildFilter = ({ type, from, to, search }) => {
  const filter = {};

  if (type) filter.type = type;

  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = from;
    if (to) filter.date.$lte = to;
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = SEARCH_FIELDS.map((field) => ({ [field]: pattern }));
  }

  return filter;
};

// Sort field comes from an allowlist; _id is the stable tiebreaker.
const buildSort = (sortBy, order) => {
  const direction = order === "asc" ? 1 : -1;

  if (sortBy === "date") {
    return { date: direction, time: direction, _id: direction };
  }

  return { [sortBy]: direction, _id: direction };
};

// GET /api/materials
export const listMaterials = asyncHandler(async (req, res) => {
  const { page, limit, sortBy, order, ...filters } = req.validated.query;
  const filter = buildFilter(filters);

  const [records, total] = await Promise.all([
    Material.find(filter)
      .select(PUBLIC_FIELDS)
      .sort(buildSort(sortBy, order))
      .skip((page - 1) * limit)
      .limit(limit)
      .maxTimeMS(QUERY_TIMEOUT_MS)
      .lean(),
    Material.countDocuments(filter).maxTimeMS(QUERY_TIMEOUT_MS),
  ]);

  const totalPages = Math.ceil(total / limit);

  res.status(200).json({
    success: true,
    data: records.map(toMaterialResponse),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  });
});

// GET /api/materials/:id
export const getMaterial = asyncHandler(async (req, res) => {
  const record = await Material.findById(req.validated.params.id)
    .select(PUBLIC_FIELDS)
    .maxTimeMS(QUERY_TIMEOUT_MS)
    .lean();

  if (!record) throw notFound("Material record not found");

  res.status(200).json({
    success: true,
    data: toMaterialResponse(record),
  });
});

// POST /api/materials
export const createMaterial = asyncHandler(async (req, res) => {
  const record = await Material.create(req.validated.body);

  res.status(201).json({
    success: true,
    message: `${record.type} record created successfully`,
    data: record.toJSON(),
  });
});

// PUT /api/materials/:id
export const updateMaterial = asyncHandler(async (req, res) => {
  const record = await Material.findById(req.validated.params.id).maxTimeMS(
    QUERY_TIMEOUT_MS
  );

  if (!record) throw notFound("Material record not found");

  // Body is already restricted to allowlisted register fields; save() then
  // runs the full schema validation on the merged record.
  record.set(req.validated.body);
  await record.save();

  res.status(200).json({
    success: true,
    message: "Record updated successfully",
    data: record.toJSON(),
  });
});

// DELETE /api/materials/:id
export const deleteMaterial = asyncHandler(async (req, res) => {
  const record = await Material.findByIdAndDelete(req.validated.params.id).maxTimeMS(
    QUERY_TIMEOUT_MS
  );

  if (!record) throw notFound("Material record not found");

  res.status(200).json({
    success: true,
    message: "Record deleted successfully",
    data: { id: String(record._id) },
  });
});

// GET /api/materials/stats
// Register-wide totals in one round trip: counts and qty sums per type, plus
// how many rows fall on the caller's "today".
export const materialStats = asyncHandler(async (req, res) => {
  const { today } = req.validated.query;

  const [byType, todayCount] = await Promise.all([
    Material.aggregate([{ $group: { _id: "$type", count: { $sum: 1 }, qty: { $sum: "$qty" } } }]).option({
      maxTimeMS: QUERY_TIMEOUT_MS,
    }),
    today ? Material.countDocuments({ date: today }).maxTimeMS(QUERY_TIMEOUT_MS) : null,
  ]);

  const group = (type) => byType.find((g) => g._id === type) ?? { count: 0, qty: 0 };
  const inGroup = group("IN");
  const outGroup = group("OUT");

  res.set("Cache-Control", "no-store");
  res.status(200).json({
    success: true,
    data: {
      total: inGroup.count + outGroup.count,
      inCount: inGroup.count,
      outCount: outGroup.count,
      inQty: inGroup.qty,
      outQty: outGroup.qty,
      todayCount,
    },
  });
});
