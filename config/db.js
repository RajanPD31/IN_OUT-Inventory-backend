import mongoose from "mongoose";

import config from "./env.js";
import logger from "../utils/logger.js";

// Drop filter keys that are not in the schema. Query filters are built only
// from Zod-validated primitives, never from raw client objects.
mongoose.set("strictQuery", true);

let closing = false;

mongoose.connection.on("disconnected", () => {
  if (!closing) logger.warn("MongoDB disconnected");
});

mongoose.connection.on("reconnected", () => {
  logger.info("MongoDB reconnected");
});

mongoose.connection.on("error", (error) => {
  logger.error("MongoDB connection error", { error });
});

export const connectDB = async () => {
  await mongoose.connect(config.mongodbUri, {
    serverSelectionTimeoutMS: 10_000,
    socketTimeoutMS: 45_000,
    maxPoolSize: 20,
    autoIndex: true,
  });

  logger.info("MongoDB connected");
};

export const disconnectDB = async () => {
  closing = true;
  await mongoose.connection.close();
  logger.info("MongoDB connection closed");
};

export const isDBConnected = () => mongoose.connection.readyState === 1;
