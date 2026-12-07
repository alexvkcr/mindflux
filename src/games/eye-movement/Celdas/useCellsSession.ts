import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createSession, type Config, type Snapshot } from "./engine";

export function useCellsSession(running: boolean, config: Config, onFinished: () => void) {
  const [snapshot, setSnapshot] = useState<Snapshot>({ phase: "idle", paused: false,
    position: { side: 0, index: 0 }, block: 1, jumps: 0, totalJumps: 0, timeLeftMs: 30000 });
  const latest = useRef({ config, onFinished });
  useLayoutEffect(() => { latest.current = { config, onFinished }; }, [config, onFinished]);

  useEffect(() => {
    if (!running) return;
    const session = createSession(latest.current.config, {
      now: () => performance.now(),
      setTimeout: (callback, delay) => window.setTimeout(callback, delay),
      clearTimeout: id => window.clearTimeout(id),
    }, setSnapshot, () => latest.current.onFinished());
    session.start();
    const visibility = () => session.setPaused(document.hidden);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      session.dispose();
    };
  }, [running]);
  return snapshot;
}
