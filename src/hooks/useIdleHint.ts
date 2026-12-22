import { useEffect, useState } from 'react';

/**
 * Returns true once the person has not touched, clicked, typed or scrolled
 * for `delay` ms. Any interaction hides the hint and restarts the clock.
 * Pass enabled=false to switch it off (for example after the interaction is done).
 */
export function useIdleHint(enabled = true, delay = 5000): boolean {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let timer = window.setTimeout(() => setIdle(true), delay);
    const reset = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), delay);
    };
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [enabled, delay]);

  return enabled && idle;
}
