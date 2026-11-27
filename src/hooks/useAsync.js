import { useCallback, useEffect, useRef, useState } from "react";

// Runs an abortable async function with idle/loading/success/error state.
// Cancels the in-flight request on unmount or when run() is called again.
export function useAsync(fn) {
  const [state, setState] = useState({ status: "idle", data: null, error: null });
  const ctrl = useRef(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const cancel = useCallback(() => ctrl.current?.abort(), []);

  const run = useCallback(async (...args) => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setState({ status: "loading", data: null, error: null });
    try {
      const data = await fnRef.current({ signal: c.signal }, ...args);
      if (c.signal.aborted) return null;
      setState({ status: "success", data, error: null });
      return data;
    } catch (error) {
      if (c.signal.aborted || error?.code === "aborted") {
        setState({ status: "idle", data: null, error: null });
        return null;
      }
      setState({ status: "error", data: null, error });
      return null;
    }
  }, []);

  useEffect(() => () => ctrl.current?.abort(), []);
  return { ...state, run, cancel, loading: state.status === "loading" };
}
