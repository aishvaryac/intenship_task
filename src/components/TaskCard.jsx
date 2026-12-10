
import { useState } from "react";
import { summarizeTask } from "../services/aiApi";

export const STATUS_LABEL = {
  todo: "To do",
  in_progress: "In progress",
  review: "In review",
  done: "Done"
};

const PRIORITY_LABEL = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent"
};

function formatDue(iso) {
  if (!iso) return "Not specified";

  const [y, m, d] = iso.split("-").map(Number);

  return new Date(y, m - 1, d).toLocaleDateString(
    undefined,
    { day: "numeric", month: "short" }
  );
}

function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

export default function TaskCard({
  task,
  onAdvance,
  onDelete
}) {
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  const handleSummarize = async () => {
    setLoading(true);
    setAiError("");
    setSummary("");

    try {
      const result = await summarizeTask(task);
      setSummary(result);
    } catch (error) {
      setAiError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <article
      className={`task task--${task.priority} ${task.status === "done" ? "task--done" : ""
        }`}
    >
      <div className="task__head">
        <span className={`pill pill--${task.priority}`}>
          {PRIORITY_LABEL[task.priority]}
        </span>

        <span className="task__status">
          {STATUS_LABEL[task.status]}
        </span>
      </div>

      <h3 className="task__title">{task.title}</h3>

      {task.description && (
        <p className="task__desc">
          {task.description}
        </p>
      )}

      {task.attachmentUrl && (
        <div className="task__attachment">
          <img
            src={task.attachmentUrl}
            alt={`Attachment for ${task.title}`}
            loading="lazy"
            style={{
              width: "100%",
              maxHeight: "200px",
              objectFit: "cover",
              borderRadius: "10px",
              marginTop: "12px"
            }}
          />

          <a
            href={task.attachmentUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            View attachment
          </a>
        </div>
      )}

      {task.tags?.length > 0 && (
        <ul className="tags">
          {task.tags.map((tag) => (
            <li key={tag}>#{tag}</li>
          ))}
        </ul>
      )}

      <footer className="task__foot">
        <span className="task__who">
          <span className="avatar avatar--sm">
            {initials(task.assignee)}
          </span>
          {task.assignee}
        </span>

        <time dateTime={task.dueDate}>
          Due {formatDue(task.dueDate)}
        </time>
      </footer>

      {/* AI TASK AUTO-SUMMARIZER */}
      <div className="ai-summary">
        <button
          type="button"
          className="btn btn--ghost"
          onClick={handleSummarize}
          disabled={loading}
        >
          {loading
            ? "Generating summary..."
            : "✨ AI Summarize"}
        </button>

        {aiError && (
          <p
            className="ai-summary__error"
            role="alert"
          >
            {aiError}
          </p>
        )}

        {summary && (
          <div className="ai-summary__result">
            <strong>✨ AI Generated Summary</strong>

            <p>{summary}</p>
          </div>
        )}
      </div>

      <div className="task__actions">
        {task.status !== "done" && (
          <button
            className="btn btn--ghost"
            onClick={() => onAdvance(task.id)}
          >
            Move forward
          </button>
        )}

        <button
          className="btn btn--ghost btn--danger"
          onClick={() => onDelete(task.id)}
        >
          Delete
        </button>
      </div>
    </article>
  );
}
