import StatCards from "../components/StatCards.jsx";
import TaskCard from "../components/TaskCard.jsx";
import { computeStats } from "../lib/stats.js";

export default function DashboardPage({ tasks, onStatusChange, onDelete, navigate, displayName }) {
  const s = computeStats(tasks);
  const upcoming = tasks
    .filter((t) => t.status !== "done")
    .sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""))
    .slice(0, 4);

  return (
    <>
      <h1 className="page-title">Welcome back, {displayName.split(" ")[0]}</h1>
      <StatCards
        items={[
          ["Total", s.total],
          ["Open", s.open],
          ["Done", s.done],
          ["Critical open", s.critical, true],
        ]}
      />
      <section aria-label="Upcoming tasks">
        <div className="section-head">
          <h2>Up next</h2>
          <button className="btn btn--ghost" onClick={() => navigate("tasks")}>View all tasks</button>
        </div>
        {upcoming.length === 0 ? (
          <p className="empty">Nothing pending. Nice work!</p>
        ) : (
          <div className="grid">
            {upcoming.map((t) => (
              <TaskCard key={t.id} task={t} onStatusChange={onStatusChange} onDelete={onDelete} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
