import { useCallback, useEffect, useState } from "react";

// Dependency-free hash router: #/dashboard, #/tasks, #/analytics, #/settings
export const ROUTES = {
  dashboard: "Dashboard",
  tasks: "Tasks",
  analytics: "Analytics",
  settings: "Settings",
};

const parse = () => {
  const id = window.location.hash.replace(/^#\/?/, "").split(/[/?]/)[0];
  return Object.hasOwn(ROUTES, id) ? id : "dashboard";
};

export function useRoute() {
  const [route, setRoute] = useState(parse);

  useEffect(() => {
    const onChange = () => setRoute(parse());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  useEffect(() => {
    document.title = `${ROUTES[route]} · PulseWorks AI`;
    window.scrollTo?.(0, 0);
  }, [route]);

  const navigate = useCallback((id) => {
    if (!Object.hasOwn(ROUTES, id)) return;
    if (window.location.hash === `#/${id}`) setRoute(id);
    else window.location.hash = `#/${id}`;
  }, []);

  return { route, navigate };
}
