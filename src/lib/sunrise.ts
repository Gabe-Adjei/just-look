// The sunrise: a lake in the mountains, from deep night (0) to morning (1).
// Reused by the Sunrise scene, "I just want to sit here", and later "Faithful".
//
// Layers, back to front: sky, stars, sun glow and disc, light rays, clouds lit
// from below, three mountain ridges fading into the distance, dawn mist, the
// lake (a shimmering reflection of everything above it), a dark shore with
// reeds, birds once it's light, and a vignette.

import { makeCanvas, makeNoise } from './noise';

type RGB = [number, number, number];

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rgb = (c: RGB, a = 1) => `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a})`;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (a: number, b: number, t: number) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};

/** Interpolate through [progress, color] keyframes. */
function ramp(stops: [number, RGB][], p: number): RGB {
  for (let i = 1; i < stops.length; i++) {
    if (p <= stops[i][0]) {
      const [p0, c0] = stops[i - 1];
      const [p1, c1] = stops[i];
      return mix(c0, c1, smooth(0, 1, (p - p0) / (p1 - p0)));
    }
  }
  return stops[stops.length - 1][1];
}

const SKY_TOP: [number, RGB][] = [[0, hex('#060912')], [0.35, hex('#0a0e2a')], [0.65, hex('#24407a')], [1, hex('#5d95d0')]];
const SKY_MID: [number, RGB][] = [[0, hex('#0b1020')], [0.35, hex('#231f4a')], [0.65, hex('#7d6399')], [1, hex('#a9c3e2')]];
const SKY_LOW: [number, RGB][] = [[0, hex('#1a1f36')], [0.35, hex('#5e3a5c')], [0.65, hex('#f0905c')], [1, hex('#ffd9a8')]];
const CLOUD_TOP: [number, RGB][] = [[0, hex('#0b0d1a')], [0.4, hex('#2a2546')], [0.7, hex('#6d6a98')], [1, hex('#eef1f8')]];
const CLOUD_UNDER: [number, RGB][] = [[0, hex('#11131f')], [0.4, hex('#8c4a64')], [0.7, hex('#ffac74')], [1, hex('#ffe6c6')]];
const SUN_LOW = hex('#ff5226');
const SUN_HIGH = hex('#fff4da');
const NIGHT_LAND = hex('#07080f');
const WATER = hex('#060a16');
const RIDGE_FAR = hex('#8c9fc2');
const RIDGE_NEAR = hex('#26304a');

/** Water line and shore line, as shares of height. Text sits on the shore, always dark. */
export const WATERLINE = 0.6;
export const SHORE = 0.78;

const CLOUD_W = 384;
const CLOUD_H = 72;

type CloudSprite = { sprite: HTMLCanvasElement; y: number; height: number; speed: number; alpha: number };

// Cloud textures take a moment to make, so they're made once and shared by
// every sunrise (the scene, "sit here", and "Faithful").
let cloudCache: CloudSprite[] | null = null;

