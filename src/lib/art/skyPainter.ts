// The painted sky. Plain TypeScript, no React.
//
// Layers, back to front:
//   sky     - a gradient that moves from afternoon to a full sunset as more is painted
//   clouds  - a few soft clouds drifting by, lit from below as the sun goes down
//   paint   - a half-resolution, see-through canvas the strokes land on; it slowly streams sideways
//   glow    - a tiny copy of the paint, stretched back over it, for soft bloom
//   haze    - a faint warm band above the horizon
//   land    - a dark, distant treeline so it reads as sky, not as a canvas
//   vignette
//
// Painting brings on the sunset: the sky starts as a pale afternoon blue, and
// every stroke moves it further into evening, through golden hour to
// a full, bright sunset. The paint follows the sky, violet near the top through rose and
// coral to gold near the hills. "Never the same twice": each visit gets its own seed, and the colours
// still drift a little with time, distance dragged and position on screen.

import { Clouds } from './clouds';
import { makeCanvas, makeNoise } from './noise';

type RGB = [number, number, number];
/**
 * A sunset's colours from the top of the sky down to the hills: soft, never
 * neon. 0 is high up, 1 is just above the horizon.
 */
const SUNSET: RGB[] = [
  [150, 104, 196], // violet
  [208, 108, 172], // orchid
  [246, 108, 128], // rose
  [255, 124, 88], // coral
  [255, 148, 56], // orange
  [255, 178, 60], // amber
  [255, 212, 104], // gold
];
const WARM_WHITE: RGB = [255, 244, 228];
/**
 * The sky behind the paint at four moments of the evening, top to bottom at
 * SKY_STOPS. Painting moves it from the first to the last.
 */
const SKY_STOPS = [0, 0.35, 0.6, 0.78, 0.88, 0.95];
const EVENING: { at: number; colors: string[] }[] = [
  { at: 0, colors: ['#3f78bd', '#6a9bd3', '#94bbe0', '#b9d2e8', '#d4e2ec', '#e6ecef'] }, // afternoon
  { at: 0.4, colors: ['#4a6fb0', '#7e8fc4', '#d2a3b4', '#f7b48e', '#ffc979', '#ffdf96'] }, // golden hour
  { at: 0.72, colors: ['#4a4a9a', '#8c63a8', '#ea7f8a', '#ff9a5e', '#ffb347', '#ffd36e'] }, // sunset
  { at: 1, colors: ['#4b3b8e', '#a24e92', '#f2606e', '#ff7a3d', '#ff9a2e', '#ffc04f'] }, // blazing
];
const hex = (c: string): RGB => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const css = (c: RGB) => `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0})`;
/** The sky's colours at this point in the evening (0 afternoon, 1 a full sunset). */
function eveningColors(p: number): RGB[] {
  let i = 0;
  while (i < EVENING.length - 2 && p > EVENING[i + 1].at) i++;
  const a = EVENING[i];
  const b = EVENING[i + 1];
  const k = smoothstep(0, 1, (p - a.at) / (b.at - a.at));
  return a.colors.map((c, j) => mix(hex(c), hex(b.colors[j]), k));
}

