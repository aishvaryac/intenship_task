import { z } from "zod";
<<<<<<< HEAD
import { todayISO } from "../lib/dates.js";
=======
<<<<<<< HEAD
import { todayISO } from "../lib/dates.js";
=======
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2

export const PRIORITIES = ["low", "medium", "high", "critical"];
export const STATUSES = ["todo", "in_progress", "review", "done"];

<<<<<<< HEAD
=======
<<<<<<< HEAD
=======
const todayISO = () => new Date().toISOString().slice(0, 10);

>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
export const taskSchema = z.object({
  title: z
    .string({ required_error: "Title is required" })
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(80, "Title must be 80 characters or fewer"),

  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer")
    .optional()
    .default(""),

  assignee: z
    .string({ required_error: "Assignee is required" })
    .trim()
    .min(2, "Assignee must be at least 2 characters")
    .max(50, "Assignee must be 50 characters or fewer")
    .regex(/^[\p{L}\s.'-]+$/u, "Assignee may only contain letters, spaces, . ' -"),

  priority: z.enum(PRIORITIES, { errorMap: () => ({ message: "Select a priority" }) }),

  status: z.enum(STATUSES, { errorMap: () => ({ message: "Select a status" }) }),

  dueDate: z
    .string()
    .min(1, "Due date is required")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date")
    .refine((d) => d >= todayISO(), "Due date cannot be in the past"),

  // Comma separated in the form, converted to a string[] on successful parse.
  tags: z
    .string()
    .optional()
    .default("")
    .transform((s) =>
      s
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    )
    .pipe(
      z
        .array(z.string().max(20, "Each tag must be 20 characters or fewer"))
        .max(5, "Maximum 5 tags")
    ),
});

// Input type (what the form holds) vs output type (what gets stored).
export const taskFormDefaults = {
  title: "",
  description: "",
  assignee: "",
  priority: "medium",
  status: "todo",
  dueDate: "",
  tags: "",
};
