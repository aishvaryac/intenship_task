import { User } from "../models/User.js";
import { Task } from "../models/Task.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { escapeRegex } from "../middleware/sanitize.js";
import { toSort, pageMeta } from "./helpers.js";

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, q, role, sort } = req.valid.query;
  const filter = {};
  if (role) filter.role = role;
  if (q) {
    const re = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ name: re }, { email: re }];
  }
  const [items, total] = await Promise.all([
    User.find(filter).sort(toSort(sort)).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  res.json({ data: items, meta: pageMeta(page, limit, total) });
});

export const getUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.valid.params.id);
  if (!user) throw ApiError.notFound("User not found");
  res.json({ data: user });
});

export const createUser = asyncHandler(async (req, res) => {
  const { password, ...rest } = req.valid.body;
  const passwordHash = await User.hashPassword(password);
  const user = await User.create({ ...rest, passwordHash }); // duplicate email -> 409 via errorHandler
  res.status(201).location(`/api/users/${user.id}`).json({ data: user });
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.valid.params.id,
    { $set: req.valid.body },
    { new: true, runValidators: true }
  );
  if (!user) throw ApiError.notFound("User not found");
  res.json({ data: user });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndDelete(req.valid.params.id);
  if (!user) throw ApiError.notFound("User not found");
  await Task.updateMany({ assigneeId: user._id }, { $set: { assigneeId: null } }); // no dangling refs
  res.status(204).end();
});
