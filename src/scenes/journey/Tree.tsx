// Scene 4: the tree through the seasons. Each swipe, tap or arrow key moves
// time forward: green, gold, red, bare, and green again, when a line appears.
//
// Pieces:
//   lib/art/tree.ts         builds the tree's shape (branches, leaf clumps)
//   lib/art/treeScenery.ts  the forest, grass, falling leaves and the wind
//   TreeArt.tsx             draws the tree as stacked SVG layers
//   styles/tree.css         season colours and all the CSS motion
// This file handles input, the seasons, and the one animation loop that
// moves the camera and sways the tree.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import content from '../../content';
import SkipButton from '../../components/SkipButton';
import TouchGate from '../../components/TouchGate';
import SceneHint from '../../components/SceneHint';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { Camera } from '../../lib/art/camera';
import TreeArt from './TreeArt';
import { buildTree } from '../../lib/art/tree';
import { DEPTH, FOREST_FAR, FOREST_NEAR, GRASS, GRASS_LIT, leanLayer, PARTICLES, SWAY, wind } from '../../lib/art/treeScenery';
import { useTouchGate } from '../../hooks/useTouchGate';
import { focusQuietly } from '../../lib/focus';

type Props = {
  onDone: () => void;
  announce: (message: string) => void;
};

// Seasons, in order: 0 green, 1 gold, 2 red, 3 bare, 4 green again.
// After 4 the cycle carries on from gold, as many times as they like.
const LAST = 4;
/** Ignore swipes for a moment so each season can be seen (ms). */
const LOCK = 700;
/** Pause after spring returns before the line appears (ms). */
const LINE_DELAY = 1800;
const CONTINUE_DELAY = 2600;
/** Movement (px) that counts as a swipe rather than a wobble. */
const SWIPE = 30;

const nextSeason = (s: number) => (s >= LAST ? 1 : s + 1);

