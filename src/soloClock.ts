import { useLayoutEffect, useState } from "react";
import type { SoloState } from "./model";

// Keep active time separate from the server's wall-clock puzzle timestamps.
export function useSoloClock(
  state: SoloState | undefined,
  typing: boolean,
  paused: boolean,
) {
  const [ms, setMs] = useState(0);
  const started = state?.started;
  const ended = state?.ended;
  const played = typing || !!state?.grid.rows.length;
  useLayoutEffect(() => {
    if (started === undefined) return;
    const key = "rivalsSoloClock";
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    let total =
      saved?.started === started ? saved.ms : ended ? ended - started : 0;
    setMs(total);
    if (ended || paused || (!played && !total)) return;

    let last: number | undefined;
    let stored = Math.floor(total / 1000);
    function update(flush = false) {
      if (last === undefined) return;
      const now = performance.now();
      const delta = now - last;
      last = now;
      // Discard suspended-device gaps even if the browser missed pagehide.
      if (delta < 3000) total += delta;
      const seconds = Math.floor(total / 1000);
      if (flush || seconds !== stored) {
        stored = seconds;
        localStorage.setItem(key, JSON.stringify({ started, ms: total }));
        setMs(total);
      }
    }
    function pause() {
      update(true);
      last = undefined;
    }
    function sync() {
      if (document.hidden || !document.hasFocus()) pause();
      else last ??= performance.now();
    }
    sync();
    const timer = window.setInterval(() => update(), 250);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("blur", pause);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", sync);
    return () => {
      pause();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("blur", pause);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", sync);
    };
  }, [started, ended, played, paused]);
  return ms;
}
