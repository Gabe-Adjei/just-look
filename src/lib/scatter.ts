// Scattering shared posts like the stars behind them (the answer wall and the
// verse wall). Each post gets a place and a depth from its id, so it sits in
// the same spot on every visit:
// - --dx, --dy: a nudge from its place in the flow, -1 to 1
// - --z: depth, 0 far (small, dim) to 1 near (big, bright)
// - --drift, --drift-delay: its own slow drift
// scatter.css turns these into position, size, brightness and motion.

import type { CSSProperties } from 'react';
import { seededRandom } from './art/random';

/** Posts longer than this are kept near and given more room, so they stay readable. */
export const LONG = 120;

/** Up to this many posts, a wall lists them simply: a scatter of two or three looks lopsided, not like stars. */
export const FEW = 3;

/** Where someone's own post sits on a wall: in front, not nudged aside, so it's easy to find. */
export const NEAREST = { '--z': 1, '--dx': 0, '--dy': 0 } as CSSProperties;

export function placeFor(id: string | number, text: string): CSSProperties {
  let hash = 2166136261;
  for (const ch of String(id)) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  const rand = seededRandom(hash);
  // short posts can sit anywhere in depth; longer ones come nearer, to be read
  const z = text.length > LONG ? 0.85 + rand() * 0.15 : text.length > 40 ? 0.45 + rand() * 0.55 : rand();
  return {
    '--dx': (rand() * 2 - 1).toFixed(3),
    '--dy': (rand() * 2 - 1).toFixed(3),
    '--z': z.toFixed(3),
    '--drift': `${(11 + rand() * 9).toFixed(1)}s`,
    '--drift-delay': `${(-rand() * 20).toFixed(1)}s`,
  } as CSSProperties;
}
