import mongoose from "mongoose";

// One document per admin username holding the ID of its only valid session.
// Logging in replaces the ID, which invalidates the session on every other
// device; logging out deletes it.
const adminSessionSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true }, // admin username
    sid: { type: String, required: true },
  },
  { timestamps: true, versionKey: false, strict: "throw" }
);

const AdminSession = mongoose.model("AdminSession", adminSessionSchema);

export default AdminSession;