function sunset(u: number): RGB {
  const x = Math.min(1, Math.max(0, u)) * (SUNSET.length - 1);
  const i = Math.min(SUNSET.length - 2, Math.floor(x));
  const k = x - i;
  const a = SUNSET[i];
  const b = SUNSET[i + 1];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

type Point = { x: number; y: number };

const PAINT_SCALE = 0.5;
const DISPLAY_MAX_SCALE = 1.5;
const GLOW_DIVISOR = 14;
const BRUSH_SIZE = 128;
const BRUSH_COUNT = 4;
/** Where the treeline sits, as a share of height. */
const HORIZON = 0.9;

// Brush textures are the slowest thing to make, so they're made once and shared.
let brushCache: HTMLCanvasElement[] | null = null;
function getBrushes() {
  if (!brushCache) {
    const { fbm } = makeNoise(4242);
    brushCache = Array.from({ length: BRUSH_COUNT }, (_, i) => makeBrush(i, fbm));
  }
  return brushCache;
}

/** Build the brush textures ahead of time, during a quiet moment. */
export function warmUpSky() {
  getBrushes();
}

/**
 * A streaky brush mark: soft, ragged edges with fine strands running along it,
 * like a dry brush or high cirrus. It is stretched along the stroke when used.
 */
function makeBrush(k: number, fbm: ReturnType<typeof makeNoise>['fbm']): HTMLCanvasElement {
  const S = BRUSH_SIZE;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x / S) * 2 - 1;
      const dy = (y / S) * 2 - 1;
      const d = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const edge = 0.55 + 0.45 * fbm(Math.cos(ang) * 1.8 + k * 9, Math.sin(ang) * 1.8 + k * 4, 3);
      const body = 1 - smoothstep(edge * 0.2, edge, d);
      // strands: stretched noise, fine across and long along the mark
      const strands = fbm(x * 0.014 + k * 17, y * 0.085 + k * 5, 4);
      const grain = fbm(x * 0.09 + k * 31, y * 0.09, 2);
      const a = body * (0.35 + 0.65 * smoothstep(0.25, 0.8, strands * 0.8 + grain * 0.3));
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}


export class SkyPainter {
  private display: HTMLCanvasElement;
  private dctx: CanvasRenderingContext2D;
  private paint = makeCanvas(1, 1);
  private pctx = this.paint.getContext('2d', { willReadFrequently: true })!;
  private scratch = makeCanvas(1, 1);
  private sctx = this.scratch.getContext('2d')!;
  private glow = makeCanvas(1, 1);
  private gctx = this.glow.getContext('2d')!;
  private tint = makeCanvas(BRUSH_SIZE, BRUSH_SIZE);
  private tctx = this.tint.getContext('2d')!;
  private brushes: HTMLCanvasElement[];
  private land: Path2D | null = null;
  private w = 0;
  private h = 0;
  private travelled = 0;
  private stamps = 0;
  private readonly seed = Math.random() * 100;
  private readonly start = performance.now();
  private readonly noise = makeNoise(Math.floor(Math.random() * 1e6));

  // Coarse grid that tracks how much of the sky has been touched.
  private readonly cols = 14;
  private rows = 24;
  private covered = new Uint8Array(this.cols * this.rows);
  private coveredCount = 0;

  /** True when something changed and the display needs drawing again. */
  dirty = true;
  /**
   * How much painting takes the sky all the way to a full sunset, in brushwork as long
   * as the screen's width plus its height. Painting over the same place again
   * counts too: the more you paint, the deeper the sunset.
   */
  sunsetAt = 3;
  /** Brushwork so far, in CSS pixels dragged (a fresh touch counts a little). */
  private painted = 0;
  /** How far into the evening it is, 0 afternoon to 1 a full sunset. It eases after the paint. */
  private evening = 0;
  /** The least the evening can be: raised once the line shows (see finish). */
  private floor = 0;
  private flowT = 0;
  private lastRender = performance.now();
  private clouds = new Clouds(this.seed);

  constructor(display: HTMLCanvasElement) {
    this.display = display;
    const ctx = display.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.dctx = ctx;
    this.brushes = getBrushes();
  }

  /** Fit to the screen, keeping what has been painted so far. */
  resize(w: number, h: number) {
    if (w === 0 || h === 0) return;
    const first = this.w === 0;

    const pw = Math.round(w * PAINT_SCALE);
    const ph = Math.round(h * PAINT_SCALE);
    if (!first) {
      this.scratch.width = this.paint.width;
      this.scratch.height = this.paint.height;
      this.sctx.drawImage(this.paint, 0, 0);
    }
    this.paint.width = pw;
    this.paint.height = ph;
    if (first) {
      this.rows = Math.max(8, Math.min(32, Math.round((this.cols * h) / w)));
      this.covered = new Uint8Array(this.cols * this.rows);
    } else {
      this.pctx.drawImage(this.scratch, 0, 0, pw, ph);
    }
    this.scratch.width = pw;
    this.scratch.height = ph;
    this.glow.width = Math.max(4, Math.round(w / GLOW_DIVISOR));
    this.glow.height = Math.max(4, Math.round(h / GLOW_DIVISOR));

    const s = Math.min(window.devicePixelRatio || 1, DISPLAY_MAX_SCALE);
    this.display.width = Math.round(w * s);
    this.display.height = Math.round(h * s);
    this.dctx.setTransform(s, 0, 0, s, 0, 0);

    this.w = w;
    this.h = h;
    this.land = this.makeLand();
    this.clouds.resize(w, h);
    this.dirty = true;
  }