export default function Tree({ onDone, announce }: Props) {
  const c = content.tree;
  // On a tall, narrow screen the tree grows upright, so it fits across and
  // still fills the height; on a wide one it spreads. Chosen once, on arrival.
  const shape = useMemo(() => {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const upright = Math.min(1, Math.max(0, (0.9 - aspect) / 0.4));
    return buildTree(import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get('treeSeed') ?? 3) : 3, upright);
  }, []);
  // never taller than lets the whole crown fit across the screen, with a margin
  const fit = { '--tree-max': `${((0.94 * 100 * 640) / (shape.span[1] - shape.span[0])).toFixed(1)}vw` } as CSSProperties;
  const areaRef = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  const lockedUntil = useRef(0);
  const timers = useRef<number[]>([]);
  const revealedRef = useRef(false);

  // ?season=2 opens on a given season, in development only
  const [season, setSeason] = useState(() =>
    import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get('season') ?? 0) : 0,
  );
  const [revealed, setRevealed] = useState(false);
  const [showContinue, setShowContinue] = useState(false);
  // once they start swiping, the instruction drifts away
  const [started, setStarted] = useState(false);
  const reduced = useReducedMotion();
  const sceneRef = useRef<HTMLDivElement>(null);
  const camera = useRef(new Camera());

  // The camera moves each layer by its depth. Only `translate` changes, so the
  // browser slides the layers without redrawing them.
  useEffect(() => {
    const root = sceneRef.current;
    if (!root || reduced) return;
    const layers = [...root.querySelectorAll<HTMLElement | SVGElement>('[data-depth]')].map((el) => ({
      el,
      d: Number(el.dataset.depth),
    }));
    const sway = SWAY.flatMap((s) => {
      const el = root.querySelector<HTMLElement | SVGElement>(s.sel);
      return el ? [{ el, ...s }] : [];
    });
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const t = now / 1000;
      camera.current.update(t, (now - last) / 1000);
      last = now;
      const { x, y } = camera.current;
      for (const { el, d } of layers) el.style.translate = `${(x * d).toFixed(2)}px ${(y * d * 0.4).toFixed(2)}px`;
      // bending from the trunk; the leaves facing us catch each gust a moment late
      for (const s of sway) {
        const lean = wind(t - s.lag) * s.amp + Math.sin(t * 3.3 + s.lag * 9) * s.flutter;
        leanLayer(s.el, lean);
      }
    };
    raf = requestAnimationFrame(loop);
    const aim = (e: globalThis.PointerEvent) => camera.current.aim(e, root.getBoundingClientRect());
    const center = () => camera.current.release();
    root.addEventListener('pointermove', aim);
    root.addEventListener('pointerleave', center);
    return () => {
      cancelAnimationFrame(raf);
      root.removeEventListener('pointermove', aim);
      root.removeEventListener('pointerleave', center);
      for (const { el } of layers) el.style.translate = '';
      for (const { el } of sway) el.style.transform = '';
    };
  }, [reduced]);
  const gate = useTouchGate();

  useEffect(() => {
    focusQuietly(areaRef.current);
    const list = timers.current;
    return () => list.forEach(window.clearTimeout);
  }, []);

  const advance = () => {
    const now = performance.now();
    if (now < lockedUntil.current) return;
    lockedUntil.current = now + LOCK;

    const s = nextSeason(season);
    setSeason(s);
    announce(c.seasons[s]);

    if (s === LAST && !revealedRef.current) {
      revealedRef.current = true;
      timers.current.push(
        window.setTimeout(() => {
          setRevealed(true);
          announce(c.line);
        }, LINE_DELAY),
        window.setTimeout(() => setShowContinue(true), LINE_DELAY + CONTINUE_DELAY),
      );
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // on a touch screen, the first tap wakes the tree; until then the page scrolls
    if (gate.down(e)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setStarted(true);
    start.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (gate.up(e)) return;
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dist = Math.hypot(e.clientX - s.x, e.clientY - s.y);
    const quickTap = dist < 10 && e.timeStamp - s.t < 400;
    // Swipe in any direction moves time forward; a simple tap does too.
    if (dist > SWIPE || quickTap) advance();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', ' ', 'Enter'].includes(e.key)) {
      e.preventDefault();
      setStarted(true);
      if (!e.repeat) advance();
    }
  };

  return (
    <div ref={sceneRef} className="tree-scene fade-in-slow" data-season={season} style={fit}>
      {/* one sky per season; they cross-fade */}
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className={`tree-bg tree-bg-${i} ${i === season ? 'is-on' : ''}`} aria-hidden="true" />
      ))}

      <svg className="tree-land" data-depth={DEPTH.far} viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="forest-far" d={FOREST_FAR} />
      </svg>
      <div className="tree-mist" data-depth={DEPTH.mist} aria-hidden="true" />
      <svg className="tree-land" data-depth={DEPTH.forest} viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="forest-near" d={FOREST_NEAR} />
      </svg>
      <svg className="tree-land near" data-depth={DEPTH.near} viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="cast-shadow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#140e06" stopOpacity="0.28" />
            <stop offset="1" stopColor="#140e06" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="meadow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="meadow-far" />
            <stop offset="1" className="meadow-near" />
          </linearGradient>
        </defs>
        <path className="meadow" d="M0 232 C200 214 380 204 500 204 S820 214 1000 230 L1000 300 L0 300Z" fill="url(#meadow)" />
        <path
          className="tree-cast-shadow"
          d="M494 212 C484 236 462 266 438 300 L566 300 C544 266 520 236 508 212Z"
          fill="url(#cast-shadow)"
        />
        <path className="grass" d={GRASS} />
        <path className="grass-lit" d={GRASS_LIT} />
      </svg>

      <div
        ref={areaRef}
        className={`tree-area ${gate.active ? 'is-held' : ''}`}
        role="application"
        aria-label={c.label}
        aria-describedby="tree-instructions"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={(e) => {
          gate.cancel(e);
          start.current = null;
        }}
        onKeyDown={onKeyDown}
      >
        <div className="tree-depth" data-depth={DEPTH.tree}>
          <TreeArt shape={shape} />
        </div>
      </div>

      <div className="particles" data-depth={DEPTH.air} aria-hidden="true">
        {PARTICLES.map((p, i) => (
          <span
            key={i}
            className="particle"
            style={
              {
                left: p.left,
                width: p.size,
                height: p.size,
                animationDuration: p.dur,
                animationDelay: p.delay,
                '--sway': p.sway,
                '--spin': p.spin,
                '--spin-delay': p.spinDelay,
                '--blur': p.blur,
                '--alpha': p.alpha,
              } as CSSProperties
            }
          >
            <span className="particle-swing">
              <span className="particle-body" />
            </span>
          </span>
        ))}
      </div>

      <p id="tree-instructions" className="visually-hidden">
        {c.instructions}
      </p>

      <TouchGate gate={gate} />

      {!revealed && (
        <SceneHint
          // on a phone, nothing works until that first tap, so ask only for it
          text={gate.waiting ? c.start : gate.coarse ? c.hint : c.hintMouse}
          icon={gate.waiting ? undefined : <span className="swipe-hint-dot" />}
          started={started}
        />
      )}

      {revealed && (
        <div className="tree-words">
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
