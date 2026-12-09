import express from "express";
import cors from "cors";

import materialRoutes from "./routes/materialRoutes.js";
import inwardRoutes from "./routes/inwardRoutes.js";
import outwardRoutes from "./routes/outwardRoutes.js";
import inventoryRoutes from "./routes/inventoryRoutes.js";

import errorMiddleware from "./middleware/errorMiddleware.js";

const app = express();

// Global middleware
app.use(cors());
app.use(express.json());

// API routes
app.use("/api/materials", materialRoutes);
app.use("/api/inward", inwardRoutes);
app.use("/api/outward", outwardRoutes);
app.use("/api/inventory", inventoryRoutes);

// Default route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Inventory Management API is running",
  });
});

// Handle undefined routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
  });
});

// Centralized error middleware
app.use(errorMiddleware);

export default app;