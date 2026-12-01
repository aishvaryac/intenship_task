// Consumes the external "todos" API (JSONPlaceholder by default) and maps it to PulseWorks tasks.
import { z } from "zod";
import { env } from "../config/env.js";
import { safeGetJson } from "./apiClient.js";
<<<<<<< HEAD
import { inDaysISO } from "../lib/dates.js";
=======
<<<<<<< HEAD
import { inDaysISO } from "../lib/dates.js";
=======
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2

const todoSchema = z.object({
  id: z.number().int().positive(),
  userId: z.number().int().positive(),
  title: z.string().max(300),
  completed: z.boolean(),
});
const todoListSchema = z.array(todoSchema).max(200);

// Remove control characters; React escapes HTML on render, this keeps stored data clean too.
const clean = (s) => s.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
const capitalise = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

<<<<<<< HEAD
=======
<<<<<<< HEAD
=======
const isoInDays = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
const PRIORITY_CYCLE = ["low", "medium", "high", "critical"];

export function mapTodoToTask(todo, defaultPriority = "medium") {
  const title = capitalise(clean(todo.title)).slice(0, 80);
  if (title.length < 3) return null;
  return {
    title,
    description: "Imported from external API.",
    assignee: `Team member ${todo.userId}`,
    priority: PRIORITY_CYCLE.includes(defaultPriority) ? defaultPriority : "medium",
    status: todo.completed ? "done" : "todo",
<<<<<<< HEAD
    dueDate: inDaysISO(1 + (todo.id % 14)),
=======
<<<<<<< HEAD
    dueDate: inDaysISO(1 + (todo.id % 14)),
=======
    dueDate: isoInDays(1 + (todo.id % 14)),
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
    tags: ["imported"],
    externalId: `todo-${todo.id}`,
  };
}

export async function fetchExternalTasks({ limit = 8, defaultPriority, signal } = {}) {
  const n = Math.min(Math.max(Math.trunc(Number(limit)) || 8, 1), 20);
  const todos = await safeGetJson(`${env.externalApi.baseUrl}/todos?_limit=${n}`, {
    schema: todoListSchema,
    signal,
  });
  return todos.map((t) => mapTodoToTask(t, defaultPriority)).filter(Boolean);
}

/** Lightweight connectivity probe used by the Settings page. */
export async function pingExternalApi({ signal } = {}) {
  const started = performance.now();
  await safeGetJson(`${env.externalApi.baseUrl}/todos/1`, {
    schema: todoSchema,
    signal,
    useCache: false,
    retries: 0,
  });
  return Math.round(performance.now() - started);
}
