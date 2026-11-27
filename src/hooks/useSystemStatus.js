import { useEffect, useState } from "react";

// Tracks live system state used by the dynamic banner: connectivity + clock.
export function useSystemStatus() {
  const [online, setOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine
  );
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
      clearInterval(timer);
    };
  }, []);

  return { online, now };
}
