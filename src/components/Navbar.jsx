import { env } from "../config/env.js";

const initials = (name = "") =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "PW";

export default function Navbar({ onToggleSidebar, onNewTask, search = "", onSearch, displayName }) {
  return (
    <header className="navbar">
      <button
        className="icon-btn navbar__menu"
        onClick={onToggleSidebar}
        aria-label="Toggle navigation menu"
      >
        <span aria-hidden="true">&#9776;</span>
      </button>

      <div className="navbar__brand">
        <span className="navbar__logo" aria-hidden="true">&#9889;</span>
        <strong>{env.appName}</strong>
      </div>

      <input
        className="navbar__search"
        type="search"
        placeholder="Search tasks..."
        value={search}
        onChange={(e) => onSearch?.(e.target.value)}
        aria-label="Search tasks"
      />

      <div className="navbar__actions">
        <button className="btn btn--primary" onClick={onNewTask}>
          + New Task
        </button>
        <div className="avatar" title={displayName} aria-label={`Profile: ${displayName}`}>
          {initials(displayName)}
        </div>
      </div>
    </header>
  );
}
