import { useEffect, useRef } from "react";
import io from "socket.io-client";

/**
 * Automatically re-calls `fetchFn` when:
 *  1. The browser tab regains focus (visibilitychange / focus)
 *  2. A socket "newNotification" or "newMessage" event arrives
 *  3. A periodic interval elapses (default 5 min)
 *
 * @param {() => void} fetchFn   – the data-loading function to call
 * @param {number}     interval  – polling interval in ms (default 300000)
 */
export default function useAutoRefresh(fetchFn, interval = 300000) {
  // Keep a stable ref so we never need fetchFn in the dependency array
  const fetchRef = useRef(fetchFn);
  useEffect(() => { fetchRef.current = fetchFn; }, [fetchFn]);

  useEffect(() => {
    const refresh = () => fetchRef.current?.();

    // 1. Window focus / tab visibility
    const onFocus = () => refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);

    // 2. Socket events
    const token = localStorage.getItem("token");
    let socket = null;
    if (token) {
      socket = io("http://localhost:5000", { auth: { token } });
      socket.on("newNotification", refresh);
      socket.on("newMessage", refresh);
    }

    // 3. Periodic polling
    const timer = setInterval(refresh, interval);

    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
      if (socket) socket.disconnect();
    };
  }, [interval]);
}
