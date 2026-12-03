import { useMemo, useState } from "react";
import TaskCard from "../components/TaskCard.jsx";
import TaskForm from "../components/TaskForm.jsx";
import TaskSummary from "../components/TaskSummary.jsx";
import { PRIORITIES, STATUSES } from "../schemas/taskSchema.js";
import { fetchExternalTasks } from "../services/externalTasks.js";
import { useAsync } from "../hooks/useAsync.js";
import { env } from "../config/env.js";

const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 };

export default function TasksPage({
  tasks, search, onSearch, showForm, onShowForm, onCreate, onStatusChange, onDelete, onImport, settings,
}) {
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [sort, setSort] = useState("due");
  const [notice, setNotice] = useState("");

  const importer = useAsync(async ({ signal }) =>
    fetchExternalTasks({ limit: settings.importLimit, defaultPriority: settings.defaultPriority, signal })
  );

  const handleImport = async () => {
    setNotice("");
    const incoming = await importer.run();
    if (!incoming) return;
    const existing = new Set(tasks.map((t) => t.externalId).filter(Boolean));
    const added = incoming.filter((t) => !existing.has(t.externalId)).length;
    onImport(incoming);
    setNotice(
      added === 0
        ? "Everything from the external API is already imported."
        : `Imported ${added} new task${added === 1 ? "" : "s"}.`
    );
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => status === "all" || t.status === status)
      .filter((t) => priority === "all" || t.priority === priority)
      .filter(
        (t) =>
          !q ||
          [t.title, t.description, t.assignee, ...(t.tags || [])].join(" ").toLowerCase().includes(q)
      )
      .sort((a, b) =>
        sort === "priority"
          ? PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
          : sort === "title"
            ? a.title.localeCompare(b.title)
            : (a.dueDate || "").localeCompare(b.dueDate || "")
      );
  }, [tasks, search, status, priority, sort]);

  return (
    <>
      <div className="section-head">
        <h1 className="page-title">Tasks</h1>
        <div className="section-head__actions">
          <button className="btn btn--ghost" onClick={handleImport} disabled={importer.loading}>
            {importer.loading ? "Importing…" : "Import from API"}
          </button>
          {importer.loading && (
            <button className="btn btn--ghost" onClick={importer.cancel}>Cancel</button>
          )}
          <button className="btn btn--primary" onClick={() => onShowForm(true)}>+ New Task</button>
        </div>
      </div>

      <div aria-live="polite">
        {importer.status === "error" && (
          <div className="alert alert--error" role="alert">
            <span>
              <strong>Import failed.</strong> {importer.error.message}
            </span>
            {importer.error.code !== "blocked_url" && (
              <button className="btn btn--ghost" onClick={handleImport}>Retry</button>
            )}
          </div>
        )}
        {notice && importer.status === "success" && <div className="alert alert--ok">{notice}</div>}
      </div>
      <p className="hint">Source: {env.externalApi.baseUrl.replace(/^https?:\/\//, "")} (read-only, validated)</p>

      {showForm && (
        <section className="panel" aria-label="Create task">
          <h2>Create a task</h2>
          <TaskForm onSubmit={onCreate} onCancel={() => onShowForm(false)} defaultPriority={settings.defaultPriority} />
        </section>
      )}

      <TaskSummary key={JSON.stringify(tasks)} tasks={tasks} />

      <div className="filters" role="group" aria-label="Filters">
        <label>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
          </select>
        </label>
        <label>
          Priority
          <select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="all">All</option>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label>
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="due">Due date</option>
            <option value="priority">Priority</option>
            <option value="title">Title</option>
          </select>
        </label>
        <label className="filters__search">
          Search
          <input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Title, tag, assignee…" />
        </label>
        <span className="filters__count">{visible.length} of {tasks.length}</span>
      </div>

      {visible.length === 0 ? (
        <p className="empty">{tasks.length === 0 ? 'No tasks yet. Click "New Task" to add one.' : "No tasks match your filters."}</p>
      ) : (
        <div className="grid">
          {visible.map((t) => (
            <TaskCard key={t.id} task={t} onStatusChange={onStatusChange} onDelete={onDelete} />
          ))}
        </div>
      )}
    </>
  );
}
