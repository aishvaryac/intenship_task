const LINKS = [
  { id: "dashboard", label: "Dashboard", icon: "\u{1F4CA}" },
  { id: "tasks", label: "Tasks", icon: "✅" },
  { id: "analytics", label: "Analytics", icon: "\u{1F4C8}" },
  { id: "files", label: "Attachments", icon: "\u{1F4CE}", soon: true },
  { id: "collab", label: "Collaboration", icon: "\u{1F465}", soon: true },
  { id: "ai", label: "Document AI", icon: "\u{1F9E0}", soon: true },
  { id: "settings", label: "Settings", icon: "⚙️" },
];

export default function Sidebar({ open, active, onSelect, onClose }) {
  return (
    <>
      {open && <div className="scrim" onClick={onClose} aria-hidden="true" />}
      <aside className={`sidebar ${open ? "sidebar--open" : ""}`} aria-label="Primary">
        <nav>
          <ul className="sidebar__list">
            {LINKS.map((l) => (
              <li key={l.id}>
                <button
                  className={`sidebar__link ${active === l.id ? "is-active" : ""}`}
                  onClick={() => {
                    onSelect(l.id);
                    onClose();
                  }}
                  aria-current={active === l.id ? "page" : undefined}
                  disabled={l.soon}
                >
                  <span aria-hidden="true">{l.icon}</span>
                  <span>{l.label}</span>
                  {l.soon && <span className="chip chip--muted">soon</span>}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <p className="sidebar__foot">Secure Enterprise Workspace</p>
      </aside>
    </>
  );
}
