import { useEffect, useState } from "react";

/**
 * Keep a value on screen for `ms` after it becomes null, so an exit animation
 * has time to play before the component unmounts.
 *
 * React drops a conditionally-rendered child the instant its condition goes
 * false, which gives an exit animation nothing to animate. This holds the last
 * non-null value — content and all — until the timer elapses, and reports
 * `exiting` while it does, so the caller can swap in the outgoing animation.
 *
 * Re-selecting during an exit cancels it and shows the new value immediately.
 */
export function useLingering<T>(value: T | null, ms: number) {
  const [rendered, setRendered] = useState<T | null>(value);
  const [exiting, setExiting] = useState(false);
  const [previous, setPrevious] = useState<T | null>(value);

  // Adjusted during render rather than in an effect: React re-runs this
  // component before painting, so the card never shows a frame of stale
  // content, and no cascading render is queued.
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  if (value !== previous) {
    setPrevious(value);
    if (value !== null) {
      // New selection — show it at once. Flipping `exiting` back to false
      // cancels any collapse in progress via the effect's cleanup below.
      setRendered(value);
      setExiting(false);
    } else if (rendered !== null) {
      setExiting(true);
    }
  }

  // The timer lives entirely in this effect, so its cleanup cancels a collapse
  // whenever `exiting` flips back to false or the component unmounts.
  useEffect(() => {
    if (!exiting) return;
    const id = window.setTimeout(() => {
      setRendered(null);
      setExiting(false);
    }, ms);
    return () => window.clearTimeout(id);
  }, [exiting, ms]);

  return { rendered, exiting };
}
