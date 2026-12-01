import { useCallback, useEffect, useState } from "react";
<<<<<<< HEAD
import { z } from "zod";
import { PRIORITIES, STATUSES } from "../schemas/taskSchema.js";
=======
<<<<<<< HEAD
import { z } from "zod";
import { PRIORITIES, STATUSES } from "../schemas/taskSchema.js";
=======
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2

const KEY = "pulseworks.tasks.v1";

const seed = [
  {
    id: "t-1",
    title: "Set up CI pipeline",
    description: "Configure lint + build checks on every pull request.",
    assignee: "Asha Rao",
    priority: "high",
    status: "in_progress",
    dueDate: "2026-12-05",
    tags: ["devops"],
  },
  {
    id: "t-2",
    title: "Design login screen",
    description: "Wireframes for the role-based authentication flow.",
    assignee: "Kiran Patel",
    priority: "medium",
    status: "todo",
    dueDate: "2026-12-10",
    tags: ["design", "auth"],
  },
];

<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
// localStorage is user-editable and can be corrupted or written by an older version, so
// every stored task is re-validated; bad entries are dropped instead of crashing the UI.
const storedTask = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional().default(""),
  assignee: z.string().min(1).max(100),
  priority: z.enum(PRIORITIES),
  status: z.enum(STATUSES),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tags: z.array(z.string().max(40)).max(10).optional().default([]),
  externalId: z.string().max(40).optional(),
});

function load() {
  try {
    const stored = localStorage.getItem(KEY);
    if (!stored) return seed;
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return seed;
    return parsed.flatMap((t) => {
      const r = storedTask.safeParse(t);
      return r.success ? [r.data] : [];
    });
<<<<<<< HEAD
=======
=======
function load() {
  try {
    const stored = localStorage.getItem(KEY);
    return stored ? JSON.parse(stored) : seed;
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
  } catch {
    return seed;
  }
}

export function useTasks() {
  const [tasks, setTasks] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(tasks));
    } catch {
      /* storage unavailable - ignore */
    }
  }, [tasks]);

  const addTask = useCallback((task) => {
    setTasks((prev) => [{ ...task, id: crypto.randomUUID() }, ...prev]);
  }, []);

  const removeTask = useCallback((id) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Bulk add used by the external import. Skips tasks already imported (by externalId).
  // Returns nothing; callers compute counts from the tasks they pass in.
  const addTasks = useCallback((incoming) => {
    setTasks((prev) => {
      const seen = new Set(prev.map((t) => t.externalId).filter(Boolean));
      const fresh = incoming
        .filter((t) => !t.externalId || !seen.has(t.externalId))
        .map((t) => ({ ...t, id: crypto.randomUUID() }));
      return [...fresh, ...prev];
    });
  }, []);

  const removeImported = useCallback(() => {
    setTasks((prev) => prev.filter((t) => !t.externalId));
  }, []);

  const resetTasks = useCallback(() => setTasks(seed), []);

  const updateStatus = useCallback((id, status) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
  }, []);

  return { tasks, addTask, addTasks, removeTask, removeImported, resetTasks, updateStatus };
}
