import { z } from "zod";
import { PRIORITIES, STATUSES } from "../models/constants.js";
import { stripText } from "../middleware/sanitize.js";
import { text, personName, objectId, pagination, atLeastOneField } from "./common.js";

const isRealDate = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};
// The server cannot know the user's timezone, so "not in the past" allows one day of slack
// (users west of UTC can still be on "yesterday" in UTC terms).
const earliestAllowed = () => new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

const dueDate = z
  .string({ required_error: "Due date is required" })
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date (YYYY-MM-DD)")
  .refine(isRealDate, "Use a valid date (YYYY-MM-DD)");

const tags = z
  .array(z.string({ invalid_type_error: "Tags must be text" }), { invalid_type_error: "Tags must be a list" })
  .max(10, "Maximum 5 tags")
  .transform((list) => [...new Set(list.map((t) => stripText(t).toLowerCase()).filter(Boolean))])
  .pipe(z.array(z.string().max(20, "Each tag must be 20 characters or fewer")).max(5, "Maximum 5 tags"));

const fields = {
  title: text("Title", { min: 3, max: 80 }),
  description: text("Description", { max: 500, multiline: true }),
  assignee: personName("Assignee", { min: 2, max: 50 }),
  assigneeId: objectId("assigneeId").nullable(),
  priority: z.enum(PRIORITIES, { errorMap: () => ({ message: `Priority must be one of: ${PRIORITIES.join(", ")}` }) }),
  status: z.enum(STATUSES, { errorMap: () => ({ message: `Status must be one of: ${STATUSES.join(", ")}` }) }),
  dueDate,
  tags,
};

// .strict() rejects unknown keys (400) - clients can never write _id, createdAt, etc.
export const createTaskSchema = z
  .object({
    title: fields.title,
    description: fields.description.default(""),
    assignee: fields.assignee,
    assigneeId: fields.assigneeId.optional(),
    priority: fields.priority.default("medium"),
    status: fields.status.default("todo"),
    dueDate: fields.dueDate.refine((d) => d >= earliestAllowed(), "Due date cannot be in the past"),
    tags: fields.tags.default([]),
  })
  .strict();

// Updates are partial. The "not in the past" rule is NOT applied, so an old task can still
// be moved to "done" or re-assigned.
export const updateTaskSchema = z.object(fields).partial().strict().refine(...atLeastOneField);

export const listTasksQuery = z
  .object({
    ...pagination,
    status: fields.status.optional(),
    priority: fields.priority.optional(),
    assignee: text("assignee", { min: 1, max: 50 }).optional(),
    q: text("q", { min: 1, max: 80 }).optional(),
    sort: z.enum(["createdAt", "-createdAt", "updatedAt", "-updatedAt", "dueDate", "-dueDate", "title", "-title"]).default("-createdAt"),
  })
  .strict();
