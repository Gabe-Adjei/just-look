import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useReducedMotion } from './useReducedMotion';

const COARSE = '(pointer: coarse)';
/** A touch that moves less than this (px), and lifts quickly, is a tap. */
const TAP_MOVE = 12;
const TAP_MS = 500;

/**
 * True on a touch-first device (a phone or tablet), false with a mouse or
 * trackpad. Instructions use it to say "tap" or "click".
 */
export function useCoarsePointer() {
  const [coarse, setCoarse] = useState(() => window.matchMedia(COARSE).matches);
  useEffect(() => {
    const mql = window.matchMedia(COARSE);
    const onChange = () => setCoarse(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return coarse;
}

/**
 * The page scrolls, and on a touch screen dragging a finger is also how you
 * scroll. So a full-screen scene that wants the finger (painting the sky,
 * swiping the tree) lets the page scroll until it is tapped. After that tap it
 * takes the finger until "Done" is pressed. Mouse, pen and keyboard are never
 * held back: they don't scroll by dragging. Neither is a laptop's touchscreen,
 * where the scenes catch the finger at once, as they always have.
 */
export function useTouchGate() {
  const reduced = useReducedMotion();
  const coarse = useCoarsePointer();
  const [active, setActive] = useState(false);
  const tap = useRef<{ x: number; y: number; t: number } | null>(null);

  /**
   * A touch the scene shouldn't act on yet: it may be the start of a scroll, or
   * the tap that wakes it. Only on touch-first devices; the CSS lets the page
   * scroll over these scenes there too (see .sky-area and .tree-area).
   */
  const held = (e: PointerEvent) => e.pointerType === 'touch' && coarse && !active;

  return {
    /** The scene is taking the finger now. */
    active,
    /** A touch-first device: say "tap", not "click". */
    coarse,
    /** On a touch screen and not yet tapped: the instruction says "Tap to start". */
    waiting: coarse && !active,
    /** Call first in onPointerDown. True means: leave this touch to the page. */
    down(e: PointerEvent) {
      if (!held(e)) return false;
      tap.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      return true;
    },
    /** Call first in onPointerUp. True means the touch was the page's (and may have woken the scene). */
    up(e: PointerEvent) {
      if (!held(e)) return false;
      const s = tap.current;
      tap.current = null;
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) < TAP_MOVE && e.timeStamp - s.t < TAP_MS) {
        setActive(true);
        // the scene fills the screen from the top of the page
        if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      }
      return true;
    },
    /** Call in onPointerCancel: the browser took the touch for scrolling. */
    cancel(e: PointerEvent) {
      if (!held(e)) return false;
      tap.current = null;
      return true;
    },
    /** "Done": give the finger back to the page. */
    release() {
      setActive(false);
    },
  };
}
