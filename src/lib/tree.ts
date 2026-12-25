// Builds the tree once: a broad, rounded crown on a thick trunk, lit from behind.
// Coordinates are in a 600 x 640 SVG viewBox; the trunk stands at (300, 616).
//
// A real crown isn't one oval: it's a cluster of billowing masses, one where
// each big limb ends, each lit on top and shadowed underneath. So leaves are
// grown in masses around the ends of the limbs, which also gives the outline
// its lumps and gaps.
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
  /** stagger for color changes, ms */
  delay: number;
  /** when it lets go: 0 already in late autumn, then 1 and 2 as winter comes */
  wave: 0 | 1 | 2;
};

/** One billowing mass of foliage: a dark solid core under its leaves. */
export type Mass = {
  /** its outline: lobed and uneven, never a clean oval */
  d: string;
  tone: 0 | 1 | 2 | 3;
  cx: number;
  cy: number;
  r: number;
  delay: number;
  wave: 0 | 1 | 2;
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
  /** the fine haze of twigs at every branch end, seen when the tree is bare */
  fine: string;
  clumps: Clump[];
  masses: Mass[];
  ground: GroundLeaf[];
  /** how far the leaves reach left and right, in viewBox units (they can pass its edges) */
  span: [number, number];
};

export const GROUND_Y = 616;
/** Where the sun sits behind the tree, low in the crown (as in late-afternoon backlight). */
export const SUN = { x: 330, y: 430 };

// The crown grows inside an oval, which gives it its rounded shape: broad and
// spreading, like an oak in a field, or (`upright` 1) narrower and taller, like
// a lime or a beech, for tall narrow screens where a broad crown can't fit.
const crownFor = (upright: number) => ({ cx: 300, cy: 262 - 20 * upright, rx: 222 - 80 * upright, ry: 205 + 40 * upright });
const MAX_DEPTH = 6;

const f = (n: number) => n.toFixed(1);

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