  /** Distant hills with a ragged treeline along the top. */
  private makeLand(): Path2D {
    const { fbm } = this.noise;
    const { w, h } = this;
    const base = h * HORIZON;
    const p = new Path2D();
    p.moveTo(0, h);
    for (let x = 0; x <= w; x += 3) {
      const hills = fbm(x * 0.0025 + 3, 1.7, 3) * h * 0.07;
      const trees = Math.pow(fbm(x * 0.06, 8.3, 3), 3) * h * 0.03;
      p.lineTo(x, base - hills - trees + h * 0.02);
    }
    p.lineTo(w, h);
    p.closePath();
    return p;
  }

  /** Share of the sky that has been touched, from 0 to 1. */
  coverage(): number {
    return this.coveredCount / this.covered.length;
  }

  private get brush(): number {
    return Math.min(this.w, this.h) * 0.12 + 20;
  }

  /**
   * Paint from `from` to `to` (CSS pixels). `from` null means a fresh touch,
   * which blooms in place. `speed` is in px/ms and widens the brush.
   */
  stroke(from: Point | null, to: Point, speed = 0, bloom = 1) {
    const r = this.brush * (0.85 + Math.min(speed, 2) * 0.3) * bloom;
    if (!from) {
      this.painted += r;
      for (let i = 0; i < 4; i++) this.stamp(to.x, to.y, r * (0.8 + i * 0.2), Math.random() * Math.PI * 2);
    } else {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dist = Math.hypot(dx, dy);
      const step = Math.max(2, r * 0.2);
      const n = Math.max(1, Math.ceil(dist / step));
      const dir = Math.atan2(dy, dx);
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        this.travelled += dist / n;
        this.painted += dist / n;
        this.stamp(from.x + dx * t, from.y + dy * t, r, dir);
      }
    }
    this.dirty = true;
  }

  /**
   * Where along the sunset this mark falls (0 high up, 1 at the hills): mostly
   * by height, as in a real sky, drifting a little with time, distance dragged
   * and position, so no two skies match.
   */
  private shade(x: number, y: number) {
    const t = (performance.now() - this.start) / 1000;
    const s = this.seed;
    const height = y / (this.h * HORIZON);
    const drift = Math.sin(t * 0.25 + s) * 0.1 + Math.sin(this.travelled * 0.0012 + s * 3) * 0.1 + Math.sin(x * 0.004 + s) * 0.06;
    return height * 0.95 + drift;
  }

  private stamp(x: number, y: number, r: number, dir: number) {
    const n = this.stamps++;
    // color wanders within a single stroke too
    const wander = this.noise.noise2(this.travelled * 0.004, this.seed);
    let c = sunset(this.shade(x, y) + (wander - 0.5) * 0.18);
    // early in the evening the paint is paler, like afternoon cloud catching the light
    c = mix(c, WARM_WHITE, (1 - this.evening) * 0.35);
    const lift = (this.noise.noise2(this.travelled * 0.01, 7) - 0.5) * 0.16;
    c = c.map((v) => v + (lift > 0 ? (255 - v) * lift : v * lift)) as RGB;
    // Most marks lay color down; every few, a lighter one glows over it,
    // which keeps overlaps luminous instead of muddy, as lit cloud is.
    const glowMark = n % 5 === 0;
    if (glowMark) c = c.map((v, i) => v + (WARM_WHITE[i] - v) * 0.45) as RGB;

    const t = this.tctx;
    t.globalCompositeOperation = 'copy';
    t.drawImage(this.brushes[n % BRUSH_COUNT], 0, 0);
    t.globalCompositeOperation = 'source-in';
    t.fillStyle = `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0})`;
    t.fillRect(0, 0, BRUSH_SIZE, BRUSH_SIZE);

    const p = this.pctx;
    // stretched along the stroke, so marks streak like brushwork or cirrus
    const along = r * 2.8 * PAINT_SCALE;
    const across = r * 1.5 * PAINT_SCALE;
    p.save();
    p.globalCompositeOperation = glowMark ? 'screen' : 'source-over';
    p.globalAlpha = glowMark ? 0.1 : 0.17;
    p.translate(x * PAINT_SCALE, y * PAINT_SCALE);
    p.rotate(dir + Math.sin(n * 2.399) * 0.06);
    p.drawImage(this.tint, -along / 2, -across / 2, along, across);
    p.restore();

    this.markCovered(x, y, r * 0.6);
  }



  /**
   * Let the paint sway very slowly, like high cloud: thin bands drift back and
   * forth a pixel or two, each a little out of step with the next. The sway is
   * applied as the paint is drawn (see render), so it never builds up.
   */
  flow(now: number) {
    this.flowT = (now - this.start) / 1000;
    this.dirty = true;
  }

  private lastFade = 0;
  private fades = 0;

  /**
   * Let the strokes fade away slowly, like cloud thinning out: a little every
   * quarter second, so a stroke is mostly gone after about four seconds. Only
   * the paint fades; how much of the sky has been touched (coverage) doesn't,
   * so the evening never goes backwards.
   */
  fade(now: number) {
    if (!this.lastFade) this.lastFade = now;
    if (now - this.lastFade < 250) return;
    this.lastFade = now;
    const p = this.pctx;
    p.save();
    p.globalCompositeOperation = 'destination-out';
    p.fillStyle = 'rgba(0, 0, 0, 0.15)';
    p.fillRect(0, 0, this.paint.width, this.paint.height);
    p.restore();
    // Very thin paint stops fading (each step rounds back to the same value),
    // leaving a ghost. Every second, clear whatever is nearly gone.
    if (++this.fades % 4 === 0) {
      const img = p.getImageData(0, 0, this.paint.width, this.paint.height);
      const px = img.data;
      let changed = false;
      for (let i = 3; i < px.length; i += 4) {
        if (px[i] > 0 && px[i] < 16) {
          px[i - 3] = px[i - 2] = px[i - 1] = px[i] = 0;
          changed = true;
        }
      }
      if (changed) p.putImageData(img, 0, 0);
    }
    this.dirty = true;
  }

  /**
   * Once they've painted enough: the sky eases on to a full sunset by itself.
   * Painting more still deepens it, as far as it goes.
   */
  finish() {
    this.floor = 0.62;
    this.dirty = true;
  }

  /** Compose everything onto the visible canvas. */
  render() {
    const d = this.dctx;
    const { w, h } = this;
    if (!w || !h) return;

    // The evening eases after the paint, so the sky changes smoothly, not in jumps.
    const now = performance.now();
    const byPaint = Math.min(1, this.painted / ((w + h) * this.sunsetAt));
    const target = Math.max(this.floor, byPaint);
    // painting moves it briskly; when the line shows, it settles slowly, over a few seconds
    const rate = byPaint >= this.floor ? 1.2 : 0.45;
    this.evening += (target - this.evening) * Math.min(1, ((now - this.lastRender) / 1000) * rate);
    this.lastRender = now;
    const settled = Math.abs(target - this.evening) < 0.002;
    if (settled) this.evening = target;
    const ev = this.evening;

    d.globalCompositeOperation = 'source-over';
    d.globalAlpha = 1;
    d.imageSmoothingQuality = 'high';

    // The sky, at this point in the evening.
    const colors = eveningColors(ev);
    const sky = d.createLinearGradient(0, 0, 0, h);
    SKY_STOPS.forEach((at, i) => sky.addColorStop(at, css(colors[i])));
    d.fillStyle = sky;
    d.fillRect(0, 0, w, h);

    // Clouds, drifting slowly (they stay still with reduced motion: flowT doesn't move).
    this.clouds.draw(d, this.flowT, ev);

    // The paint, over the sky like cloud, each band swaying a little out of step.
    const bands = 18;
    const pw = this.paint.width;
    const ph = this.paint.height;
    for (let i = 0; i < bands; i++) {
      const y0 = Math.round((i * ph) / bands);
      const y1 = Math.round(((i + 1) * ph) / bands);
      const dx = Math.sin(this.flowT * 0.22 + i * 0.5 + this.seed) * 1.5;
      d.drawImage(this.paint, 0, y0, pw, y1 - y0, dx, (y0 * h) / ph, w, ((y1 - y0) * h) / ph);
    }

    // Bloom: a tiny copy stretched over the top, screened in.
    // (cleared first: the paint fades, so last frame's copy mustn't linger)
    this.gctx.clearRect(0, 0, this.glow.width, this.glow.height);
    this.gctx.drawImage(this.paint, 0, 0, this.glow.width, this.glow.height);
    d.globalCompositeOperation = 'screen';
    d.globalAlpha = 0.3;
    d.drawImage(this.glow, 0, 0, w, h);
    d.globalAlpha = 1;
    d.globalCompositeOperation = 'source-over';

    // Warm haze just above the hills, stronger as the evening goes on.
    const base = h * HORIZON;
    const haze = d.createLinearGradient(0, base - h * 0.3, 0, base);
    haze.addColorStop(0, 'rgba(255, 200, 150, 0)');
    haze.addColorStop(0.6, `rgba(255, 180, 120, ${0.04 + 0.06 * ev})`);
    haze.addColorStop(1, `rgba(255, 176, 90, ${0.1 + 0.25 * ev})`);
    d.fillStyle = haze;
    d.fillRect(0, base - h * 0.3, w, h * 0.3);

    // Distant land, darkening from afternoon blue-grey to a warm dark against the glow.
    if (this.land) {
      d.fillStyle = css(mix(hex('#2a3644'), hex('#2a1320'), ev));
      d.fill(this.land);
    }

    // Vignette.
    const v = d.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.hypot(w, h) * 0.62);
    v.addColorStop(0, 'rgba(0, 0, 0, 0)');
    v.addColorStop(1, `rgba(0, 0, 0, ${0.12 + 0.04 * ev})`);
    d.fillStyle = v;
    d.fillRect(0, 0, w, h);

    // keep drawing until the evening has caught up with the paint
    this.dirty = !settled;
  }

  private markCovered(x: number, y: number, r: number) {
    const cw = this.w / this.cols;
    const ch = this.h / this.rows;
    const c0 = Math.max(0, Math.floor((x - r) / cw));
    const c1 = Math.min(this.cols - 1, Math.floor((x + r) / cw));
    const r0 = Math.max(0, Math.floor((y - r) / ch));
    const r1 = Math.min(this.rows - 1, Math.floor((y + r) / ch));
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const cx = (col + 0.5) * cw;
        const cy = (row + 0.5) * ch;
        if (Math.hypot(cx - x, cy - y) > r) continue;
        const i = row * this.cols + col;
        if (!this.covered[i]) {
          this.covered[i] = 1;
          this.coveredCount++;
        }
      }
    }
  }
}

function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Lay down a handful of loose strokes, for a sky nobody painted. */
export function paintSomething(painter: SkyPainter, w: number, h: number, strokes = 7) {
  for (let k = 0; k < strokes; k++) {
    let prev = { x: Math.random() * w, y: Math.random() * h * 0.85 };
    painter.stroke(null, prev);
    let dir = Math.random() * Math.PI * 2;
    for (let i = 0; i < 18; i++) {
      dir += (Math.random() - 0.5) * 0.6;
      const p = { x: prev.x + Math.cos(dir) * w * 0.06, y: prev.y + Math.sin(dir) * h * 0.03 };
      painter.stroke(prev, p, 0.8);
      prev = p;
    }
  }
}
