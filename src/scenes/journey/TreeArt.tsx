import { memo, type CSSProperties } from 'react';
import { GROUND_Y, SUN, type TreeShape } from '../../lib/art/tree';

// The tree itself, drawn as SVG from a TreeShape (see lib/art/tree.ts). It never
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

type Clump = TreeShape['clumps'][number];
const clumpStyle = (c: { delay: number }) => ({ '--d': `${c.delay}ms` }) as CSSProperties;

/**
 * One set of leaves in its own SVG. Leaves fall and grow back a whole set at a
 * time (see tree.css): the GPU fades and moves a set without redrawing its
 * thousands of leaves, where animating each clump would redraw them all, every frame.
 */
function LeafSet({ shape, layer, wave }: { shape: TreeShape; layer: Clump['layer']; wave: Clump['wave'] }) {
  return (
    <svg className={`leaf-set wave${wave}`} viewBox="0 0 600 640" focusable="false">
      {layer === 'back' &&
        shape.masses
          .filter((m) => m.wave === wave)
          .map((m, i) => <path key={`m${i}`} className={`clump mass t${m.tone}`} d={m.d} style={clumpStyle(m)} />)}
      {shape.clumps
        .filter((c) => c.layer === layer && c.wave === wave)
        .map((c, i) => (
          <path key={i} className={`clump t${c.tone} ${c.layer}`} d={c.d} style={clumpStyle(c)} />
        ))}
    </svg>
  );
}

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
          <stop offset="0.12" stopColor="#2c2117" />
          <stop offset="0.5" stopColor="#21180f" />
          <stop offset="0.86" stopColor="#281d14" />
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

    {/* the leaves behind the branches, with the dense shadowed core of each mass under them */}
    <div className="tree-layer tree-back">
      <LeafSet shape={shape} layer="back" wave={0} />
      <LeafSet shape={shape} layer="back" wave={1} />
      <LeafSet shape={shape} layer="back" wave={2} />
    </div>

    <svg className="tree-layer tree-wood" viewBox="0 0 600 640" focusable="false">
        <g className="branches">
          {/* the root flare sits behind the trunk, so only its spread shows */}
          <path className="roots" d={shape.roots} />
          {shape.branches.map((b, i) => (
            <path key={i} d={b.d} className={b.depth === 0 ? 'trunk' : b.depth >= 4 ? 'twig' : undefined} />
          ))}
          <path className="bark-lines" d={shape.bark} />
          <path className="fine-twigs" d={shape.fine} />
        </g>
    </svg>

    <div className="tree-layer tree-front">
      <LeafSet shape={shape} layer="front" wave={0} />
      <LeafSet shape={shape} layer="front" wave={1} />
      <LeafSet shape={shape} layer="front" wave={2} />
      {/* bright leaves where the sun shines through */}
      <svg className="leaf-set" viewBox="0 0 600 640" focusable="false">
        <path className="glints" d={shape.glints} />
      </svg>
    </div>

    {/* light coming through the leaves; it stays put while they move */}
    <svg className="tree-layer tree-light" viewBox="0 0 600 640" focusable="false">
      <circle className="sun-through" cx={SUN.x} cy={SUN.y} r="240" fill="url(#sun-through)" />
    </svg>
    </div>
  );
});

export default TreeArt;