/** Soft, horizontally tileable cloud bands. */
function getCloudSprites(): CloudSprite[] {
  if (cloudCache) return cloudCache;
  const { fbm } = makeNoise(7);
  const specs = [
    { y: 0.1, height: 0.1, speed: 3, alpha: 0.55, k: 1 },
    { y: 0.24, height: 0.13, speed: 5, alpha: 0.75, k: 2 },
    { y: 0.38, height: 0.1, speed: 8, alpha: 0.85, k: 3 },
  ];
  cloudCache = specs.map((s) => {
    const sprite = makeCanvas(CLOUD_W, CLOUD_H);
    const ctx = sprite.getContext('2d')!;
    const img = ctx.createImageData(CLOUD_W, CLOUD_H);
    for (let y = 0; y < CLOUD_H; y++) {
      const v = 1 - Math.pow(Math.abs((y / CLOUD_H) * 2 - 1), 1.6);
      for (let x = 0; x < CLOUD_W; x++) {
        // blend two samples so the band wraps seamlessly
        const t = x / CLOUD_W;
        const n = lerp(fbm(x * 0.014 + s.k * 40, y * 0.05, 4), fbm((x + CLOUD_W) * 0.014 + s.k * 40, y * 0.05, 4), 1 - t);
        const a = smooth(0.42, 0.72, n * (0.55 + 0.6 * v)) * v;
        const i = (y * CLOUD_W + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
        img.data[i + 3] = a * 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return { sprite, y: s.y, height: s.height, speed: s.speed, alpha: s.alpha };
  });
  return cloudCache;
}

/** Build the cloud textures ahead of time, during a quiet moment. */
export function warmUpSunrise() {
  getCloudSprites();
}

export class SunriseScene {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private scale = 1;
  private w = 0;
  private h = 0;
  private noise = makeNoise(7);
  private clouds: { sprite: HTMLCanvasElement; tinted: HTMLCanvasElement; y: number; height: number; speed: number; alpha: number }[] = [];
  private tintedAt = -1;
  private stars: { x: number; y: number; r: number; tw: number }[] = [];
  private reeds: { x: number; h: number; lean: number; phase: number; w: number }[] = [];
  private grass: { x: number; h: number; lean: number }[] = [];
  private ridges: { pts: Float32Array; depth: number }[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.makeClouds();
    const r = (i: number, n: number) => {
      const s = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
    this.stars = Array.from({ length: 140 }, (_, i) => ({ x: r(i, 1), y: Math.pow(r(i, 2), 1.4), r: 0.4 + r(i, 3) * 1.1, tw: r(i, 4) * 6.28 }));
    this.grass = Array.from({ length: 420 }, (_, i) => ({ x: r(i, 21), h: 0.006 + Math.pow(r(i, 22), 2) * 0.026, lean: (r(i, 23) - 0.5) * 0.9 }));
    this.reeds = Array.from({ length: 90 }, (_, i) => ({
      x: r(i, 5),
      h: 0.03 + Math.pow(r(i, 6), 2) * 0.09,
      lean: (r(i, 7) - 0.5) * 0.5,
      phase: r(i, 8) * 6.28,
      w: 0.8 + r(i, 9) * 1.4,
    }));
  }

  private makeClouds() {
    this.clouds = getCloudSprites().map((c) => ({ ...c, tinted: makeCanvas(CLOUD_W, CLOUD_H) }));
  }

  /** Clouds take the light from below as the sun comes up. */
  private tintClouds(p: number) {
    if (Math.abs(p - this.tintedAt) < 0.003) return;
    this.tintedAt = p;
    const top = ramp(CLOUD_TOP, p);
    const under = ramp(CLOUD_UNDER, p);
    for (const c of this.clouds) {
      const t = c.tinted.getContext('2d')!;
      t.globalCompositeOperation = 'copy';
      t.drawImage(c.sprite, 0, 0);
      t.globalCompositeOperation = 'source-in';
      const g = t.createLinearGradient(0, 0, 0, CLOUD_H);
      g.addColorStop(0, rgb(top));
      g.addColorStop(0.55, rgb(mix(top, under, 0.5)));
      g.addColorStop(1, rgb(under));
      t.fillStyle = g;
      t.fillRect(0, 0, CLOUD_W, CLOUD_H);
    }
  }

  resize(w: number, h: number) {
    if (!w || !h) return;
    this.scale = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * this.scale);
    this.canvas.height = Math.round(h * this.scale);
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);

    // three ridgelines, far to near
    const { fbm } = this.noise;
    const specs = [
      { base: 0.52, amp: 0.085, freq: 0.0026, depth: 0.3, k: 11 },
      { base: 0.56, amp: 0.06, freq: 0.004, depth: 0.6, k: 23 },
      { base: 0.59, amp: 0.035, freq: 0.007, depth: 0.88, k: 37 },
    ];
    this.ridges = specs.map((s) => {
      const n = Math.ceil(w / 4) + 2;
      const pts = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = i * 4;
        // ridged noise gives sharper peaks and real-looking spurs
        const n = fbm(x * s.freq + s.k, s.k, 5);
        const ridged = 1 - Math.abs(n * 2 - 1);
        pts[i] = h * (s.base + 0.03 - Math.pow(ridged, 1.4) * s.amp * 1.6);
      }
      return { pts, depth: s.depth };
    });
  }

  /** Draw one frame. `time` (seconds) drives the water, clouds and reeds; hold it still for no motion. */
  draw(progress: number, time: number) {
    const { ctx, w, h } = this;
    if (!w || !h) return;
    const p = clamp01(progress);
    const water = h * WATERLINE;
    const shore = h * SHORE;
    const top = ramp(SKY_TOP, p);
    const mid = ramp(SKY_MID, p);
    const low = ramp(SKY_LOW, p);

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, water);
    sky.addColorStop(0, rgb(top));
    sky.addColorStop(0.62, rgb(mid));
    sky.addColorStop(1, rgb(low));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, water);

    // Stars, gently twinkling, gone by dawn
    const starA = 1 - smooth(0.04, 0.45, p);
    if (starA > 0.01) {
      ctx.fillStyle = '#fffaf0';
      for (const s of this.stars) {
        ctx.globalAlpha = starA * (0.55 + 0.45 * Math.sin(time * 1.3 + s.tw));
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * water * 0.85, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Sun: glow first (it shows behind the mountains before the sun does)
    const sunP = smooth(0.14, 1, p);
    const r = Math.min(w, h) * 0.06 + 10;
    const sx = w * 0.56;
    const sy = lerp(water + r * 0.5, h * 0.3, sunP);
    const sunC = mix(SUN_LOW, SUN_HIGH, smooth(0.35, 1, p));
    const glowR = Math.max(w, h) * (0.35 + 0.35 * sunP);
    const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, glowR);
    glow.addColorStop(0, rgb(sunC, 0.6 * smooth(0.1, 0.5, p)));
    glow.addColorStop(0.18, rgb(mix(sunC, low, 0.35), 0.3 * smooth(0.1, 0.55, p)));
    glow.addColorStop(1, rgb(low, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, water);

    // Sun disc: a real sun is too bright to show colour in the middle; it
    // reads as a near-white core that warms toward its edge and blooms past it
    const hot = mix(sunC, hex('#fffdf5'), 0.35 + 0.55 * smooth(0.3, 1, p));
    const disc = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    disc.addColorStop(0, rgb(hot));
    disc.addColorStop(0.7, rgb(mix(hot, sunC, 0.4)));
    disc.addColorStop(1, rgb(sunC));
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    const bloom = ctx.createRadialGradient(sx, sy, r * 0.9, sx, sy, r * 2.6);
    bloom.addColorStop(0, rgb(mix(sunC, SUN_HIGH, 0.5), 0.55 * smooth(0.1, 0.6, p)));
    bloom.addColorStop(1, rgb(sunC, 0));
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Clouds, drifting
    this.tintClouds(p);
    for (const c of this.clouds) {
      const cw = w * 1.4;
      const ch = h * c.height;
      const off = ((time * c.speed) % cw + cw) % cw;
      ctx.globalAlpha = c.alpha;
      ctx.drawImage(c.tinted, off - cw, h * c.y, cw, ch);
      ctx.drawImage(c.tinted, off, h * c.y, cw, ch);
    }
    ctx.globalAlpha = 1;

    // Mountains: farther ridges take on the sky's color
    const lift = smooth(0.15, 1, p);
    const dawn = smooth(0.3, 0.6, p) * (1 - smooth(0.75, 1, p));
    for (const ridge of this.ridges) {
      // far ridges are hazy blue by day, near ones deep; at dawn they catch the warm light
      const day = mix(RIDGE_FAR, RIDGE_NEAR, ridge.depth);
      const night = mix(hex('#1b2036'), NIGHT_LAND, ridge.depth);
      let land = mix(night, day, lift);
      land = mix(land, low, (1 - ridge.depth) * 0.4 * dawn);
      // aerial haze: every ridge fades toward the sky's colour at its foot
      let peak = water;
      for (let i = 0; i < ridge.pts.length; i++) peak = Math.min(peak, ridge.pts[i]);
      const haze = ctx.createLinearGradient(0, peak, 0, water);
      haze.addColorStop(0, rgb(land));
      haze.addColorStop(1, rgb(mix(land, low, (0.18 + (1 - ridge.depth) * 0.22) * (0.3 + 0.7 * lift))));
      ctx.fillStyle = haze;
      ctx.beginPath();
      ctx.moveTo(0, water + 1);
      for (let i = 0; i < ridge.pts.length; i++) ctx.lineTo(i * 4, ridge.pts[i]);
      ctx.lineTo(w, water + 1);
      ctx.closePath();
      ctx.fill();
    }

    // Dawn mist along the water line, thickest just before the sun clears the ridge
    const mistA = smooth(0.25, 0.6, p) * (1 - smooth(0.8, 1, p) * 0.6) * 0.35;
    if (mistA > 0.01) {
      const mg = ctx.createLinearGradient(0, water - h * 0.08, 0, water + 2);
      mg.addColorStop(0, rgb(mix(low, SUN_HIGH, 0.4), 0));
      mg.addColorStop(1, rgb(mix(low, SUN_HIGH, 0.4), mistA));
      ctx.fillStyle = mg;
      ctx.fillRect(0, water - h * 0.08, w, h * 0.08 + 2);
    }

    // Lake: mirror everything just above the water line, in thin rippling strips
    const lakeH = shore - water + 2;
    const strip = 2;
    const s = this.scale;
    for (let dy = 0; dy < lakeH; dy += strip) {
      const srcY = water - dy - strip;
      if (srcY < 0) break;
      const ripple = Math.sin(time * 1.1 + dy * 0.18) * (0.6 + dy * 0.045) + Math.sin(time * 0.7 + dy * 0.05) * 0.8;
      ctx.drawImage(this.canvas, 0, srcY * s, this.canvas.width, strip * s, ripple - 8, water + dy, w + 16, strip);
    }
    // deepen the water, darker toward the shore
    const wg = ctx.createLinearGradient(0, water, 0, shore);
    wg.addColorStop(0, rgb(WATER, 0.25));
    wg.addColorStop(1, rgb(WATER, 0.7));
    ctx.fillStyle = wg;
    ctx.fillRect(0, water, w, lakeH);

    // glitter on the water under the sun: short, flickering, sparse
    const glitterA = smooth(0.3, 0.9, p);
    if (glitterA > 0.01) {
      const gc = mix(sunC, SUN_HIGH, 0.6);
      const tick = Math.floor(time * 4);
      for (let i = 0; i < 26; i++) {
        const k = Math.sin(i * 91.7 + tick * 13.1) * 0.5 + 0.5;
        const k2 = Math.sin(i * 47.3 + tick * 7.7) * 0.5 + 0.5;
        if (k2 < 0.35) continue; // some flicker off each moment
        const depth = Math.pow((i + k2) / 26, 1.4);
        const gy = water + 3 + depth * lakeH * 0.85;
        const spread = r * (0.5 + depth * 2.2);
        const gx = sx + (k - 0.5) * spread * 2;
        const len = 3 + k2 * (4 + depth * 14);
        ctx.fillStyle = rgb(gc, (0.25 + 0.5 * k2) * glitterA);
        ctx.fillRect(gx - len / 2, gy, len, 1 + depth * 0.8);
      }
    }

    // Shore: dark ground with reeds, always deep enough for words to sit on
    const shoreC = mix(NIGHT_LAND, hex('#141822'), lift);
    const sg = ctx.createLinearGradient(0, shore, 0, h);
    sg.addColorStop(0, rgb(mix(shoreC, low, 0.06 * lift)));
    sg.addColorStop(1, rgb(mix(shoreC, NIGHT_LAND, 0.6)));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(0, shore + h * 0.012);
    for (let x = 0; x <= w; x += 12) {
      ctx.lineTo(x, shore + Math.sin(x * 0.01) * h * 0.006 + Math.sin(x * 0.037) * h * 0.003);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // where the water meets the shore, a thin line of reflected sky
    ctx.strokeStyle = rgb(mix(low, SUN_HIGH, 0.2), 0.18 + 0.22 * lift);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 12) {
      const y = shore + Math.sin(x * 0.01) * h * 0.006 + Math.sin(x * 0.037) * h * 0.003 - 0.5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // a fringe of short grass all along the shore, so its edge isn't a clean cut
    ctx.strokeStyle = rgb(shoreC);
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const g of this.grass) {
      const x = g.x * w;
      const base = shore + Math.sin(x * 0.01) * h * 0.006 + Math.sin(x * 0.037) * h * 0.003 + 3;
      ctx.moveTo(x, base);
      ctx.lineTo(x + g.lean * g.h * h, base - g.h * h);
    }
    ctx.stroke();

    for (const reed of this.reeds) {
      const x = reed.x * w;
      const rh = reed.h * h;
      const sway = Math.sin(time * 0.9 + reed.phase) * rh * 0.08;
      ctx.lineWidth = reed.w;
      ctx.beginPath();
      ctx.moveTo(x, shore + 4);
      ctx.quadraticCurveTo(x + reed.lean * rh * 0.3, shore - rh * 0.5, x + reed.lean * rh + sway, shore - rh);
      ctx.stroke();
    }

    // Birds, far off, once it's light
    const birdA = smooth(0.8, 0.95, p);
    if (birdA > 0.01) {
      ctx.strokeStyle = rgb(hex('#1a1f2c'), 0.75 * birdA);
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 3; i++) {
        const span = w + 200;
        const bx = ((time * (14 + i * 3) + i * 180) % span) - 100;
        const by = h * (0.2 + i * 0.045) + Math.sin(time * 0.6 + i) * 6;
        const flap = Math.sin(time * 6 + i * 2) * 3;
        const sz = 6 - i;
        ctx.beginPath();
        ctx.moveTo(bx - sz, by - flap);
        ctx.quadraticCurveTo(bx - sz * 0.4, by - 1, bx, by);
        ctx.quadraticCurveTo(bx + sz * 0.4, by - 1, bx + sz, by - flap);
        ctx.stroke();
      }
    }

    // Vignette
    const v = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.hypot(w, h) * 0.62);
    v.addColorStop(0, 'rgba(0, 0, 0, 0)');
    v.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  }
}
