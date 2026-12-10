import { useEffect, useState } from "react";
import { getSocket } from "../services/socket";

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api";

function timeAgo(value) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return new Date(value).toLocaleString();
}

export default function ActivityPage() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API}/activity`, { credentials: "include" })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Could not load activity");
        if (active) setItems(result.data || []);
      })
      .catch(err => active && setError(err.message));

    const socket = getSocket();
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onActivity = item => setItems(current => [item, ...current.filter(x => x._id !== item._id)].slice(0, 100));
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("activity:new", onActivity);
    if (!socket.connected) socket.connect();

    return () => {
      active = false;
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("activity:new", onActivity);
    };
  }, []);

  return (
    <section>
      <div className="main__head">
        <h1>Workspace activity</h1>
        <p>Live updates from your workspace</p>
        <span className={`live-state ${connected ? "live-state--on" : ""}`}>
          <i /> {connected ? "Live" : "Connecting"}
        </span>
      </div>
      {error && <div className="alert alert--error">{error}</div>}
      <div className="activity-list">
        {items.length === 0 ? <div className="panel"><p className="muted">No workspace activity yet. Task changes will appear here.</p></div> :
          items.map(item => (
            <article className="activity-item" key={item._id}>
              <div className="activity-avatar">{(item.actor?.name || "U").slice(0, 1).toUpperCase()}</div>
              <div className="activity-item__body">
                <p><strong>{item.actor?.name || "A teammate"}</strong> {item.details || `${item.action} a task`}</p>
                <h3>{item.targetTitle}</h3>
                <small>{timeAgo(item.createdAt)}</small>
              </div>
              <span className={`activity-tag activity-tag--${item.action}`}>{item.action}</span>
            </article>
          ))}
      </div>
    </section>
  );
}
