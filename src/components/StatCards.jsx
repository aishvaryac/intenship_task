export default function StatCards({ items }) {
  return (
    <section className="stats" aria-label="Summary">
      {items.map(([label, value, alert]) => (
        <div key={label} className={`stat ${alert ? "stat--alert" : ""}`}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </section>
  );
}
