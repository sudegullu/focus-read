import { readingProgress } from "@focusread/core";
import { useEffect, useState } from "react";

/** How far the page has been scrolled, from 0 to 1. Updates at most once per frame. */
export function useScrollProgress(): number {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame: number | undefined;
    const measure = () => {
      frame = undefined;
      const root = document.documentElement;
      setProgress(
        readingProgress(root.scrollTop, root.scrollHeight, root.clientHeight),
      );
    };
    const schedule = () => {
      frame ??= requestAnimationFrame(measure);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return progress;
}
