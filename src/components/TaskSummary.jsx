import { useState } from "react";
import { env } from "../config/env.js";
import { todayISO } from "../lib/dates.js";

const MAX_TASKS = 20;
const MAX_BYTES = 9500; // the backend rejects bodies over 10 kb

// Open tasks first, nearest due date first.
function buildBody(tasks) {
  const list = [...tasks]
    .sort((a, b) => (a.status === "done") - (b.status === "done") || a.dueDate.localeCompare(b.dueDate))
    .slice(0, MAX_TASKS)
    .map(({ title, description = "", status, priority, dueDate }) => ({
      title, description: description.slice(0, 150), status, priority, dueDate,
    }));
  const encode = () => JSON.stringify({ today: todayISO(), tasks: list });
  while (list.length > 1 && new TextEncoder().encode(encode()).length > MAX_BYTES) list.pop();
  return { body: encode(), count: list.length };
}

export default function TaskSummary({ tasks }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    setError("");
    setResult(null);
    const { body, count } = buildBody(tasks);
    try {
      const res = await fetch(`${env.apiBaseUrl}/ai/summarize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(25_000),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message);
      setResult({ summary: json.data.summary, count, total: tasks.length });
    } catch (err) {
      setError(err.name === "Error" && err.message ? err.message : "Could not reach the summarizer. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  if (tasks.length === 0) return null;

  return (
    <section className="panel" aria-label="AI summary" aria-live="polite">
      <button className="btn btn--ghost" onClick={handleClick} disabled={loading}>
        {loading ? "Summarizing…" : "AI summary of tasks"}
      </button>
      {error && <p className="alert alert--error" role="alert">{error}</p>}
      {result && (
        <>
          <p style={{ whiteSpace: "pre-line" }}>{result.summary}</p>
          <p className="hint">Based on {result.count} of {result.total} tasks.</p>
        </>
      )}
    </section>
  );
}
