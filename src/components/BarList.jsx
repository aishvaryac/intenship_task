// Accessible horizontal bar list (pure CSS, no chart dependency).
export default function BarList({ title, rows, labels = {}, tone }) {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <section className="panel" aria-label={title}>
      <h2>{title}</h2>
      {rows.length === 0 || rows.every(([, n]) => n === 0) ? (
        <p className="empty">No data yet.</p>
      ) : (
        <ul className="bars">
          {rows.map(([key, n]) => (
            <li key={key} className="bars__row">
              <span className="bars__label">{labels[key] ?? key}</span>
              <span className="bars__track" aria-hidden="true">
                <span
                  className={`bars__fill ${tone ? `bars__fill--${tone(key)}` : ""}`}
                  style={{ width: `${(n / max) * 100}%` }}
                />
              </span>
              <span className="bars__value">{n}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
