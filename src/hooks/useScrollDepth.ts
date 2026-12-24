import { useEffect, type RefObject } from 'react';
import { useReducedMotion } from './useReducedMotion';

/**
 * Keeps --scroll on an element in step with the page's scroll, eased so it
 * glides rather than jumps. scatter.css uses it to move near posts a little
 * faster than far ones. Pass `ready` when the element appears later.
 */
export function useScrollDepth(ref: RefObject<HTMLElement | null>, ready: boolean) {
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    let raf = 0;
    let at = window.scrollY;
    const tick = () => {
      const goal = window.scrollY;
      at += (goal - at) * 0.12;
      if (Math.abs(goal - at) < 0.5) at = goal;
      el.style.setProperty('--scroll', at.toFixed(1));
      raf = at === goal ? 0 : requestAnimationFrame(tick);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    tick();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [ref, reduced, ready]);
}
