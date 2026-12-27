// Scene 5: holding (a finger, the mouse, or Space) brings the sun up over the
// lake; letting go stops it. The picture itself is drawn by lib/art/sunrise.ts.
// The same scene, with quiet=true, is "Sit with the sunrise": no words, no
// skip, just a way back, starting from wherever they last left the sun.

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import content from '../../content';
import SkipButton from '../../components/SkipButton';
import { useIdleHint } from '../../hooks/useIdleHint';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { Camera } from '../../lib/art/camera';
import { SunriseScene } from '../../lib/art/sunrise';
import { getSunrise, saveSunrise } from '../../memory';
import { focusQuietly } from '../../lib/focus';

type Props = {
  announce: (message: string) => void;
  /** Called when they continue or skip. */
  onDone?: () => void;
  /**
   * "Just sit here" mode: no words at all, no skip, and only a small way back.
   * It picks up wherever they left the sun.
   */
  quiet?: boolean;
  onBack?: () => void;
};

/** Seconds of holding to go from deep night to full morning. */
const HOLD_SECONDS = 5;
const LINE_DELAY = 900;
const CONTINUE_DELAY = 1800;
/** In quiet mode, the way back appears after a moment, softly. */
const BACK_DELAY = 2500;

export default function Sunrise({ announce, onDone, quiet = false, onBack }: Props) {
  const c = content.sunrise;
  const areaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SunriseScene | null>(null);
  const camera = useRef(new Camera());
  const [startAt] = useState(() => (quiet ? getSunrise() : 0));
  const progress = useRef(startAt);
  const holdCount = useRef(0); // pointers and keys currently holding
  const holdingRef = useRef(false);
  const timers = useRef<number[]>([]);
  const doneRef = useRef(false);
  const reduced = useReducedMotion();

  const [holding, setHolding] = useState(false);
  const [percent, setPercent] = useState(Math.round(startAt * 100));
  const [revealed, setRevealed] = useState(false);
  const [showContinue, setShowContinue] = useState(false);
  const [showBack, setShowBack] = useState(false);
  const full = percent >= 100;
  const idle = useIdleHint(!holding && !revealed && !full);

  // Canvas setup and sizing.
  useEffect(() => {
    const canvas = canvasRef.current;
    const area = areaRef.current;
    if (!canvas || !area) return;
    const scene = new SunriseScene(canvas);
    sceneRef.current = scene;
    const fit = () => {
      scene.resize(area.clientWidth, area.clientHeight);
      scene.draw(progress.current, performance.now() / 1000);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(area);
    focusQuietly(area);

    const list = timers.current;
    if (quiet) list.push(window.setTimeout(() => setShowBack(true), BACK_DELAY));
    return () => {
      ro.disconnect();
      list.forEach(window.clearTimeout);
      saveSunrise(progress.current);
    };
  }, [quiet]);

  const finish = () => {
    if (doneRef.current || quiet) return;
    doneRef.current = true;
    timers.current.push(
      window.setTimeout(() => {
        setRevealed(true);
        announce(c.line);
      }, LINE_DELAY),
      window.setTimeout(() => setShowContinue(true), LINE_DELAY + CONTINUE_DELAY),
    );
  };

  // One loop, at the screen's rate: the light rises while held, and the water, clouds
  // and reeds keep moving gently. With reduced motion, the scene stays still
  // except for the light itself.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastDraw = 0;
    const frozenTime = performance.now() / 1000;

    // the sun gathers speed when held and glides to a stop when let go, rather
    // than starting and stopping dead (with reduced motion it follows the hold exactly)
    let speed = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // (a long pause, like a hidden tab, mustn't jump the sun)
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const before = progress.current;
      const want = holdingRef.current ? 1 / HOLD_SECONDS : 0;
      speed = reduced ? want : speed + (want - speed) * (1 - Math.exp(-dt * (want > speed ? 3.5 : 5)));
      if (speed < 0.0004 && !holdingRef.current) speed = 0;
      if (speed > 0 && before < 1) {
        progress.current = Math.min(1, before + dt * speed);
        setPercent(progress.current >= 1 ? 100 : Math.floor(progress.current * 10) * 10);
        if (progress.current >= 1) finish();
      }
      const changed = progress.current !== before;
      if (reduced && !changed) return;
      // every frame: the camera pans the whole scene, and 30 fps shows as judder
      if (!changed && now - lastDraw < 12) return;
      lastDraw = now;
      if (!reduced) camera.current.update(now / 1000, dt);
      sceneRef.current?.draw(progress.current, reduced ? frozenTime : now / 1000, camera.current);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // finish only reads refs and stable callbacks
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  const press = () => {
    holdCount.current += 1;
    holdingRef.current = true;
    setHolding(true);
  };
  const release = () => {
    holdCount.current = Math.max(0, holdCount.current - 1);
    if (holdCount.current === 0) {
      holdingRef.current = false;
      setHolding(false);
    }
  };
  const releaseAll = () => {
    holdCount.current = 0;
    holdingRef.current = false;
    setHolding(false);
  };

  const isHoldKey = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter';
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (quiet && e.key === 'Escape' && onBack) {
      onBack();
      return;
    }
    if (!isHoldKey(e)) return;
    e.preventDefault();
    if (!e.repeat) press();
  };
  const onKeyUp = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!isHoldKey(e)) return;
    e.preventDefault();
    release();
  };

  return (
    <div className="sunrise fade-in-slow">
      <div
        ref={areaRef}
        className={`sunrise-area ${holding ? 'is-holding' : ''}`}
        role="application"
        aria-label={c.label}
        aria-describedby="sunrise-instructions"
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          press();
        }}
        onPointerMove={(e) => camera.current.aim(e, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => camera.current.release()}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={releaseAll}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas ref={canvasRef} className="sunrise-canvas" aria-hidden="true" />
      </div>

      <p id="sunrise-instructions" className="visually-hidden">
        {quiet ? c.quietInstructions : c.instructions}
      </p>
      <div
        className="visually-hidden"
        role="progressbar"
        aria-label={c.progressLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      />

      {idle && !holding && !revealed && !full && (
        <div className="hold-hint" aria-hidden="true">
          <span className="hold-hint-ring" />
          {!quiet && <span className="hint-text">{c.hint}</span>}
        </div>
      )}

      {revealed && (
        <div className="sunrise-words">
          <p className="scene-line fade-in-slow">{c.line}</p>
          {showContinue && onDone && (
            <button type="button" className="quiet-link on-color fade-in-slow" onClick={onDone}>
              {c.continue}
            </button>
          )}
        </div>
      )}

      {!quiet && !showContinue && onDone && <SkipButton onSkip={onDone} />}

      {quiet && onBack && (
        <button
          type="button"
          className={`back-button ${showBack ? 'is-shown' : ''}`}
          onClick={onBack}
          aria-label={c.back}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
            <path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
    </div>
  );
}
