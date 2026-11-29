import { useState } from "react";
import SystemBanner from "./SystemBanner.jsx";
import Navbar from "./Navbar.jsx";
import Sidebar from "./Sidebar.jsx";

export default function DashboardLayout({
  active, onSelect, onNewTask, search, onSearch, displayName, compact, children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="shell">
      <SystemBanner />
      <Navbar
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onNewTask={onNewTask}
        search={search}
        onSearch={onSearch}
        displayName={displayName}
      />
      <div className="shell__body">
        <Sidebar
          open={sidebarOpen}
          active={active}
          onSelect={onSelect}
          onClose={() => setSidebarOpen(false)}
        />
        <main className={`content ${compact ? "is-compact" : ""}`} id="main">{children}</main>
      </div>
    </div>
  );
}
