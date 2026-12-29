// The painted sky. Plain TypeScript, no React.
//
// Layers, back to front:
//   paint   - a half-resolution canvas the strokes land on; it slowly streams sideways
//   glow    - a tiny copy of the paint, stretched back over it, for soft bloom
//   haze    - a faint warm band above the horizon
//   land    - a dark, distant treeline so it reads as sky, not as a canvas
//   vignette
//
// A sunset: the sky is already dusky orange low down and indigo up high, and the
// paint follows it, violet near the top through rose and coral to gold near the
// hills. "Never the same twice": each visit gets its own seed, and the colours
// still drift a little with time, distance dragged and position on screen.

import { makeCanvas, makeNoise } from './noise';
import { twinkle } from './twinkle';

type RGB = [number, number, number];
/**
 * A sunset's colours from the top of the sky down to the hills: soft, never
 * neon. 0 is high up, 1 is just above the horizon.
 */
const SUNSET: RGB[] = [
  [122, 96, 178], // violet
  [168, 104, 178], // orchid
  [210, 108, 150], // rose
  [234, 122, 118], // coral
  [244, 148, 94], // orange
  [248, 182, 98], // amber
  [252, 214, 142], // gold
];
const WARM_WHITE: RGB = [255, 244, 228];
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
  private pctx = this.paint.getContext('2d')!;
  private scratch = makeCanvas(1, 1);
  private sctx = this.scratch.getContext('2d')!;
  private glow = makeCanvas(1, 1);
  private gctx = this.glow.getContext('2d')!;
  private tint = makeCanvas(BRUSH_SIZE, BRUSH_SIZE);
  private tctx = this.tint.getContext('2d')!;
  private brushes: HTMLCanvasElement[];
  private land: Path2D | null = null;
  // the first few stars of evening, high up where the sky is darkest
  private stars: { x: number; y: number; r: number; tw: number }[] = Array.from({ length: 34 }, () => ({
    x: Math.random(),
    y: Math.pow(Math.random(), 1.6) * 0.42,
    r: 0.4 + Math.random() * 1.1,
    tw: Math.random() * Math.PI * 2,
  }));

  /**
   * How thickly paint lies across the sky, on a coarse grid, added to as each
   * mark lands. Stars behind thick paint are hidden. (Reading the canvas back
   * to find out would stall the GPU and stutter.)
   */
  private readonly densCols = 40;
  private densRows = 64;
  private dens = new Float32Array(this.densCols * this.densRows);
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
      this.paintBase(pw, ph);
      this.rows = Math.max(8, Math.min(32, Math.round((this.cols * h) / w)));
      this.covered = new Uint8Array(this.cols * this.rows);
      this.densRows = Math.max(16, Math.min(96, Math.round((this.densCols * h) / w)));
      this.dens = new Float32Array(this.densCols * this.densRows);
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
    this.dirty = true;
  }

  /** A dusky sunset, kept low in light so the paint glows over it: indigo above, orange and gold at the hills. */
  private paintBase(pw: number, ph: number) {
    const g = this.pctx.createLinearGradient(0, 0, 0, ph);
    g.addColorStop(0, '#16163a');
    g.addColorStop(0.35, '#33244f');
    g.addColorStop(0.6, '#6a3358');
    g.addColorStop(0.78, '#a8495a');
    g.addColorStop(0.88, '#d26f4c');
    g.addColorStop(0.95, '#e99a55');
    this.pctx.fillStyle = g;
    this.pctx.fillRect(0, 0, pw, ph);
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
    this.addPaint(x, y, r * 0.75, glowMark ? 0.1 : 0.17);
  }

  /** Record a mark's paint on the thickness grid: most at its centre, none past its edge. */
  private addPaint(x: number, y: number, r: number, amount: number) {
    const cw = this.w / this.densCols;
    const ch = this.h / this.densRows;
    const c0 = Math.max(0, Math.floor((x - r) / cw));
    const c1 = Math.min(this.densCols - 1, Math.floor((x + r) / cw));
    const r0 = Math.max(0, Math.floor((y - r) / ch));
    const r1 = Math.min(this.densRows - 1, Math.floor((y + r) / ch));
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const d = Math.hypot((col + 0.5) * cw - x, (row + 0.5) * ch - y) / r;
        if (d < 1) this.dens[row * this.densCols + col] += amount * (1 - d * d);
      }
    }
  }

  /**
   * Let the paint stream very slowly, like high cloud. Thin bands slide back
   * and forth by a fraction of a pixel, each a little out of step with the next.
   */
  flow(now: number) {
    const t = (now - this.start) / 1000;
    const W = this.paint.width;
    const H = this.paint.height;
    const bands = 18;
    const bh = H / bands;
    this.sctx.globalCompositeOperation = 'copy';
    this.sctx.drawImage(this.paint, 0, 0);
    const p = this.pctx;
    p.save();
    p.globalAlpha = 0.5;
    for (let i = 0; i < bands; i++) {
      const dx = Math.sin(t * 0.22 + i * 0.5 + this.seed) * 0.45;
      const dy = Math.sin(t * 0.17 + i * 0.9) * 0.08;
      p.drawImage(this.scratch, 0, i * bh, W, bh, dx, i * bh + dy, W, bh);
    }
    p.restore();
    this.dirty = true;
  }

  /** Compose everything onto the visible canvas. */
  render() {
    const d = this.dctx;
    const { w, h } = this;
    if (!w || !h) return;

    d.globalCompositeOperation = 'source-over';
    d.globalAlpha = 1;
    d.imageSmoothingQuality = 'high';
    d.drawImage(this.paint, 0, 0, w, h);

    // Bloom: a tiny copy stretched over the top, screened in.
    this.gctx.drawImage(this.paint, 0, 0, this.glow.width, this.glow.height);
    d.globalCompositeOperation = 'screen';
    d.globalAlpha = 0.3;
    d.drawImage(this.glow, 0, 0, w, h);
    d.globalAlpha = 1;
    d.globalCompositeOperation = 'source-over';

    // Stars sit behind the paint: thick, bright colour hides them, as cloud
    // does, and they show in the dark gaps (see the thickness grid above).
    const t = (performance.now() - this.start) / 1000;
    d.fillStyle = '#fff8ec';
    for (let i = 0; i < this.stars.length; i++) {
      const st = this.stars[i];
      const thick = this.dens[Math.min(this.densRows - 1, Math.floor(st.y * this.densRows)) * this.densCols + Math.min(this.densCols - 1, Math.floor(st.x * this.densCols))];
      const a = 0.6 * twinkle(t, st.tw) * (1 - smoothstep(0.35, 1.1, thick));
      if (a < 0.02) continue;
      d.globalAlpha = a;
      d.beginPath();
      d.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
      d.fill();
    }
    d.globalAlpha = 1;

    // Warm haze just above the hills, and the glow of the sun just gone down behind them.
    const base = h * HORIZON;
    const haze = d.createLinearGradient(0, base - h * 0.3, 0, base);
    haze.addColorStop(0, 'rgba(255, 200, 150, 0)');
    haze.addColorStop(0.6, 'rgba(255, 180, 120, 0.1)');
    haze.addColorStop(1, 'rgba(255, 170, 100, 0.3)');
    d.fillStyle = haze;
    d.fillRect(0, base - h * 0.3, w, h * 0.3);
    const sunX = w * (0.35 + (this.seed % 1) * 0.3);
    const sun = d.createRadialGradient(sunX, base, 0, sunX, base, Math.max(w, h) * 0.45);
    sun.addColorStop(0, 'rgba(255, 214, 150, 0.45)');
    sun.addColorStop(0.25, 'rgba(255, 170, 110, 0.18)');
    sun.addColorStop(1, 'rgba(255, 140, 90, 0)');
    d.globalCompositeOperation = 'screen';
    d.fillStyle = sun;
    d.fillRect(0, 0, w, h);
    d.globalCompositeOperation = 'source-over';

    // Distant land, a warm dark against the glow.
    if (this.land) {
      d.fillStyle = '#1c0f1c';
      d.fill(this.land);
    }

    // Vignette.
    const v = d.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.hypot(w, h) * 0.62);
    v.addColorStop(0, 'rgba(0, 0, 0, 0)');
    v.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
    d.fillStyle = v;
    d.fillRect(0, 0, w, h);

    this.dirty = false;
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
