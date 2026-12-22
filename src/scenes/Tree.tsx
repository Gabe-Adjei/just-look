import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import content from '../content';
import SkipButton from '../components/SkipButton';
import { useIdleHint } from '../hooks/useIdleHint';
import { buildTree, GROUND_Y, SUN, type TreeShape } from '../lib/tree';
import { seededRandom } from '../lib/random';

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

/** Drifting leaves or snow, depending on the season. */
const PARTICLES = (() => {
  const rand = seededRandom(5);
  return Array.from({ length: 24 }, () => ({
    left: `${rand() * 100}%`,
    size: `${0.3 + rand() * 0.4}rem`,
    dur: `${8 + rand() * 9}s`,
    delay: `${-rand() * 17}s`,
    sway: `${(rand() - 0.5) * 8}rem`,
  }));
})();

/** A forested ridge: a line of small rounded crowns along a gentle hill. */
function forestPath(seed: number, base: number, amp: number, size: number) {
  const rand = seededRandom(seed);
  let d = `M0 300 L0 ${base}`;
  let x = 0;
  while (x < 1000) {
    const w = size * (0.6 + rand() * 0.8);
    const hill = base - Math.sin(x * 0.006 + seed) * amp - Math.sin(x * 0.017 + seed * 2) * amp * 0.4;
    // crowns of different heights, with the odd taller tree, so it reads as woodland
    const h = w * (0.35 + rand() * 0.8) + (rand() < 0.12 ? w * 0.9 : 0);
    d += ` Q${(x + w * 0.1).toFixed(1)} ${(hill - h).toFixed(1)} ${(x + w * 0.5).toFixed(1)} ${(hill - h).toFixed(1)}`;
    d += ` Q${(x + w * 0.9).toFixed(1)} ${(hill - h).toFixed(1)} ${(x + w).toFixed(1)} ${hill.toFixed(1)}`;
    x += w;
  }
  return `${d} L1000 300Z`;
}
const FOREST_FAR = forestPath(3, 126, 14, 8);
const FOREST_NEAR = forestPath(7, 176, 10, 11);

/** Grass blades across the meadow, denser and taller toward the viewer. */
function grassPath(seed: number, count: number, near: (x: number) => boolean) {
  const rand = seededRandom(seed);
  let d = '';
  for (let i = 0; i < count; i++) {
    const x = rand() * 1000;
    if (!near(x)) continue;
    const depth = Math.pow(rand(), 0.45); // 0 far .. 1 near (most blades near)
    const ground = 214 + Math.abs(x - 500) * 0.03 + depth * 82;
    const h = 3 + depth * 12 + rand() * 5;
    const lean = (rand() - 0.5) * 7;
    const w = 0.35 + depth * 0.7;
    d += `M${(x - w).toFixed(1)} ${ground.toFixed(1)}Q${(x + lean * 0.3).toFixed(1)} ${(ground - h * 0.6).toFixed(1)} ${(x + lean).toFixed(1)} ${(ground - h).toFixed(1)}Q${(x + lean * 0.2 + w * 0.4).toFixed(1)} ${(ground - h * 0.5).toFixed(1)} ${(x + w).toFixed(1)} ${ground.toFixed(1)}Z`;
  }
  return d;
}
const GRASS = grassPath(17, 900, () => true);
/** Blade tips near the sun catch the light. */
const GRASS_LIT = grassPath(23, 500, (x) => Math.abs(x - 520) < 230);

/** Light rays fanning out from the sun behind the tree. */
const RAYS = Array.from({ length: 9 }, (_, i) => {
  const a = -Math.PI / 2 + (i - 4) * 0.34 + Math.sin(i * 3.1) * 0.08;
  const len = 700;
  const w = 0.025 + (i % 3) * 0.015;
  const p = (t: number) => `${(SUN.x + Math.cos(a + t) * len).toFixed(0)} ${(SUN.y + Math.sin(a + t) * len).toFixed(0)}`;
  return `M${SUN.x} ${SUN.y} L${p(-w)} L${p(w)}Z`;
});

const clumpClass = (c: TreeShape['clumps'][number]) => `clump t${c.tone} ${c.layer} ${c.early ? 'early' : ''}`;
const clumpStyle = (c: TreeShape['clumps'][number]) =>
  ({ '--d': `${c.delay}ms`, '--dx': `${c.dx}px`, '--dy': `${c.dy}px` }) as CSSProperties;

