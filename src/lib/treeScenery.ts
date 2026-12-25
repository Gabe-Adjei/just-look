// Everything around the tree that's made once, in code: the forest and the
// grass on the hills, the drifting leaves and snow, and the wind.
//
// The SVG paths are in the land's own 1000 x 300 viewBox (see Tree.tsx).
// Nothing here touches the page; the Tree scene puts it all on screen.

import { seededRandom } from './random';

/**
 * Drifting leaves or snow, depending on the season, at different distances:
 * far ones small, faint and slow; near ones large, quick and out of focus.
 * Each leaf also tumbles in 3D as it falls, so it turns edge-on and back.
 */
export const PARTICLES = (() => {
  const rand = seededRandom(5);
  return Array.from({ length: 28 }, () => {
    const z = rand(); // 0 far .. 1 near
    return {
      left: `${rand() * 100}%`,
      size: `${0.22 + z * z * 0.75}rem`,
      dur: `${16 - z * 8 + rand() * 4}s`,
      delay: `${-rand() * 20}s`,
      sway: `${(rand() - 0.5) * (4 + z * 8)}rem`,
      spin: `${1.6 + rand() * 2.6}s`,
      spinDelay: `${-rand() * 4}s`,
      blur: z > 0.82 ? `${((z - 0.82) * 14).toFixed(1)}px` : z < 0.15 ? '0.6px' : '0px',
      alpha: (0.5 + z * 0.5).toFixed(2),
    };
  });
})();

/**
 * The wind, in degrees of lean, at time `t` (seconds): a few slow, unrelated
 * waves that never line up the same way twice, plus an occasional stronger
 * gust. Being a smooth sum, the motion never stops dead or jerks.
 */
export const wind = (t: number) => {
  const gust = Math.pow(Math.max(0, Math.sin(t * 0.16 + 0.8)), 3) * 0.55;
  return 0.3 * Math.sin(t * 0.41) + 0.18 * Math.sin(t * 0.93 + 1.3) + 0.08 * Math.sin(t * 2.1 + 0.4) + gust;
};

/** How each layer of the tree takes the wind: how far it bends, how late, and how much it flutters. */
export const SWAY = [
  { sel: '.tree-back', amp: 0.55, lag: 0.12, flutter: 0.02 },
  { sel: '.tree-wood', amp: 0.45, lag: 0, flutter: 0 },
  { sel: '.tree-front', amp: 0.95, lag: 0.4, flutter: 0.05 },
];

/** Lean a layer by `deg`, carrying it a touch sideways as it bends. */
export const leanLayer = (el: HTMLElement | SVGElement, deg: number) => {
  el.style.transform = `rotate(${deg.toFixed(3)}deg) translateX(${(deg * 1.6).toFixed(2)}px)`;
};

/** How far (px) each layer moves with the camera: the sky not at all, the falling leaves most. */
// The meadow and the tree move together, so the tree stays standing on its ground.
export const DEPTH = { far: 3, mist: 5, forest: 8, near: 14, tree: 14, air: 28 };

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
export const FOREST_FAR = forestPath(3, 126, 14, 8);
export const FOREST_NEAR = forestPath(7, 176, 10, 11);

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
export const GRASS = grassPath(17, 900, () => true);
/** Blade tips near the sun catch the light. */
export const GRASS_LIT = grassPath(23, 500, (x) => Math.abs(x - 520) < 230);
