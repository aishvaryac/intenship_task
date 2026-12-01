import mongoose from "mongoose";
import { PRIORITIES, STATUSES } from "./constants.js";

const { Schema } = mongoose;

const taskSchema = new Schema(
  {
    title: { type: String, required: [true, "Title is required"], trim: true, minlength: 3, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: "" },

    // Display name, as the frontend uses it today.
    assignee: { type: String, required: [true, "Assignee is required"], trim: true, minlength: 2, maxlength: 50 },
    // Optional link to a real User record.
    assigneeId: { type: Schema.Types.ObjectId, ref: "User", default: null },

    priority: { type: String, enum: { values: PRIORITIES, message: "Invalid priority" }, default: "medium" },
    status: { type: String, enum: { values: STATUSES, message: "Invalid status" }, default: "todo" },

    // Calendar date as "YYYY-MM-DD" (same as the frontend). Stored as a string on purpose:
    // a Date would be shifted by timezone and show the wrong day for some users.
    dueDate: {
      type: String,
      required: [true, "Due date is required"],
      match: [/^\d{4}-\d{2}-\d{2}$/, "Due date must be YYYY-MM-DD"],
    },

    tags: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: 20 }],
      default: [],
      validate: { validator: (v) => v.length <= 5, message: "Maximum 5 tags" },
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

taskSchema.index({ status: 1, dueDate: 1 });
taskSchema.index({ assignee: 1 });
taskSchema.index({ assigneeId: 1 }, { sparse: true });
taskSchema.index({ createdAt: -1 });

export const Task = mongoose.model("Task", taskSchema);
