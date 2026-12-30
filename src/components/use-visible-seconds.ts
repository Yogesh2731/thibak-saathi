"use client";

import { useCallback, useEffect, useRef } from "react";

/** Counts the time this page is really on the screen, so a locked phone does not look like slow work. */
export function useVisibleSeconds(): () => number {
  const clock = useRef({ ms: 0, since: null as number | null });

  useEffect(() => {
    const c = clock.current;
    const update = () => {
      if (c.since !== null) c.ms += performance.now() - c.since;
      c.since = document.visibilityState === "visible" ? performance.now() : null;
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  return useCallback(() => {
    const { ms, since } = clock.current;
    return Math.round((ms + (since === null ? 0 : performance.now() - since)) / 1000);
  }, []);
}