export function buildTree(seed = 8, upright = 0): TreeShape {
  const CROWN = crownFor(upright);
  const insideCrown = (x: number, y: number) =>
    ((x - CROWN.cx) / CROWN.rx) ** 2 + ((y - CROWN.cy) / CROWN.ry) ** 2 <= 1;
  // an upright tree's limbs climb more steeply, so they still reach its edge
  const splay = 1 - 0.3 * upright;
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
      // small against the tree, as real leaves are: the crown reads as texture, not as shapes
      const len = 4.2 + rand() * 3.8;
      // hanging leaves point down and out more often than up
      const ang = rand() < 0.6 ? Math.PI / 2 + (rand() - 0.5) * 2.4 : rand() * Math.PI * 2;
      const ux = Math.cos(ang) * len * 0.5;
      const uy = Math.sin(ang) * len * 0.5;
      const k = 0.55 + rand() * 0.25; // broad or narrow
      const px = -uy * k;
      const py = ux * k;
      // relative coordinates keep thousands of leaves in a short path
      d += `M${f(x - ux)} ${f(y - uy)}q${f(ux + px)} ${f(uy + py)} ${f(2 * ux)} ${f(2 * uy)}q${f(-ux - px)} ${f(-uy - py)} ${f(-2 * ux)} ${f(-2 * uy)}z`;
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
    // older, thicker limbs bend more; nothing in a real tree grows quite straight
    const bend = (rand() - 0.5) * (depth === 0 ? 0.16 : depth < 3 ? 0.38 : 0.26);
    branches.push({ d: limbPath(x, y, x2, y2, w, w2, bend), w, depth });

    if ((depth >= 1 && depth <= 3) || depth >= MAX_DEPTH - 1) anchors.push({ x: x2, y: y2, depth });
    if (depth === MAX_DEPTH) return;

    if (depth === 0) {
      // the trunk opens into a few great limbs, wide like an oak
      const limbs = [-0.62, -0.18, 0.26, 0.66].map((l) => l * splay);
      for (const l of limbs) grow(x2, y2, angle + l + (rand() - 0.5) * 0.15, len * (0.82 + rand() * 0.15), w2 * 0.82, 1);
      return;
    }
    const spread = (0.34 + rand() * 0.26) * (1 - 0.18 * upright);
    const up = (a: number) => a * 0.92 + (-Math.PI / 2) * 0.08;
    const next = () => len * (0.72 + rand() * 0.12);
    grow(x2, y2, up(angle - spread), next(), w2, depth + 1);
    grow(x2, y2, up(angle + spread), next(), w2, depth + 1);
    if (depth < 4 && rand() < 0.22) grow(x2, y2, up(angle + (rand() - 0.5) * 0.3), next() * 0.85, w2 * 0.8, depth + 1);
  };

  grow(300, GROUND_Y, -Math.PI / 2, 158, 58, 0);

  // A clump's shade: the top of each mass catches the sky, its underside falls
  // into shadow, and leaves near the sun glow. Back clumps are darker still.
  const tone = (x: number, y: number, m: { cy: number; r: number }, back: boolean) => {
    const near = 1 - Math.min(1, Math.hypot(x - SUN.x, (y - SUN.y) * 1.2) / 300);
    const top = (m.cy - y) / m.r; // +1 at the top of its mass, -1 underneath
    const skyLit = Math.max(0, 1 - (y - 50) / 180) * 0.6;
    const v = 1.1 + top * 1.35 + near * 2.2 + skyLit + (rand() - 0.5) * 0.9 - (back ? 0.9 : 0);
    return Math.max(0, Math.min(3, Math.round(v))) as Clump['tone'];
  };
  const falling = (x: number) => ({
    delay: Math.round(rand() * 1100 + Math.abs(x - 300) * 0.8),
    wave: (rand() < 0.25 ? 0 : rand() < 0.5 ? 1 : 2) as Clump['wave'],
  });
  const clump = (x: number, y: number, R: number, count: number, layer: Clump['layer'], m: { cy: number; r: number }): Clump => ({
    d: clumpPath(x, y, R, count),
    cx: x,
    cy: y,
    r: R,
    layer,
    tone: tone(x, y, m, layer === 'back'),
    ...falling(x),
  });

  const clumps: Clump[] = [];
  const { noise2 } = makeNoise(seed * 7 + 1);

  // Masses where the limbs end, high and low, so the whole crown is full.
  const centres = anchors
    .filter((a) => a.depth >= 1 && a.depth <= 3)
    .map((a) => ({
      x: a.x + (a.depth === 1 ? Math.sign(a.x - 300) * 26 * (1 - upright) : 0),
      y: a.y - (a.depth === 3 ? 22 : a.depth === 2 ? 30 : 8),
      // an upright crown is built of smaller masses, kept within its narrower oval
      r: (a.depth === 3 ? 78 + rand() * 22 : a.depth === 2 ? 72 + rand() * 18 : 74 + rand() * 14) * (1 - 0.22 * upright),
    }))
    .map((m) => {
      const half = CROWN.rx - m.r * (0.15 + 0.35 * upright);
      return { ...m, x: Math.max(26 + m.r * 0.8, 300 - half, Math.min(574 - m.r * 0.8, 300 + half, m.x)), y: Math.max(16 + m.r * 0.7, m.y) };
    });

  /** Which mass a point belongs to (the one it's deepest inside), and how deep. */
  const massAt = (x: number, y: number) => {
    let best: (typeof centres)[number] | null = null;
    let depthIn = -Infinity;
    centres.forEach((m, i) => {
      const ang = Math.atan2(y - m.y, x - m.x);
      // each mass has a lumpy edge, a little flatter underneath
      const edge = m.r * (0.84 + 0.28 * noise2(Math.cos(ang) * 1.7 + i * 3.3, Math.sin(ang) * 1.7 + i * 1.9));
      const d = 1 - Math.hypot(x - m.x, (y - m.y) * (y > m.y ? 1.2 : 1)) / edge;
      if (d > depthIn) {
        depthIn = d;
        best = m;
      }
    });
    return { m: best as unknown as (typeof centres)[number], depthIn };
  };

  // Fill the union of the masses on a jittered grid; a second noise carves gaps.
  for (let gy = 10; gy <= 500; gy += 19) {
    for (let gx = 10; gx <= 590; gx += 21) {
      const x = gx + (rand() - 0.5) * 16;
      const y = gy + (rand() - 0.5) * 14;
      const { m, depthIn } = massAt(x, y);
      if (depthIn < 0) continue;
      if (noise2(x * 0.018 + 4, y * 0.018) < 0.13) continue; // a gap of sky
      // thinner low in the middle, where the great limbs leave the trunk
      if (y > 400 && Math.abs(x - 300) < 110 && rand() < 0.75) continue;
      const low = y > m.y + m.r * 0.3;
      const front = !low && rand() < 0.62;
      clumps.push(clump(x, y, 18 + rand() * 7, front ? 30 : 24, front ? 'front' : 'back', { cy: m.y, r: m.r }));
    }
  }
  // a few loose sprays at the twig ends, for a ragged outline
  for (const a of anchors) {
    if (a.depth !== MAX_DEPTH || rand() < 0.6) continue;
    if (massAt(a.x, a.y).depthIn > 0.15) continue;
    clumps.push(clump(a.x, a.y, 11 + rand() * 6, 12, 'front', { cy: a.y + 30, r: 60 }));
  }
  // back to front within each layer
  clumps.sort((a, b) => (a.layer === b.layer ? 0 : a.layer === 'back' ? -1 : 1));

  // Under each clump, a solid core one shade deeper, so the crown reads as
  // dense. Its edge is lobed and uneven, and it sits a little inside the
  // clump's leaves, so the crown's outline is made of leaves, not of discs.
  const blob = (cx: number, cy: number, r: number) => {
    const n = 9;
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + rand() * 0.4;
      const k = 0.74 + rand() * 0.28;
      return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k * 0.84];
    });
    // a smooth closed curve through the midpoints, with the points as controls
    const mid = (i: number) => {
      const a = pts[i % n];
      const b = pts[(i + 1) % n];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
    let d = `M${f(mid(0)[0])} ${f(mid(0)[1])}`;
    for (let i = 1; i <= n; i++) {
      const c = pts[i % n];
      const m = mid(i);
      d += `Q${f(c[0])} ${f(c[1])} ${f(m[0])} ${f(m[1])}`;
    }
    d += 'Z';
    // its rim is leaves, pointing outward, so no smooth edge ever shows
    const rim = Math.round(r * 0.75);
    for (let i = 0; i < rim; i++) {
      const a = (i / rim) * Math.PI * 2 + rand() * 0.3;
      const rr = r * (0.82 + rand() * 0.22);
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr * 0.84;
      const len = 5 + rand() * 3.5;
      const ang = a + (rand() - 0.5) * 1.2;
      const ux = Math.cos(ang) * len * 0.5;
      const uy = Math.sin(ang) * len * 0.5;
      const px = -uy * 0.65;
      const py = ux * 0.65;
      d += `M${f(x - ux)} ${f(y - uy)}q${f(ux + px)} ${f(uy + py)} ${f(2 * ux)} ${f(2 * uy)}q${f(-ux - px)} ${f(-uy - py)} ${f(-2 * ux)} ${f(-2 * uy)}z`;
    }
    return d;
  };
  const masses: Mass[] = clumps
    .filter((c) => c.r > 17)
    .map((c) => ({
      d: blob(c.cx, c.cy, c.r * 0.8),
      cx: c.cx,
      cy: c.cy,
      r: c.r * 0.8,
      delay: c.delay,
      wave: c.wave,
      tone: Math.max(0, c.tone - 1) as Clump['tone'],
    }));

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
  const T = 29; // half the trunk's width at the base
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
  // ridged bark: many broken, wavering furrows, longer near the base
  for (let i = 0; i < 26; i++) {
    const x0 = 300 - T * 0.5 + rand() * T;
    const y0 = GROUND_Y - rand() * 120;
    const h = 18 + rand() * 46;
    bark += `M${f(x0)} ${f(y0)}C${f(x0 + (rand() - 0.5) * 3)} ${f(y0 - h * 0.35)} ${f(x0 + (rand() - 0.5) * 3)} ${f(y0 - h * 0.7)} ${f(x0 + (rand() - 0.5) * 2)} ${f(y0 - h)}`;
  }

  // Fine twigs: a few short, thin, slightly crooked strokes from each branch end,
  // reaching up and out, so a bare tree ends in a haze rather than neat forks.
  let fine = '';
  for (const a of anchors) {
    if (a.depth < MAX_DEPTH - 1) continue;
    const out = Math.atan2(a.y - 330, a.x - 300); // roughly away from the crown's heart
    const n = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const ang = out * 0.6 + (-Math.PI / 2) * 0.4 + (rand() - 0.5) * 1.3;
      const len = 9 + rand() * 14;
      const ex = a.x + Math.cos(ang) * len;
      const ey = a.y + Math.sin(ang) * len;
      const mx = a.x + Math.cos(ang) * len * 0.5 + (rand() - 0.5) * 5;
      const my = a.y + Math.sin(ang) * len * 0.5 + (rand() - 0.5) * 5;
      fine += `M${f(a.x)} ${f(a.y)}Q${f(mx)} ${f(my)} ${f(ex)} ${f(ey)}`;
      // and a smaller fork off it, so the tips end in a fine, uneven haze
      if (rand() < 0.7) {
        const b = ang + (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.4);
        const sx = (a.x + ex) / 2 + (mx - (a.x + ex) / 2) * 0.5;
        const sy = (a.y + ey) / 2 + (my - (a.y + ey) / 2) * 0.5;
        const l2 = len * (0.4 + rand() * 0.3);
        fine += `M${f(sx)} ${f(sy)}L${f(sx + Math.cos(b) * l2)} ${f(sy + Math.sin(b) * l2)}`;
      }
    }
  }

  // Glints: bright little leaves where the sun comes through the lower crown.
  let glints = '';
  for (let i = 0; i < 110; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.pow(rand(), 0.7) * 170;
    const x = SUN.x + Math.cos(a) * r * 1.3;
    const y = SUN.y - 30 + Math.sin(a) * r * 0.75;
    if (!insideCrown(x, y) || y > SUN.y + 70) continue;
    const len = 3 + rand() * 3;
    const ang = rand() * Math.PI * 2;
    const ux = Math.cos(ang) * len * 0.5;
    const uy = Math.sin(ang) * len * 0.5;
    glints += `M${f(x - ux)} ${f(y - uy)}Q${f(x - uy * 0.7)} ${f(y + ux * 0.7)} ${f(x + ux)} ${f(y + uy)}Q${f(x + uy * 0.7)} ${f(y - ux * 0.7)} ${f(x - ux)} ${f(y - uy)}Z`;
  }

  // a leaf reaches about 8 units past its clump's radius
  let left = 300;
  let right = 300;
  for (const c of clumps) {
    left = Math.min(left, c.cx - c.r - 8);
    right = Math.max(right, c.cx + c.r + 8);
  }

  return { branches, clumps, masses, ground, roots, bark, glints, fine, span: [left, right] };
}
