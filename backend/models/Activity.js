const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  action: { type: String, enum: ["created", "updated", "deleted"], required: true },
  targetType: { type: String, default: "task" },
  targetId: { type: String, required: true },
  targetTitle: { type: String, required: true, maxlength: 100 },
  details: { type: String, default: "", maxlength: 300 }
}, { timestamps: true });

activitySchema.index({ createdAt: -1 });
module.exports = mongoose.model("Activity", activitySchema);
