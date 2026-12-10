// Make the materials collection's indexes match models/Material.js, dropping
// indexes left over from older schemas (e.g. a unique materialCode index).
// Run once after deploying a schema change: npm run db:sync-indexes
import { connectDB, disconnectDB } from "../config/db.js";
import Material from "../models/Material.js";

await connectDB();

try {
  const dropped = await Material.syncIndexes();
  const indexes = await Material.listIndexes();

  console.log(`Dropped indexes: ${dropped.length ? dropped.join(", ") : "none"}`);
  console.log(`Current indexes: ${indexes.map((index) => index.name).join(", ")}`);
} finally {
  await disconnectDB();
}
