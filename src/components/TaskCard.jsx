import { STATUSES } from "../schemas/taskSchema.js";
import { todayISO } from "../lib/dates.js";

const STATUS_LABEL = {
  todo: "To do",
  in_progress: "In progress",
  review: "In review",
  done: "Done",
};

export default function TaskCard({ task, onStatusChange, onDelete }) {
  const { id, title, description, assignee, priority, status, dueDate, tags = [] } = task;
  const overdue = status !== "done" && dueDate && dueDate < todayISO();

  return (
    <article className={`task-card task-card--${priority}`}>
      <header className="task-card__head">
        <h3 className="task-card__title">{title}</h3>
        <span className={`chip chip--${priority}`}>{priority}</span>
      </header>

      {description && <p className="task-card__desc">{description}</p>}

      {tags.length > 0 && (
        <ul className="task-card__tags">
          {tags.map((t) => (
            <li key={t} className="chip chip--muted">#{t}</li>
          ))}
        </ul>
      )}

      <dl className="task-card__meta">
        <div>
          <dt>Assignee</dt>
          <dd>{assignee}</dd>
        </div>
        <div>
          <dt>Due</dt>
          <dd className={overdue ? "text-danger" : ""}>{dueDate}{overdue && " (overdue)"}</dd>
        </div>
      </dl>

      <footer className="task-card__foot">
        <select
          value={status}
          onChange={(e) => onStatusChange(id, e.target.value)}
          aria-label={`Status for ${title}`}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_LABEL[s]}</option>
          ))}
        </select>
        <button className="btn btn--ghost" onClick={() => onDelete(id)} aria-label={`Delete ${title}`}>
          Delete
        </button>
      </footer>
    </article>
  );
}
