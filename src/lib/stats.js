<<<<<<< HEAD
import { todayISO as today, inDaysISO as inDays } from "./dates.js";
=======
<<<<<<< HEAD
import { todayISO as today, inDaysISO as inDays } from "./dates.js";
=======
const today = () => new Date().toISOString().slice(0, 10);
const inDays = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2

const countBy = (items, key, order) => {
  const map = {};
  for (const i of items) map[i[key]] = (map[i[key]] || 0) + 1;
  const entries = order ? order.map((k) => [k, map[k] || 0]) : Object.entries(map);
  return entries.sort((a, b) => (order ? 0 : b[1] - a[1]));
};

export function computeStats(tasks) {
  const t = today();
  const open = tasks.filter((x) => x.status !== "done");
  const done = tasks.length - open.length;
  return {
    total: tasks.length,
    open: open.length,
    done,
    critical: open.filter((x) => x.priority === "critical").length,
    overdue: open.filter((x) => x.dueDate && x.dueDate < t).length,
    dueSoon: open.filter((x) => x.dueDate && x.dueDate >= t && x.dueDate <= inDays(7)).length,
    completion: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
    byStatus: countBy(tasks, "status", ["todo", "in_progress", "review", "done"]),
    byPriority: countBy(tasks, "priority", ["low", "medium", "high", "critical"]),
    byAssignee: countBy(tasks, "assignee").slice(0, 6),
  };
}
