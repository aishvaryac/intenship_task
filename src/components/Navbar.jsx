import { useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { getSocket } from "../services/socket";
import { useTasks } from "../context/TasksContext";
import { useSettings } from "../context/SettingsContext";
import { useAuth } from "../context/AuthContext";

export default function Navbar({ onMenuClick }) {
  const { search, setSearch } = useTasks();
  const { settings } = useSettings();
  const { user, logout } = useAuth();
  const [unread, setUnread] = useState(0);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    let active = true;
    fetch(`${import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api"}/messages/notifications`, { credentials: "include" })
      .then(response => response.ok ? response.json() : null)
      .then(result => { if (active && result?.data) setUnread(result.data.filter(item => !item.readAt).length); })
      .catch(() => {});
    const socket = getSocket();
    const onNotification = () => setUnread(value => value + 1);
    socket.on("notification:new", onNotification);
    return () => { active = false; socket.off("notification:new", onNotification); };
  }, []);

  const openNotifications = async () => {
    navigate("/activity");
    try {
      await fetch(`${import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api"}/messages/notifications/read`, {
        method: "PATCH", credentials: "include"
      });
      setUnread(0);
    } catch {}
  };

  const onSearch = (value) => {
    setSearch(value);
    if (pathname !== "/tasks") navigate("/tasks");
  };

  const handleLogout = async () => {
    try { await logout(); navigate("/login", { replace: true }); }
    catch (error) { console.error("Logout failed", error); }
  };

  return (
    <header className="navbar">
      <button className="icon-btn navbar__menu" onClick={onMenuClick} aria-label="Open navigation">
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </button>
      <div className="brand">
        <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#12203A" /><path d="M4 17h6l3-8 5 15 3-7h7" fill="none" stroke="#2EE6C5" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span>{settings.workspaceName}</span>
      </div>
      <label className="search"><span className="sr-only">Search tasks</span><input type="search" placeholder="Search tasks, people, tags" value={search} onChange={(e) => onSearch(e.target.value)} /></label>
      <button className="icon-btn notification-btn" onClick={openNotifications} aria-label={`Notifications, ${unread} unread`}>
        <span aria-hidden="true">♢</span>{unread > 0 && <b>{unread > 9 ? "9+" : unread}</b>}
      </button>
      <button className="btn btn--primary navbar__new" onClick={() => navigate("/tasks?new=1")}>New task</button>
      <span title={user?.role}>{user?.name} ({user?.role})</span>
      <button className="btn" onClick={handleLogout}>Logout</button>
    </header>
  );
}
