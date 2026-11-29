import { useState } from "react";
import { env } from "../config/env.js";
import { useSystemStatus } from "../hooks/useSystemStatus.js";

const DISMISS_KEY = "pulseworks.banner.dismissed";

/**
 * Dynamic system banner.
 * - Message/type/dismissibility come from .env
 * - Automatically switches to a warning when the browser goes offline
 * - Shows environment badge and a live clock
 * - Dismissal persists for the browser session
 */
export default function SystemBanner() {
  const { online, now } = useSystemStatus();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  const { enabled, message, type, dismissible } = env.banner;
  if (!enabled) return null;
  if (online && dismissed) return null; // offline warning cannot be hidden

  const effectiveType = online ? type : "warning";
  const text = online ? message : "You are offline. Changes are saved locally until the connection returns.";

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  return (
    <div className={`banner banner--${effectiveType}`} role="status" aria-live="polite">
      <span className="banner__env">{env.appEnv}</span>
      <span className="banner__text">{text}</span>
      <time className="banner__clock" dateTime={now.toISOString()}>
        {now.toLocaleTimeString()}
      </time>
      {dismissible && online && (
        <button className="banner__close" onClick={dismiss} aria-label="Dismiss banner">
          &times;
        </button>
      )}
    </div>
  );
}
