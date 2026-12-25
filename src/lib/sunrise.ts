// The sunrise: a lake in the mountains, from deep night (0) to morning (1).
// Reused by the Sunrise scene, "I just want to sit here", and later "Faithful".
//
// Layers, back to front: sky, stars, sun glow and disc, light rays, clouds lit
// from below, three mountain ridges fading into the distance, dawn mist, the
// lake (a shimmering reflection of everything above it), a dark shore with
// reeds, birds once it's light, and a vignette.

import { makeCanvas, makeNoise } from './noise';
import { twinkle } from './twinkle';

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
/** Clouds live in this band of the sky, from CLOUD_TOP_Y down. */
const CLOUD_TOP_Y = 0.06;
const CLOUD_SPAN = 0.5;
/** Extra width drawn past each edge, so nothing runs out when the camera moves. */
const MARGIN = 48;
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
  private ridges: { pts: Float32Array; depth: number; peak: number; relief: HTMLCanvasElement }[] = [];
  /** A copy of the strip of picture above the water, which the lake mirrors. */
  private mirror = makeCanvas(2, 2);
  /** The size the mountains were made for. */
  private ridgeW = 0;
  private ridgeH = 0;
  /** Clouds are lit on their own small canvas, so the sun can catch their edges. */
  private cloudLayer = makeCanvas(2, 2);
  /** How far (px) the nearest layer moves with the camera. */
  private reach = 0;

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
    this.reach = Math.min(w, h) * 0.028;
    this.cloudLayer.width = Math.max(2, Math.round(w / 2));
    this.cloudLayer.height = Math.max(2, Math.round((h * CLOUD_SPAN) / 2));

    this.mirror.width = this.canvas.width;
    this.mirror.height = Math.max(2, Math.ceil((h * (SHORE - WATERLINE) + 4 + this.reach) * this.scale));

    // On a phone the height changes whenever the address bar slides in or out.
    // Remaking the mountains then would hitch, so at the same width they're
    // simply stretched to the new height; only a new width remakes them.
    if (this.ridges.length && w === this.ridgeW) {
      const k = h / this.ridgeH;
      if (k !== 1) {
        for (const r of this.ridges) {
          for (let i = 0; i < r.pts.length; i++) r.pts[i] *= k;
          r.peak *= k;
        }
        this.ridgeH = h;
      }
      return;
    }
    this.ridgeW = w;
    this.ridgeH = h;

    // three ridgelines, far to near
    const { fbm } = this.noise;
    const specs = [
      { base: 0.52, amp: 0.085, freq: 0.0026, depth: 0.3, k: 11 },
      { base: 0.56, amp: 0.06, freq: 0.004, depth: 0.6, k: 23 },
      { base: 0.59, amp: 0.035, freq: 0.007, depth: 0.88, k: 37 },
    ];
    this.ridges = specs.map((s) => {
      const n = Math.ceil((w + MARGIN * 2) / 4) + 2;
      const pts = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = i * 4 - MARGIN;
        // broad, uneven masses (several summits of different heights, never one
        // neat cone), roughened by ridged noise into crags, saddles and spurs
        const broad = fbm(x * s.freq * 1.9 + s.k, s.k, 3);
        const n = fbm(x * s.freq * 3.2 + s.k * 2, s.k + 5, 4);
        const crags = 1 - Math.abs(n * 2 - 1);
        const fine = fbm(x * s.freq * 11 + s.k * 3, s.k + 9, 2);
        const height = Math.pow(broad, 1.6) * 1.45 + crags * 0.42 + fine * 0.08;
        pts[i] = h * (s.base + 0.035 - height * s.amp * 1.25);
      }
      let peak = h * WATERLINE;
      for (let i = 0; i < n; i++) peak = Math.min(peak, pts[i]);
      return { pts, depth: s.depth, peak, relief: this.makeRelief(pts, peak, h * WATERLINE, s.k, s.depth) };
    });
  }

  /**
   * The folds of a mountainside: spurs and gullies running down from the crest,
   * lit softly from the open sky above and to one side. Made once per size, at
   * half resolution, as light and shade laid over the ridge's flat colour.
   * Nearer ridges show more of it; the farthest are almost flat with haze.
   */
  private makeRelief(pts: Float32Array, peak: number, foot: number, k: number, depth: number) {
    const { fbm } = this.noise;
    const cw = Math.ceil(pts.length * 2); // 4 px per point, at half size
    const ch = Math.max(2, Math.ceil((foot - peak) / 2) + 2);
    const c = makeCanvas(cw, ch);
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(cw, ch);
    const height = (x: number, y: number) => {
      // warped a little, so spurs branch and angle down rather than hang straight
      const wx = x + fbm(x * 0.01 + k, y * 0.01, 2) * 40;
      const n = fbm(wx * 0.014 + k * 3, y * 0.011 + k, 4);
      return 1 - Math.abs(n * 2 - 1);
    };
    // haze flattens distance: the far ridge barely shows its folds
    const strength = 0.15 + depth * depth * 0.75;
    for (let px = 0; px < cw; px++) {
      const x = px * 2;
      const crest = pts[Math.min(pts.length - 1, Math.floor(x / 4))];
      for (let py = 0; py < ch; py++) {
        const y = peak + py * 2;
        if (y < crest) continue;
        // light from the open sky, above and a little to the left
        const hc = height(x, y);
        const dx = height(x + 3, y) - hc;
        const dy = height(x, y + 3) - hc;
        const lit = -dx * 0.5 + dy * 0.85;
        // strongest just under the crest, gone by halfway down, where the haze takes over
        const down = (y - crest) / (foot - crest + 1);
        const fade = Math.max(0, 1 - down * 1.9);
        const shade = Math.max(-1, Math.min(1, lit * 7)) * fade * strength;
        const i = (py * cw + px) * 4;
        if (shade > 0) {
          img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
          img.data[i + 3] = shade * 48;
        } else {
          img.data[i] = img.data[i + 1] = img.data[i + 2] = 0;
          img.data[i + 3] = -shade * 95;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  /**
   * Draw one frame. `time` (seconds) drives the water, clouds and reeds; hold it
   * still for no motion. `cam` (about -1..1) moves the layers by their depth.
   */
  draw(progress: number, time: number, cam: { x: number; y: number } = { x: 0, y: 0 }) {
    const { ctx, w, h } = this;
    if (!w || !h) return;
    // depth 0 is the horizon (it never moves), 1 the shore at our feet
    const ox = (depth: number) => cam.x * depth * this.reach;
    const oy = (depth: number) => cam.y * depth * this.reach * 0.45;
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
        ctx.globalAlpha = starA * twinkle(time, s.tw);
        ctx.beginPath();
        ctx.arc(s.x * w + ox(0.03), s.y * water * 0.85, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Sun: glow first (it shows behind the mountains before the sun does)
    const sunP = smooth(0.14, 1, p);
    const r = Math.min(w, h) * 0.06 + 10;
    const sx = w * 0.56 + ox(0.06);
    const sy = lerp(water + r * 0.5, h * 0.3, sunP) + oy(0.06);
    const sunC = mix(SUN_LOW, SUN_HIGH, smooth(0.35, 1, p));
    const glowR = Math.max(w, h) * (0.35 + 0.35 * sunP);
    const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, glowR);
    glow.addColorStop(0, rgb(sunC, 0.6 * smooth(0.1, 0.5, p)));
    glow.addColorStop(0.18, rgb(mix(sunC, low, 0.35), 0.3 * smooth(0.1, 0.55, p)));
    glow.addColorStop(1, rgb(low, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, water);

    // the sun and its bloom stay above the water line; the lake shows only their reflection
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, water);
    ctx.clip();
    // Sun disc: a real sun is too bright to show colour in the middle; it
    // reads as a near-white core that warms toward its edge and blooms past it
    // Low, it's a large soft orange disc you can look at; climbing, it shrinks to a
    // small white-hot point lost in its own glare, with a soft edge, never a clean circle.
    const high = smooth(0.45, 1, p);
    const dr = r * (1 - 0.45 * high);
    const hot = mix(sunC, hex('#fffdf5'), 0.35 + 0.6 * smooth(0.3, 1, p));
    const disc = ctx.createRadialGradient(sx, sy, 0, sx, sy, dr * 1.12);
    disc.addColorStop(0, rgb(hot));
    disc.addColorStop(0.62, rgb(mix(hot, sunC, 0.25 * (1 - high))));
    disc.addColorStop(0.88, rgb(mix(hot, sunC, 0.5 * (1 - high))));
    disc.addColorStop(1, rgb(sunC, 0));
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(sx, sy, dr * 1.12, 0, Math.PI * 2);
    ctx.fill();
    const bloomR = dr * (2.6 + 3.4 * high);
    const bloom = ctx.createRadialGradient(sx, sy, dr * 0.8, sx, sy, bloomR);
    bloom.addColorStop(0, rgb(mix(sunC, SUN_HIGH, 0.6 + 0.4 * high), (0.55 + 0.35 * high) * smooth(0.1, 0.6, p)));
    bloom.addColorStop(0.25, rgb(mix(sunC, SUN_HIGH, 0.5), (0.2 + 0.25 * high) * smooth(0.1, 0.6, p)));
    bloom.addColorStop(1, rgb(sunC, 0));
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(sx, sy, bloomR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Clouds, drifting; lower bands are nearer, so they move further with the camera
    this.tintClouds(p);
    const cl = this.cloudLayer;
    const cc = cl.getContext('2d')!;
    const ck = cl.width / w; // the cloud layer is drawn at half size
    const cloudTop = h * CLOUD_TOP_Y;
    cc.globalCompositeOperation = 'source-over';
    cc.clearRect(0, 0, cl.width, cl.height);
    this.clouds.forEach((c, i) => {
      const cw = w * 1.4;
      const ch = h * c.height;
      const depth = 0.12 + i * 0.1;
      const off = ((time * c.speed + ox(depth)) % cw + cw) % cw;
      const y = h * c.y + oy(depth) - cloudTop;
      cc.globalAlpha = c.alpha;
      // the tiles meet exactly on a whole pixel (a gap or an overlap would show as a line)
      const tx = Math.floor(off * ck);
      const tw = Math.ceil(cw * ck);
      // (sampled from just inside the texture, whose outermost pixels blur to nothing when scaled)
      cc.drawImage(c.tinted, 1, 0, CLOUD_W - 2, CLOUD_H, tx - tw, y * ck, tw, ch * ck);
      cc.drawImage(c.tinted, 1, 0, CLOUD_W - 2, CLOUD_H, tx, y * ck, tw, ch * ck);
    });
    cc.globalAlpha = 1;
    // the side of each cloud nearest the sun catches its light, so they read
    // as rounded masses rather than flat bands
    const lining = smooth(0.2, 0.65, p) * (1 - 0.55 * smooth(0.85, 1, p));
    if (lining > 0.01) {
      cc.globalCompositeOperation = 'source-atop';
      const lc = mix(sunC, SUN_HIGH, 0.45);
      const lr = Math.max(w, h) * 0.42 * ck;
      const lg = cc.createRadialGradient(sx * ck, (sy - cloudTop) * ck, r * ck, sx * ck, (sy - cloudTop) * ck, lr);
      lg.addColorStop(0, rgb(lc, 0.85 * lining));
      lg.addColorStop(0.35, rgb(lc, 0.35 * lining));
      lg.addColorStop(1, rgb(lc, 0));
      cc.fillStyle = lg;
      cc.fillRect(0, 0, cl.width, cl.height);
    }
    ctx.drawImage(cl, 0, cloudTop, w, h * CLOUD_SPAN);

    // Mountains: farther ridges take on the sky's color
    const lift = smooth(0.15, 1, p);
    const dawn = smooth(0.3, 0.6, p) * (1 - smooth(0.75, 1, p));
    // brightest while the sun is just at the ridge, fading as it climbs clear
    const rimA = smooth(0.2, 0.5, p) * (1 - 0.7 * smooth(0.7, 1, p)) * 0.85;
    for (const ridge of this.ridges) {
      // far ridges are hazy blue by day, near ones deep; at dawn they catch the warm light
      const day = mix(RIDGE_FAR, RIDGE_NEAR, ridge.depth);
      const night = mix(hex('#1b2036'), NIGHT_LAND, ridge.depth);
      let land = mix(night, day, lift);
      land = mix(land, low, (1 - ridge.depth) * 0.4 * dawn);
      // aerial haze: every ridge fades toward the sky's colour at its foot
      const peak = ridge.peak;
      const haze = ctx.createLinearGradient(0, peak, 0, water);
      haze.addColorStop(0, rgb(land));
      haze.addColorStop(1, rgb(mix(land, low, (0.18 + (1 - ridge.depth) * 0.22) * (0.3 + 0.7 * lift))));
      ctx.fillStyle = haze;
      const rx = ox(0.1 + ridge.depth * 0.3);
      const ry = oy(0.1 + ridge.depth * 0.3);
      ctx.beginPath();
      ctx.moveTo(-MARGIN + rx, water + 1);
      for (let i = 0; i < ridge.pts.length; i++) ctx.lineTo(i * 4 - MARGIN + rx, Math.min(water + 1, ridge.pts[i] + ry));
      ctx.lineTo((ridge.pts.length - 1) * 4 - MARGIN + rx, water + 1);
      ctx.closePath();
      ctx.fill();

      // its folds, once there's light to show them
      if (lift > 0.02) {
        ctx.globalAlpha = lift;
        ctx.drawImage(ridge.relief, -MARGIN + rx, peak + ry, ridge.relief.width * 2, water - peak + 4);
        ctx.globalAlpha = 1;
      }

      // the sun is behind the mountains, so their crests glow where it's nearest
      if (rimA > 0.01) {
        const rimC = mix(sunC, SUN_HIGH, 0.4);
        const reach = w * (0.16 + 0.1 * sunP);
        const rg = ctx.createLinearGradient(sx - reach, 0, sx + reach, 0);
        const a = rimA * (1 - ridge.depth * 0.8);
        rg.addColorStop(0, rgb(rimC, 0));
        rg.addColorStop(0.5, rgb(rimC, a));
        rg.addColorStop(1, rgb(rimC, 0));
        ctx.strokeStyle = rg;
        ctx.lineWidth = 1.4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        const i0 = Math.max(0, Math.floor((sx - reach - rx + MARGIN) / 4));
        const i1 = Math.min(ridge.pts.length - 1, Math.ceil((sx + reach - rx + MARGIN) / 4));
        for (let i = i0; i <= i1; i++) {
          const y = Math.min(water, ridge.pts[i] + ry) + 0.6;
          if (i === i0) ctx.moveTo(i * 4 - MARGIN + rx, y);
          else ctx.lineTo(i * 4 - MARGIN + rx, y);
        }
        ctx.stroke();
      }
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
    // (drawn a little past the shore, which moves with the camera)
    const lakeH = shore - water + 2 + this.reach;
    const s = this.scale;
    // copy what the lake reflects once, then read the strips from the copy:
    // reading the canvas back into itself strip by strip is far slower
    const mirror = this.mirror;
    const mTop = Math.max(0, water - mirror.height / s);
    const mc = mirror.getContext('2d')!;
    mc.globalCompositeOperation = 'copy';
    // flipped upside down as it's copied, so each strip below is a true mirror
    // image (copying strips upright, in reverse order, turns slopes into sawteeth)
    mc.setTransform(1, 0, 0, -1, 0, mirror.height);
    mc.drawImage(this.canvas, 0, mTop * s, this.canvas.width, mirror.height, 0, 0, mirror.width, mirror.height);
    mc.setTransform(1, 0, 0, 1, 0, 0);
    // Seen in perspective, waves of one size crowd together near the horizon
    // and open out toward us: the strips and the ripples both grow with nearness.
    for (let dy = 0; dy < lakeH; ) {
      // (cheap now they read from the copy: fine near the horizon, where steps would show)
      const strip = dy < 60 ? 1 : dy < 140 ? 2 : 3;
      const srcY = water - dy - strip;
      if (srcY < 0) break;
      const z = 60 / (dy + 5); // distance across the water
      const ripple = Math.sin(time * 1.1 + z * 7) * (0.4 + dy * 0.026) + Math.sin(time * 0.6 + z * 2.3) * (0.5 + dy * 0.01);
      if (srcY < mTop) break;
      // row 0 of the flipped copy is the line just above the water
      // each strip overlaps the next by a pixel, so no seam of what's beneath shows between them
      ctx.drawImage(mirror, 0, dy * s, mirror.width, strip * s, ripple - 8, water + dy, w + 16, strip + 1);
      dy += strip;
    }
    // deepen the water, darker toward the shore
    const wg = ctx.createLinearGradient(0, water, 0, shore);
    wg.addColorStop(0, rgb(WATER, 0.25));
    wg.addColorStop(1, rgb(WATER, 0.7));
    ctx.fillStyle = wg;
    ctx.fillRect(0, water, w, lakeH);

    // the sun's path across the water: a soft column, widening toward us
    const columnA = smooth(0.25, 0.7, p) * 0.32;
    if (columnA > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.translate(sx, water);
      ctx.scale(1, lakeH / (r * 2.2));
      const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2);
      cg.addColorStop(0, rgb(mix(sunC, SUN_HIGH, 0.5), columnA));
      cg.addColorStop(0.5, rgb(sunC, columnA * 0.4));
      cg.addColorStop(1, rgb(sunC, 0));
      ctx.fillStyle = cg;
      ctx.fillRect(-r * 2.2, 0, r * 4.4, r * 2.2);
      ctx.restore();
    }

    // Glitter under the sun: each glint is a wave facing the sun for a moment,
    // so it swells and fades on its own, then reappears somewhere new. Nearer
    // glints are longer and thicker; they all crowd into the sun's column.
    const glitterA = smooth(0.3, 0.9, p);
    if (glitterA > 0.01) {
      const gc = mix(sunC, SUN_HIGH, 0.6);
      ctx.fillStyle = rgb(gc);
      for (let i = 0; i < 40; i++) {
        const rate = 0.9 + ((i * 37) % 11) * 0.12;
        const life = time * rate + i * 0.618;
        const n = Math.floor(life); // which appearance this is
        const f = life - n; // 0..1 through it
        const a = Math.pow(Math.sin(f * Math.PI), 2);
        if (a < 0.02) continue;
        const k = Math.sin(i * 91.7 + n * 13.1) * 0.5 + 0.5;
        const k2 = Math.sin(i * 47.3 + n * 7.7) * 0.5 + 0.5;
        const depth = Math.pow(k2, 1.3);
        const gy = water + 3 + depth * (shore - water) * 0.9;
        const spread = r * (0.4 + depth * 2.2);
        const gx = sx + (k - 0.5) * spread * 2 + Math.sin(time * 0.8 + i) * depth * 2;
        const len = (2 + depth * 14) * (0.6 + 0.4 * a);
        ctx.globalAlpha = a * (0.35 + 0.45 * (1 - Math.abs(k - 0.5) * 2)) * glitterA;
        ctx.fillRect(gx - len / 2, gy, len, 0.8 + depth * 1.1);
      }
      ctx.globalAlpha = 1;
    }

    // Shore: dark ground with reeds, always deep enough for words to sit on.
    // It's nearest, so it moves most with the camera.
    ctx.save();
    ctx.translate(ox(1), oy(1));
    const L = -MARGIN;
    const R = w + MARGIN;
    const span = (u: number) => L + u * (R - L);
    const shoreC = mix(NIGHT_LAND, hex('#141822'), lift);
    const sg = ctx.createLinearGradient(0, shore, 0, h);
    sg.addColorStop(0, rgb(mix(shoreC, low, 0.06 * lift)));
    sg.addColorStop(1, rgb(mix(shoreC, NIGHT_LAND, 0.6)));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(L, shore + h * 0.012);
    for (let x = L; x <= R; x += 12) {
      ctx.lineTo(x, shore + Math.sin(x * 0.01) * h * 0.006 + Math.sin(x * 0.037) * h * 0.003);
    }
    ctx.lineTo(R, h + MARGIN);
    ctx.lineTo(L, h + MARGIN);
    ctx.closePath();
    ctx.fill();

    // where the water meets the shore, a thin line of reflected sky
    ctx.strokeStyle = rgb(mix(low, SUN_HIGH, 0.2), 0.18 + 0.22 * lift);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = L; x <= R; x += 12) {
      const y = shore + Math.sin(x * 0.01) * h * 0.006 + Math.sin(x * 0.037) * h * 0.003 - 0.5;
      if (x === L) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // a fringe of short grass all along the shore, so its edge isn't a clean cut
    ctx.strokeStyle = rgb(shoreC);
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const g of this.grass) {
      const x = span(g.x);
      const base = shore + Math.sin(x * 0.01) * h * 0.006 + Math.sin(x * 0.037) * h * 0.003 + 3;
      ctx.moveTo(x, base);
      ctx.lineTo(x + g.lean * g.h * h, base - g.h * h);
    }
    ctx.stroke();

    for (const reed of this.reeds) {
      const x = span(reed.x);
      const rh = reed.h * h;
      // the wind crosses the shore as a wave, so neighbours bend together, one after another
      const gust = 0.6 + 0.4 * Math.sin(time * 0.23 + 1);
      const sway = (Math.sin(time * 1.1 - x * 0.006) * 0.7 + Math.sin(time * 2.3 + reed.phase) * 0.15) * rh * 0.09 * gust;
      ctx.lineWidth = reed.w;
      ctx.beginPath();
      ctx.moveTo(x, shore + 4);
      ctx.quadraticCurveTo(x + reed.lean * rh * 0.3, shore - rh * 0.5, x + reed.lean * rh + sway, shore - rh);
      ctx.stroke();
    }
    ctx.restore();

    // Birds, far off, once it's light
    const birdA = smooth(0.8, 0.95, p);
    if (birdA > 0.01) {
      ctx.strokeStyle = rgb(hex('#1a1f2c'), 0.75 * birdA);
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 3; i++) {
        const lap = w + 200;
        const bx = ((time * (14 + i * 3) + i * 180) % lap) - 100 + ox(0.35);
        const by = h * (0.2 + i * 0.045) + Math.sin(time * 0.6 + i) * 6 + oy(0.35);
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
