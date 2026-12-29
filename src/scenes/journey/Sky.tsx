// Scene 3: painting the sky. Dragging (or the arrow keys) lays down colour;
// once enough of the sky is touched and they let go, a line appears. The
// painting itself is done by lib/art/skyPainter.ts; this file handles input,
// timing and the words.

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import content from '../../content';
import SkipButton from '../../components/SkipButton';
import TouchGate from '../../components/TouchGate';
import SceneHint from '../../components/SceneHint';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useTouchGate } from '../../hooks/useTouchGate';
import { focusQuietly } from '../../lib/focus';
import { SkyPainter, paintSomething } from '../../lib/art/skyPainter';
import { saveSky } from '../../memory';

type Props = {
  onDone: () => void;
  announce: (message: string) => void;
};

/** Share of the sky that must be touched before the line can appear. */
const COMPLETE_AT = 0.3;
/** After the last key press, wait this long before calling it finished (ms). */
const KEY_SETTLE = 900;
/** How long the opening line stays before the instruction takes its place (ms). */
const INTRO_MS = 4200;
/** Delay between the line appearing and "Continue" appearing (ms). */
const CONTINUE_DELAY = 2600;

type Point = { x: number; y: number };

export default function Sky({ onDone, announce }: Props) {
  const c = content.sky;
  const areaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const painterRef = useRef<SkyPainter | null>(null);
  const pointers = useRef(new Map<number, Point & { t: number }>());
  const enough = useRef(false);
  const revealedRef = useRef(false);
  const keyTimer = useRef<number | undefined>(undefined);
  const continueTimer = useRef<number | undefined>(undefined);

  // Keyboard brush position, as a fraction of the sky (0..1).
  const [cursor, setCursor] = useState<Point>({ x: 0.5, y: 0.45 });
  const [revealed, setRevealed] = useState(false);
  const [showContinue, setShowContinue] = useState(false);
  // once they start painting, the instruction drifts away
  const [started, setStarted] = useState(false);
  // First a line that says why they're looking at all; then the instruction.
  // Painting straight away skips both.
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), INTRO_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const [skipHint, setSkipHint] = useState(false);
  const begin = () => {
    if (intro) setSkipHint(true);
    setIntro(false);
    setStarted(true);
  };
  const reduced = useReducedMotion();
  const gate = useTouchGate();

  // Set up the painter, keep the canvas sized to the screen, and remember
  // the finished sky when the scene ends.
  useEffect(() => {
    const canvas = canvasRef.current;
    const area = areaRef.current;
    if (!canvas || !area) return;

    const painter = new SkyPainter(canvas);
    painterRef.current = painter;
    const fit = () => painter.resize(area.clientWidth, area.clientHeight);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(area);

    focusQuietly(area);

    // ?paint opens with some color already laid down, in development only
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('paint')) {
      paintSomething(painter, area.clientWidth, area.clientHeight);
    }

    return () => {
      ro.disconnect();
      painter.render();
      window.clearTimeout(keyTimer.current);
      window.clearTimeout(continueTimer.current);
      saveSky(canvas);
    };
  }, []);

  // Drawing loop. A stroke shows on the very next frame, so painting keeps up
  // with the finger; the slow drift of the paint steps about 30 times a second,
  // as it always has. With reduced motion it only redraws after a stroke.
  useEffect(() => {
    let raf = 0;
    let lastFlow = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const painter = painterRef.current;
      if (!painter) return;
      if (!reduced && now - lastFlow >= 33) {
        lastFlow = now;
        painter.flow(now);
      }
      // the strokes fade away slowly, with or without reduced motion
      painter.fade(now);
      // (the drift marks it dirty each step; a stroke marks it dirty at once)
      if (painter.dirty) painter.render();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  const reveal = () => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    painterRef.current?.finish();
    setRevealed(true);
    announce(c.line);
    continueTimer.current = window.setTimeout(() => setShowContinue(true), CONTINUE_DELAY);
  };

  const checkEnough = () => {
    if (!enough.current && (painterRef.current?.coverage() ?? 0) >= COMPLETE_AT) {
      enough.current = true;
    }
  };

  // ---------- Pointer (mouse, touch, pen) ----------

  const pointFrom = (e: { clientX: number; clientY: number }): Point => {
    const rect = areaRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // on a touch screen, the first tap wakes the sky; until then the page scrolls
    if (gate.down(e)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    begin();
    const p = pointFrom(e);
    pointers.current.set(e.pointerId, { ...p, t: e.timeStamp });
    painterRef.current?.stroke(null, p);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    let prev = pointers.current.get(e.pointerId);
    if (!prev || !painterRef.current) return;
    // Coalesced events give smooth strokes on fast drags.
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const list = events.length ? events : [e.nativeEvent];
    for (const ev of list) {
      const p = pointFrom(ev);
      const dt = Math.max(1, ev.timeStamp - prev.t);
      const speed = Math.hypot(p.x - prev.x, p.y - prev.y) / dt;
      painterRef.current.stroke(prev, p, speed);
      prev = { ...p, t: ev.timeStamp };
    }
    pointers.current.set(e.pointerId, prev);
    checkEnough();
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!gate.up(e)) onPointerEnd(e);
  };

  const onPointerCancel = (e: PointerEvent<HTMLDivElement>) => {
    if (!gate.cancel(e)) onPointerEnd(e);
  };

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    // The line waits until they let go.
    if (enough.current && pointers.current.size === 0) reveal();
  };

  // ---------- Keyboard ----------

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const painter = painterRef.current;
    const area = areaRef.current;
    if (!painter || !area) return;

    const step = e.shiftKey ? 0.12 : 0.06;
    let dx = 0;
    let dy = 0;
    let bloom = false;
    switch (e.key) {
      case 'ArrowLeft': dx = -step; break;
      case 'ArrowRight': dx = step; break;
      case 'ArrowUp': dy = -step; break;
      case 'ArrowDown': dy = step; break;
      case ' ':
      case 'Enter': bloom = true; break;
      default: return;
    }
    e.preventDefault();
    begin();

    const w = area.clientWidth;
    const h = area.clientHeight;
    const from = cursor;
    const to = {
      x: Math.min(0.97, Math.max(0.03, from.x + dx)),
      y: Math.min(0.97, Math.max(0.03, from.y + dy)),
    };
    if (bloom) {
      painter.stroke(null, { x: to.x * w, y: to.y * h }, 0, 1.6);
    } else {
      painter.stroke({ x: from.x * w, y: from.y * h }, { x: to.x * w, y: to.y * h }, 1.2);
    }
    setCursor(to);
    checkEnough();

    if (enough.current) {
      window.clearTimeout(keyTimer.current);
      keyTimer.current = window.setTimeout(reveal, KEY_SETTLE);
    }
  };

  return (
    <div className="sky fade-in-slow">
      <div
        ref={areaRef}
        className={`sky-area ${gate.active ? 'is-held' : ''}`}
        role="application"
        aria-label={c.label}
        aria-describedby="sky-instructions"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onKeyDown={onKeyDown}
      >
        <canvas ref={canvasRef} className="sky-canvas" aria-hidden="true" />
        <span
          className="sky-brush"
          aria-hidden="true"
          style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }}
        />
      </div>

      <p id="sky-instructions" className="visually-hidden">
        {c.instructions}
      </p>

      <TouchGate gate={gate} />

      {intro && (
        <div className="sky-words" aria-hidden="true">
          <p className="scene-line fade-in-slow">{c.intro}</p>
        </div>
      )}

      {!revealed && !intro && !skipHint && (
        <SceneHint
          // on a phone, nothing works until that first tap, so ask only for it
          text={gate.waiting ? c.start : c.hint}
          icon={gate.waiting ? undefined : <span className="sky-hint-dot" />}
          started={started}
        />
      )}

      {revealed && (
        <div className="sky-words">
          <p className="scene-line fade-in-slow">{c.line}</p>
          {showContinue && (
            <button type="button" className="advance-button fade-in-slow" onClick={onDone}>
              {c.continue}
            </button>
          )}
        </div>
      )}

      {!showContinue && <SkipButton onSkip={onDone} />}
    </div>
  );
}
