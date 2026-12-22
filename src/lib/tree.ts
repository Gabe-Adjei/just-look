// Builds the tree once: a broad, rounded crown on a thick trunk, lit from behind.
// Coordinates are in a 600 x 640 SVG viewBox; the trunk stands at (300, 616).
//
// For density without thousands of DOM nodes, leaves come in clumps: each clump
// is ONE path made of many small leaf shapes. Back clumps (darker) sit behind
// the branches and front clumps in front, so branches weave through the foliage.

import { seededRandom } from './random';
import { makeNoise } from './noise';

export type Clump = {
  d: string;
  /** centre and radius, for the soft foliage mass drawn behind it */
  cx: number;
  cy: number;
  r: number;
  layer: 'back' | 'front';
  /** shade within the season's palette: 0 deep .. 3 brightest (nearest the light) */
  tone: 0 | 1 | 2 | 3;
  /** stagger for color changes and falling, ms */
  delay: number;
  /** how far it drifts and drops as it falls */
  dx: number;
  dy: number;
  /** falls early, already in late autumn */
  early: boolean;
};

export type GroundLeaf = { x: number; y: number; r: number; tone: 0 | 1 | 2 | 3; delay: number };

export type TreeShape = {
  branches: { d: string; w: number; depth: number }[];
  /** root flare where the trunk meets the ground */
  roots: string;
  /** faint bark lines on the trunk */
  bark: string;
  /** small bright leaves where the sun shines through */
  glints: string;
  clumps: Clump[];
  ground: GroundLeaf[];
};

export const GROUND_Y = 616;
/** Where the sun sits behind the tree, low in the crown (as in late-afternoon backlight). */
export const SUN = { x: 330, y: 430 };

// The crown grows inside this oval, which gives it its rounded shape.
const CROWN = { cx: 300, cy: 270, rx: 292, ry: 250 };
const MAX_DEPTH = 6;

const f = (n: number) => n.toFixed(1);

const insideCrown = (x: number, y: number) =>
  ((x - CROWN.cx) / CROWN.rx) ** 2 + ((y - CROWN.cy) / CROWN.ry) ** 2 <= 1;

/** A tapered, gently curved branch outline. */
function limbPath(x1: number, y1: number, x2: number, y2: number, w1: number, w2: number, bend: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const cx = (x1 + x2) / 2 + px * bend * len;
  const cy = (y1 + y2) / 2 + py * bend * len;
  const mid = (w1 + w2) / 4;
  return (
    `M${f(x1 + (px * w1) / 2)} ${f(y1 + (py * w1) / 2)}` +
    `Q${f(cx + px * mid)} ${f(cy + py * mid)} ${f(x2 + (px * w2) / 2)} ${f(y2 + (py * w2) / 2)}` +
    `L${f(x2 - (px * w2) / 2)} ${f(y2 - (py * w2) / 2)}` +
    `Q${f(cx - px * mid)} ${f(cy - py * mid)} ${f(x1 - (px * w1) / 2)} ${f(y1 - (py * w1) / 2)}Z`
  );
}

