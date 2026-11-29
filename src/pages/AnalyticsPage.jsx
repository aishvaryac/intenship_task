import StatCards from "../components/StatCards.jsx";
import BarList from "../components/BarList.jsx";
import { computeStats } from "../lib/stats.js";

const STATUS_LABEL = { todo: "To do", in_progress: "In progress", review: "In review", done: "Done" };

export default function AnalyticsPage({ tasks }) {
  const s = computeStats(tasks);
  return (
    <>
      <h1 className="page-title">Analytics</h1>
      <StatCards
        items={[
          ["Completion", `${s.completion}%`],
          ["Open", s.open],
          ["Due in 7 days", s.dueSoon],
          ["Overdue", s.overdue, s.overdue > 0],
        ]}
      />
      <section className="panel" aria-label="Completion progress">
        <h2>Overall progress</h2>
        <div
          className="progress"
          role="progressbar"
          aria-valuenow={s.completion}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tasks completed"
        >
          <div className="progress__fill" style={{ width: `${s.completion}%` }} />
        </div>
        <p className="hint">{s.done} of {s.total} tasks completed</p>
      </section>
      <div className="two-col">
        <BarList title="By status" rows={s.byStatus} labels={STATUS_LABEL} />
        <BarList title="By priority" rows={s.byPriority} tone={(k) => k} />
      </div>
      <BarList title="Workload by assignee (top 6)" rows={s.byAssignee} />
    </>
  );
}
