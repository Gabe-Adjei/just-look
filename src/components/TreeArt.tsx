import { memo, type CSSProperties } from 'react';
import { GROUND_Y, SUN, type TreeShape } from '../lib/tree';

// The tree itself, drawn as SVG from a TreeShape (see lib/tree.ts). It never
// re-renders: seasons are applied by CSS from data-season on the Tree scene,
// and the wind is applied from script to the layers named here (.tree-back,
// .tree-wood, .tree-front). Styles are in styles/tree.css.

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
  ({ '--d': `${c.delay}ms`, '--dx': `${c.dx}px`, '--dy': `${c.dy}px`, '--r': `${Math.round(c.dx * 0.9)}deg` }) as CSSProperties;

/**
 * The tree itself never re-renders; seasons are applied by CSS from the parent.
 *
 * It's drawn as stacked layers that line up exactly: the light and ground,
 * the leaves behind the branches, the wood, and the leaves in front. Each
 * sways by its own amount in the wind, the front leaves most, so the crown
 * moves like a real one, with depth inside it, and the GPU moves each layer
 * without redrawing it.
 */
const TreeArt = memo(function TreeArt({ shape }: { shape: TreeShape }) {
  return (
    <div className="tree" aria-hidden="true">
    <svg className="tree-layer tree-still" viewBox="0 0 600 640" focusable="false">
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

    </svg>

    <svg className="tree-layer tree-back" viewBox="0 0 600 640" focusable="false">
      <g className="crown">
        {/* the dense, shadowed core of each mass, under its leaves */}
        {shape.masses.map((m, i) => (
          <path
            key={`m${i}`}
            className={`clump mass t${m.tone} ${m.early ? 'early' : ''}`}
            d={m.d}
            style={{ '--d': `${m.delay}ms`, '--dx': `${m.dx}px`, '--dy': `${m.dy}px`, '--r': `${Math.round(m.dx * 0.9)}deg` } as CSSProperties}
          />
        ))}
        {shape.clumps
          .filter((c) => c.layer === 'back')
          .map((c, i) => (
            <path key={`b${i}`} className={clumpClass(c)} d={c.d} style={clumpStyle(c)} />
          ))}
      </g>
    </svg>

    <svg className="tree-layer tree-wood" viewBox="0 0 600 640" focusable="false">
        <g className="branches">
          {/* the root flare sits behind the trunk, so only its spread shows */}
          <path className="roots" d={shape.roots} />
          {shape.branches.map((b, i) => (
            <path key={i} d={b.d} className={b.depth >= 4 ? 'twig' : b.depth >= 3 ? 'limb-small' : undefined} />
          ))}
          <path className="bark-lines" d={shape.bark} />
          <path className="fine-twigs" d={shape.fine} />
        </g>
    </svg>

    <svg className="tree-layer tree-front" viewBox="0 0 600 640" focusable="false">
      <g className="crown">
        {shape.clumps
          .filter((c) => c.layer === 'front')
          .map((c, i) => (
            <path key={`f${i}`} className={clumpClass(c)} d={c.d} style={clumpStyle(c)} />
          ))}
      </g>

      {/* bright leaves where the sun shines through */}
      <path className="glints" d={shape.glints} />
    </svg>

    {/* light coming through the leaves; it stays put while they move */}
    <svg className="tree-layer tree-light" viewBox="0 0 600 640" focusable="false">
      <circle className="sun-through" cx={SUN.x} cy={SUN.y} r="240" fill="url(#sun-through)" />
    </svg>
    </div>
  );
});

export default TreeArt;
