import { useCallback, useEffect, useRef, useState } from "react";
import { getSocket } from "../services/socket";
import { useAuth } from "../context/AuthContext";

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api";

export default function ChatPage() {
  const { user: currentUser } = useAuth();
  const [contacts, setContacts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("Connecting");
  const [error, setError] = useState("");
  const bottomRef = useRef(null);
  const selectedRef = useRef(null);
  selectedRef.current = selected;

  const loadConversation = useCallback(async user => {
    if (!user) return;
    setSelected(user);
    setError("");
    try {
      const response = await fetch(`${API}/messages/conversation/${user._id}`, { credentials: "include" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not load conversation");
      setMessages(result.data || []);
    } catch (err) { setError(err.message); }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${API}/messages/users`, { credentials: "include" })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Could not load workspace users");
        if (!active) return;
        setContacts(result.data || []);
        if (result.data?.length) loadConversation(result.data[0]);
      })
      .catch(err => active && setError(err.message));

    const socket = getSocket();
    const connect = () => setStatus("Online");
    const disconnect = () => setStatus("Offline");
    const receive = message => {
      const open = selectedRef.current;
      const belongs = open && (
        String(message.sender?._id) === String(open._id) ||
        String(message.receiver?._id) === String(open._id)
      );
      if (!belongs) return;
      setMessages(current => current.some(item => item._id === message._id)
        ? current : [...current, message]);
    };
    socket.on("connect", connect);
    socket.on("disconnect", disconnect);
    socket.on("receive_msg", receive);
    if (!socket.connected) socket.connect();
    return () => {
      active = false;
      socket.off("connect", connect);
      socket.off("disconnect", disconnect);
      socket.off("receive_msg", receive);
    };
  }, [loadConversation]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const send = event => {
    event.preventDefault();
    const content = text.trim();
    if (!content || !selected) return;
    const socket = getSocket();
    if (!socket.connected) {
      setError("You are offline. Reconnect before sending.");
      return;
    }
    socket.emit("chat_message", { receiverId: selected._id, content }, result => {
      if (!result?.success) {
        setError(result?.message || "Message could not be sent");
        return;
      }
      setMessages(current => current.some(item => item._id === result.data._id)
        ? current : [...current, result.data]);
      setText("");
      setError("");
    });
  };

  return (
    <section>
      <div className="main__head">
        <h1>Team chat</h1>
        <p>Private, real-time workspace messages</p>
        <span className={`live-state ${status === "Online" ? "live-state--on" : ""}`}><i />{status}</span>
      </div>
      {error && <div className="alert alert--error" role="alert">{error}</div>}
      <div className="chat-layout">
        <aside className="chat-contacts">
          <h2>Team members</h2>
          {contacts.length === 0 && <p className="muted">No other workspace members yet.</p>}
          {contacts.map(contact => (
            <button key={contact._id}
              className={`chat-contact ${selected?._id === contact._id ? "chat-contact--active" : ""}`}
              onClick={() => loadConversation(contact)}>
              <span className="activity-avatar">{contact.name.slice(0, 1).toUpperCase()}</span>
              <span><strong>{contact.name}</strong><small>{contact.role} · {contact.department || "General"}</small></span>
            </button>
          ))}
        </aside>
        <div className="chat-window">
          <header className="chat-window__head">
            <strong>{selected?.name || "Select a teammate"}</strong>
            <small>{selected?.email || "Messages are private between participants"}</small>
          </header>
          <div className="chat-messages" aria-live="polite">
            {messages.length === 0 && <p className="chat-empty">Start the conversation with a message.</p>}
            {messages.map(message => (
              <div className={`chat-message ${message.sender?._id === currentUser?.id ? "chat-message--mine" : ""}`} key={message._id}>
                <p>{message.content}</p>
                <time>{new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
          <form className="chat-compose" onSubmit={send}>
            <input value={text} onChange={e => setText(e.target.value)} placeholder={selected ? "Write a message..." : "Choose a teammate first"} maxLength={2000} disabled={!selected} aria-label="Message" />
            <button className="btn btn--primary" type="submit" disabled={!selected || !text.trim()}>Send</button>
          </form>
        </div>
      </div>
    </section>
  );
}