/** The tree itself never re-renders; seasons are applied by CSS from the parent. */
const TreeArt = memo(function TreeArt({ shape }: { shape: TreeShape }) {
  return (
    <svg className="tree" viewBox="0 0 600 640" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="sun-behind" cx={SUN.x} cy={SUN.y} r="330" gradientUnits="userSpaceOnUse">
          <stop offset="0" className="sun-stop" stopOpacity="1" />
          <stop offset="0.12" className="sun-stop" stopOpacity="0.75" />
          <stop offset="0.45" className="sun-stop" stopOpacity="0.22" />
          <stop offset="1" className="sun-stop" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sun-through" cx={SUN.x} cy={SUN.y} r="240" gradientUnits="userSpaceOnUse">
          <stop offset="0" className="sun-stop" stopOpacity="0.75" />
          <stop offset="0.4" className="sun-stop" stopOpacity="0.25" />
          <stop offset="1" className="sun-stop" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ray-fade" cx={SUN.x} cy={SUN.y} r="620" gradientUnits="userSpaceOnUse">
          <stop offset="0" className="sun-stop" stopOpacity="0.5" />
          <stop offset="0.5" className="sun-stop" stopOpacity="0.12" />
          <stop offset="1" className="sun-stop" stopOpacity="0" />
        </radialGradient>
        {/* soft foliage volume, one per shade, colored by the season */}
        {[0, 1, 2, 3].map((t) => (
          <radialGradient key={t} id={`mass-t${t}`}>
            <stop offset="0" className={`mass-stop t${t}`} stopOpacity="0.9" />
            <stop offset="0.55" className={`mass-stop t${t}`} stopOpacity="0.6" />
            <stop offset="1" className={`mass-stop t${t}`} stopOpacity="0" />
          </radialGradient>
        ))}
        <linearGradient id="bark" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5a4636" />
          <stop offset="0.12" stopColor="#22190f" />
          <stop offset="0.5" stopColor="#130e0a" />
          <stop offset="0.86" stopColor="#1d150f" />
          <stop offset="1" stopColor="#6e5440" />
        </linearGradient>
        <radialGradient id="tree-shadow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.35" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* the light behind the tree, and its rays */}
      <g className="rays" fill="url(#ray-fade)">
        {RAYS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <circle className="sun-glow" cx={SUN.x} cy={SUN.y} r="330" fill="url(#sun-behind)" />

      <ellipse cx="300" cy={GROUND_Y + 6} rx="260" ry="18" fill="url(#tree-shadow)" />
      <g className="ground-leaves">
        {shape.ground.map((g, i) => (
          <ellipse
            key={i}
            className={`gl t${g.tone}`}
            cx={g.x}
            cy={g.y}
            rx={g.r * 1.4}
            ry={g.r * 0.7}
            style={{ '--d': `${g.delay}ms` } as CSSProperties}
          />
        ))}
      </g>

      <g className="crown">
        {shape.clumps.map((c, i) => (
          <circle
            key={`m${i}`}
            className={`clump mass mt${Math.max(0, c.tone - 1)} ${c.early ? 'early' : ''}`}
            cx={c.cx}
            cy={c.cy}
            r={c.r * 1.15}
            style={clumpStyle(c)}
          />
        ))}
        {shape.clumps
          .filter((c) => c.layer === 'back')
          .map((c, i) => (
            <path key={`b${i}`} className={clumpClass(c)} d={c.d} style={clumpStyle(c)} />
          ))}
        <g className="branches">
          {/* the root flare sits behind the trunk, so only its spread shows */}
          <path className="roots" d={shape.roots} />
          {shape.branches.map((b, i) => (
            <path key={i} d={b.d} className={b.depth >= 4 ? 'twig' : b.depth >= 3 ? 'limb-small' : undefined} />
          ))}
          <path className="bark-lines" d={shape.bark} />
        </g>
        {shape.clumps
          .filter((c) => c.layer === 'front')
          .map((c, i) => (
            <path key={`f${i}`} className={clumpClass(c)} d={c.d} style={clumpStyle(c)} />
          ))}
      </g>

      {/* bright leaves where the sun shines through */}
      <path className="glints" d={shape.glints} />

      {/* light coming through the leaves */}
      <circle className="sun-through" cx={SUN.x} cy={SUN.y} r="240" fill="url(#sun-through)" />
    </svg>
  );
});

export default function Tree({ onDone, announce }: Props) {
  const c = content.tree;
  const shape = useMemo(
    () => buildTree(import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get('treeSeed') ?? 3) : 3),
    [],
  );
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
  const idle = useIdleHint(!revealed);

  useEffect(() => {
    areaRef.current?.focus({ preventScroll: true });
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
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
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
      if (!e.repeat) advance();
    }
  };

  return (
    <div className="tree-scene fade-in-slow" data-season={season}>
      {/* one sky per season; they cross-fade */}
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className={`tree-bg tree-bg-${i} ${i === season ? 'is-on' : ''}`} aria-hidden="true" />
      ))}

      <svg className="tree-land" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="forest-far" d={FOREST_FAR} />
      </svg>
      <div className="tree-mist" aria-hidden="true" />
      <svg className="tree-land near" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">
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
        <path className="forest-near" d={FOREST_NEAR} />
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
        className="tree-area"
        role="application"
        aria-label={c.label}
        aria-describedby="tree-instructions"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (start.current = null)}
        onKeyDown={onKeyDown}
      >
        <TreeArt shape={shape} />
      </div>

      <div className="particles" aria-hidden="true">
        {PARTICLES.map((p, i) => (
          <span
            key={i}
            className="particle"
            style={{ left: p.left, width: p.size, height: p.size, animationDuration: p.dur, animationDelay: p.delay, '--sway': p.sway } as CSSProperties}
          />
        ))}
      </div>

      <p id="tree-instructions" className="visually-hidden">
        {c.instructions}
      </p>

      {idle && !revealed && (
        <div className="swipe-hint" aria-hidden="true">
          <span className="swipe-hint-dot" />
          <span className="hint-text">{c.hint}</span>
        </div>
      )}

      {revealed && (
        <div className="tree-words">
          <p className="scene-line fade-in-slow">{c.line}</p>
          {showContinue && (
            <button type="button" className="quiet-link on-color fade-in-slow" onClick={onDone}>
              {c.continue}
            </button>
          )}
        </div>
      )}

      {!showContinue && <SkipButton onSkip={onDone} />}
    </div>
  );
}
