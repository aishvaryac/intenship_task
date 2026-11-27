import { useCallback, useEffect, useState } from "react";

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

function load() {
  try {
    const stored = localStorage.getItem(KEY);
    return stored ? JSON.parse(stored) : seed;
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