export function buildTree(seed = 8): TreeShape {
  const rand = seededRandom(seed);
  const branches: { d: string; w: number; depth: number }[] = [];
  const anchors: { x: number; y: number; depth: number }[] = [];

  /** One clump: many small almond leaves in a single path. */
  const clumpPath = (cx: number, cy: number, R: number, count: number) => {
    let d = '';
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * R;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.8;
      const len = 8 + rand() * 7;
      const ang = rand() * Math.PI * 2;
      const ux = Math.cos(ang) * len * 0.5;
      const uy = Math.sin(ang) * len * 0.5;
      const px = -uy * 0.75;
      const py = ux * 0.75;
      d += `M${f(x - ux)} ${f(y - uy)}Q${f(x + px)} ${f(y + py)} ${f(x + ux)} ${f(y + uy)}Q${f(x - px)} ${f(y - py)} ${f(x - ux)} ${f(y - uy)}Z`;
    }
    return d;
  };

  const grow = (x: number, y: number, angle: number, len: number, w: number, depth: number) => {
    // keep the crown rounded: shorten any branch that would poke out of the oval
    let x2 = x + Math.cos(angle) * len;
    let y2 = y + Math.sin(angle) * len;
    for (let k = 0; k < 4 && depth > 0 && !insideCrown(x2, y2); k++) {
      len *= 0.75;
      x2 = x + Math.cos(angle) * len;
      y2 = y + Math.sin(angle) * len;
    }
    const w2 = Math.max(0.8, w * (depth === 0 ? 0.55 : 0.58));
    branches.push({ d: limbPath(x, y, x2, y2, w, w2, (rand() - 0.5) * 0.2), w, depth });

    if (depth >= MAX_DEPTH - 1) anchors.push({ x: x2, y: y2, depth });
    if (depth === MAX_DEPTH) return;

    if (depth === 0) {
      // the trunk opens into a few great limbs, wide like an oak
      const limbs = [-0.62, -0.18, 0.26, 0.66];
      for (const l of limbs) grow(x2, y2, angle + l + (rand() - 0.5) * 0.15, len * (0.82 + rand() * 0.15), w2 * 0.82, 1);
      return;
    }
    const spread = 0.34 + rand() * 0.26;
    const up = (a: number) => a * 0.92 + (-Math.PI / 2) * 0.08;
    const next = () => len * (0.72 + rand() * 0.12);
    grow(x2, y2, up(angle - spread), next(), w2, depth + 1);
    grow(x2, y2, up(angle + spread), next(), w2, depth + 1);
    if (depth < 4 && rand() < 0.22) grow(x2, y2, up(angle + (rand() - 0.5) * 0.3), next() * 0.85, w2 * 0.8, depth + 1);
  };

  grow(300, GROUND_Y, -Math.PI / 2, 150, 48, 0);

  // Leaves: brighter near the light, deeper away from it; back clumps darker still.
  const tone = (x: number, y: number, back: boolean) => {
    const near = 1 - Math.min(1, Math.hypot(x - SUN.x, (y - SUN.y) * 1.2) / 320);
    const skyLit = Math.max(0, 1 - (y - 40) / 160) * 0.9; // the top of the crown catches the sky
    const v = near * 3.2 + skyLit + (rand() - 0.5) * 1.4 - (back ? 1.1 : 0);
    return Math.max(0, Math.min(3, Math.round(v))) as Clump['tone'];
  };
  const clump = (x: number, y: number, R: number, count: number, layer: Clump['layer']): Clump => ({
    d: clumpPath(x, y, R, count),
    cx: x,
    cy: y,
    r: R,
    layer,
    tone: tone(x, y, layer === 'back'),
    delay: Math.round(rand() * 1100 + Math.abs(x - 300) * 0.8),
    dx: (rand() - 0.5) * 60,
    dy: 50 + rand() * 90,
    early: rand() < 0.25,
  });

  const clumps: Clump[] = [];

  // Fill the whole crown with foliage, on a jittered grid inside a lobed oval.
  // A second noise carves a few gaps, so branches and sky show through.
  const { noise2 } = makeNoise(seed * 7 + 1);
  const FILL = { cx: 300, cy: 262, rx: 286, ry: 228 };
  for (let gy = FILL.cy - FILL.ry; gy <= FILL.cy + FILL.ry; gy += 25) {
    for (let gx = FILL.cx - FILL.rx; gx <= FILL.cx + FILL.rx; gx += 29) {
      const x = gx + (rand() - 0.5) * 22;
      const y = gy + (rand() - 0.5) * 20;
      const ang = Math.atan2(y - FILL.cy, x - FILL.cx);
      const lobe = 0.86 + 0.2 * noise2(Math.cos(ang) * 2.2 + 5, Math.sin(ang) * 2.2 + 5);
      const dist = Math.hypot((x - FILL.cx) / FILL.rx, (y - FILL.cy) / FILL.ry);
      if (dist > lobe) continue;
      if (noise2(x * 0.018, y * 0.018) < 0.2) continue; // a gap
      // thinner low in the middle, where the great limbs leave the trunk
      if (y > FILL.cy + FILL.ry * 0.55 && Math.abs(x - 300) < 120 && rand() < 0.7) continue;
      const front = rand() < 0.42;
      clumps.push(clump(x, y, 22 + rand() * 8, front ? 14 : 12, front ? 'front' : 'back'));
    }
  }
  // and a lighter clump at each twig end, so the outline stays ragged and leafy
  for (const a of anchors) {
    if (a.depth === MAX_DEPTH) clumps.push(clump(a.x, a.y, 17 + rand() * 7, 9, 'front'));
  }
  // back to front within each layer
  clumps.sort((a, b) => (a.layer === b.layer ? 0 : a.layer === 'back' ? -1 : 1));

  // Fallen leaves on the grass around the trunk (seen in autumn).
  const ground: GroundLeaf[] = Array.from({ length: 140 }, () => {
    const t = rand();
    const spread = 60 + t * 250;
    const x = 300 + (rand() - 0.5) * 2 * spread;
    return {
      x,
      y: GROUND_Y - 2 + rand() * 22,
      r: 1.6 + rand() * 2.4,
      tone: Math.floor(rand() * 4) as GroundLeaf['tone'],
      delay: Math.round(rand() * 2400),
    };
  });

  // Root flare: the trunk widens into the ground in a few soft buttresses.
  const T = 24; // half the trunk's width at the base
  const roots =
    `M${300 - T + 3} ${GROUND_Y - 40}` +
    `C${300 - T + 1} ${GROUND_Y - 14} ${300 - T - 14} ${GROUND_Y - 4} ${300 - T - 42} ${GROUND_Y + 3}` +
    `L${300 - T - 18} ${GROUND_Y + 5}` +
    `C${300 - 12} ${GROUND_Y + 1} ${300 - 4} ${GROUND_Y + 6} ${300 + 6} ${GROUND_Y + 6}` +
    `C${300 + 16} ${GROUND_Y + 6} ${300 + T + 6} ${GROUND_Y + 2} ${300 + T + 38} ${GROUND_Y + 4}` +
    `L${300 + T + 30} ${GROUND_Y + 1}` +
    `C${300 + T + 10} ${GROUND_Y - 4} ${300 + T - 1} ${GROUND_Y - 16} ${300 + T - 3} ${GROUND_Y - 40}Z`;

  // Bark: a few long, faint, wavering lines up the trunk.
  let bark = '';
  for (let i = 0; i < 9; i++) {
    const x0 = 300 - T * 0.45 + (i / 8) * T * 0.9 + (rand() - 0.5) * 2;
    const y0 = GROUND_Y - rand() * 10;
    const h = 40 + rand() * 55;
    bark += `M${f(x0)} ${f(y0)}C${f(x0 + (rand() - 0.5) * 3)} ${f(y0 - h * 0.35)} ${f(x0 + (rand() - 0.5) * 3)} ${f(y0 - h * 0.7)} ${f(x0 + (rand() - 0.5) * 2)} ${f(y0 - h)}`;
  }

  // Glints: bright little leaves where the sun comes through the lower crown.
  let glints = '';
  for (let i = 0; i < 110; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.pow(rand(), 0.7) * 170;
    const x = SUN.x + Math.cos(a) * r * 1.3;
    const y = SUN.y - 30 + Math.sin(a) * r * 0.75;
    if (!insideCrown(x, y) || y > SUN.y + 70) continue;
    const len = 5 + rand() * 6;
    const ang = rand() * Math.PI * 2;
    const ux = Math.cos(ang) * len * 0.5;
    const uy = Math.sin(ang) * len * 0.5;
    glints += `M${f(x - ux)} ${f(y - uy)}Q${f(x - uy * 0.7)} ${f(y + ux * 0.7)} ${f(x + ux)} ${f(y + uy)}Q${f(x + uy * 0.7)} ${f(y - ux * 0.7)} ${f(x - ux)} ${f(y - uy)}Z`;
  }

  return { branches, clumps, ground, roots, bark, glints };
}
