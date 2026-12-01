import { Task } from "../models/Task.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { escapeRegex } from "../middleware/sanitize.js";
import { toSort, pageMeta } from "./helpers.js";

async function assertAssigneeExists(assigneeId) {
  if (assigneeId && !(await User.exists({ _id: assigneeId, isActive: true }))) {
    throw ApiError.badRequest("assigneeId does not match an active user");
  }
}

export const listTasks = asyncHandler(async (req, res) => {
  const { page, limit, status, priority, assignee, q, sort } = req.valid.query;

  // The filter is built field by field from validated values - raw query data never reaches Mongo.
  const filter = {};
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (assignee) filter.assignee = new RegExp(`^${escapeRegex(assignee)}$`, "i");
  if (q) {
    const re = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ title: re }, { description: re }];
  }

  const [items, total] = await Promise.all([
    Task.find(filter).sort(toSort(sort)).skip((page - 1) * limit).limit(limit),
    Task.countDocuments(filter),
  ]);
  res.json({ data: items, meta: pageMeta(page, limit, total) });
});

export const getTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.valid.params.id);
  if (!task) throw ApiError.notFound("Task not found");
  res.json({ data: task });
});

export const createTask = asyncHandler(async (req, res) => {
  await assertAssigneeExists(req.valid.body.assigneeId);
  const task = await Task.create(req.valid.body);
  res.status(201).location(`/api/tasks/${task.id}`).json({ data: task });
});

export const updateTask = asyncHandler(async (req, res) => {
  await assertAssigneeExists(req.valid.body.assigneeId);
  const task = await Task.findByIdAndUpdate(
    req.valid.params.id,
    { $set: req.valid.body },
    { new: true, runValidators: true }
  );
  if (!task) throw ApiError.notFound("Task not found");
  res.json({ data: task });
});

export const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findByIdAndDelete(req.valid.params.id);
  if (!task) throw ApiError.notFound("Task not found");
  res.status(204).end();
});
