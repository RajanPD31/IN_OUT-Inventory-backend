// Inserts 20 sample IN/OUT records for local testing: npm run db:seed
// Refuses to run when NODE_ENV=production.
import config from "../config/env.js";
import { connectDB, disconnectDB } from "../config/db.js";
import Material from "../models/Material.js";
import { parseDateOnly } from "../utils/dateOnly.js";

if (config.isProduction) {
  console.error("Refusing to seed test data in production.");
  process.exit(1);
}

// [daysAgo, time, description, qty, type, techName, pageNo, gatepassNo, invoiceNo, location]
const SAMPLES = [
  [0, "12:30", "Bearing 6205", 10, "IN", "Ramesh Kumar", "12", "GP-001", "INV-123", "Main Store"],
  [0, "11:20", "Motor Cable", 5, "OUT", "Suresh Patel", "14", "GP-002", "", "Workshop"],
  [0, "09:05", "Hydraulic Oil 20L", 4, "IN", "Anil Verma", "15", "", "INV-131", "Main Store"],
  [1, "16:45", "Filter Element", 20, "IN", "Amit Sharma", "10", "", "INV-124", "Store-1"],
  [1, "15:30", "Pump Seal", 8, "OUT", "Deepak Singh", "8", "GP-003", "", "Plant-2"],
  [1, "14:10", "Rubber Sheet", 15, "IN", "Vikram Yadav", "7", "", "INV-125", "Store-1"],
  [2, "17:15", "V-Belt B-52", 6, "OUT", "Ramesh Kumar", "11", "GP-004", "", "Plant-1"],
  [2, "10:40", "Welding Rod 3.15mm", 50, "IN", "Manoj Gupta", "9", "", "INV-126", "Main Store"],
  [3, "13:25", "Contactor 32A", 3, "OUT", "Suresh Patel", "13", "GP-005", "", "Electrical Panel Room"],
  [3, "08:50", "Grease Cartridge", 24, "IN", "Anil Verma", "6", "GP-006", "INV-127", "Store-2"],
  [4, "16:00", "Gland Packing 10mm", 2.5, "OUT", "Deepak Singh", "5", "GP-007", "", "Pump House"],
  [4, "11:35", "Safety Gloves", 40, "IN", "Pooja Nair", "4", "", "INV-128", "Main Store"],
  [5, "15:55", "MCB 16A", 12, "IN", "Amit Sharma", "3", "", "INV-129", "Store-1"],
  [5, "09:30", "Coupling Spider", 4, "OUT", "Vikram Yadav", "03", "GP-008", "", "Workshop"],
  [6, "14:45", "Pressure Gauge 0-10 bar", 2, "OUT", "Manoj Gupta", "2", "GP-009", "", "Boiler House"],
  [6, "10:15", "Hex Bolt M12x50", 100, "IN", "Ramesh Kumar", "2", "", "INV-130", "Store-2"],
  [7, "12:05", "Teflon Tape", 30, "IN", "Pooja Nair", "1", "", "INV-132", "Store-1"],
  [7, "09:20", "Bearing 6305", 4, "OUT", "Suresh Patel", "1", "GP-010", "", "Plant-2"],
  [8, "16:30", "Copper Wire 2.5 sq mm", 90.5, "IN", "Anil Verma", "18", "GP-011", "INV-133", "Main Store"],
  [9, "11:00", "Solenoid Valve 1/2\"", 1, "OUT", "Deepak Singh", "17", "GP-012", "", "Utility Area"],
];

const localDateISO = (daysAgo) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const records = SAMPLES.map(
  ([daysAgo, time, description, qty, type, techName, pageNo, gatepassNo, invoiceNo, location]) => ({
    date: parseDateOnly(localDateISO(daysAgo)),
    time,
    description,
    qty,
    type,
    techName,
    pageNo,
    gatepassNo,
    invoiceNo,
    location,
  })
);

await connectDB();

try {
  // create() (not insertMany) so every record passes full schema validation.
  const created = await Material.create(records);
  const total = await Material.countDocuments();
  console.log(`Inserted ${created.length} test records. Collection now has ${total}.`);
} finally {
  await disconnectDB();
}
