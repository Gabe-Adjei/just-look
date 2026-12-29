// Clouds for the painted sky. Plain TypeScript, no React.
//
// A few soft clouds drift slowly across, behind the paint. In the afternoon
// they're white; as the evening comes on their undersides catch the light,
// gold, then pink and orange, while their tops go a dusky purple, as real
// clouds do at sunset.
//
// Each cloud's shape is drawn once (on resize) as a white mask of overlapping
// soft puffs. Its colour is laid over the mask again only when the evening has
// moved on enough to show, so a frame only has to draw five images.

import { makeCanvas } from './noise';

type RGB = [number, number, number];

/** Cloud colours through the evening: top (in shadow) and underside (lit). */
const TINTS: { at: number; top: RGB; under: RGB }[] = [
  { at: 0, top: [250, 251, 253], under: [214, 224, 236] }, // afternoon: white, grey-blue below
  { at: 0.4, top: [238, 216, 218], under: [255, 214, 158] }, // golden hour
  { at: 0.72, top: [184, 132, 172], under: [255, 168, 118] }, // sunset
  { at: 1, top: [146, 90, 146], under: [255, 140, 78] }, // blazing
];

function tintAt(ev: number): { top: RGB; under: RGB } {
  let i = 0;
  while (i < TINTS.length - 2 && ev > TINTS[i + 1].at) i++;
  const a = TINTS[i];
  const b = TINTS[i + 1];
  const k = Math.min(1, Math.max(0, (ev - a.at) / (b.at - a.at)));
  const mix = (x: RGB, y: RGB): RGB => [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k];
  return { top: mix(a.top, b.top), under: mix(a.under, b.under) };
}

const css = (c: RGB) => `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0})`;

type Cloud = {
  mask: HTMLCanvasElement;
  tinted: HTMLCanvasElement;
  /** Starting left edge, and height of the cloud's middle, in CSS pixels. */
  x: number;
  y: number;
  /** Drift, in CSS pixels a second. */
  speed: number;
};

/** Heights of the clouds, as a share of the screen: lower ones are further off. */
const ROWS = [0.13, 0.24, 0.35, 0.5, 0.64];

export class Clouds {
  private clouds: Cloud[] = [];
  private w = 0;
  private tintedAt = -1;
  private rand: () => number;

  constructor(seed: number) {
    // a small seeded random, so the clouds keep their shapes across a resize
    let s = Math.floor(seed * 1000) || 1;
    this.rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  resize(w: number, h: number) {
    this.w = w;
    const start = this.rand;
    this.clouds = ROWS.map((row, i) => {
      // further off (lower), a cloud is smaller and flatter, and drifts slower
      const near = 1 - row;
      const cw = Math.max(160, w * (0.32 + 0.3 * start()) * (0.55 + 0.6 * near));
      const ch = cw * (0.2 + 0.08 * near);
      const mask = this.shape(cw, ch);
      return {
        mask,
        tinted: makeCanvas(mask.width, mask.height),
        x: (i * 0.37 + start() * 0.3) * (w + cw) - cw,
        y: h * row,
        speed: (6 + 10 * near) * (w / 900 + 0.4),
      };
    });
    this.tintedAt = -1;
  }

  /** One cloud's shape: soft puffs, tallest in the middle, on a flattish base. */
  private shape(cw: number, ch: number): HTMLCanvasElement {
    const pad = ch * 0.6;
    const c = makeCanvas(Math.ceil(cw + pad * 2), Math.ceil(ch + pad * 2));
    const g = c.getContext('2d')!;
    const puffs = 16;
    const base = pad + ch * 0.85;
    for (let i = 0; i < puffs; i++) {
      const u = (i + 0.5) / puffs;
      const swell = Math.pow(Math.sin(Math.PI * u), 0.8);
      const r = ch * (0.28 + 0.42 * swell) * (0.8 + 0.4 * this.rand());
      const x = pad + cw * u + (this.rand() - 0.5) * cw * 0.05;
      const y = base - r * (0.35 + 0.45 * swell);
      const puff = g.createRadialGradient(x, y, 0, x, y, r);
      puff.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      puff.addColorStop(0.55, 'rgba(255, 255, 255, 0.35)');
      puff.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = puff;
      g.beginPath();
      g.ellipse(x, y, r * 1.35, r, 0, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  /** Colour every cloud for this point in the evening. */
  private tint(ev: number) {
    const { top, under } = tintAt(ev);
    for (const cloud of this.clouds) {
      const t = cloud.tinted.getContext('2d')!;
      const { width, height } = cloud.tinted;
      t.globalCompositeOperation = 'copy';
      t.drawImage(cloud.mask, 0, 0);
      t.globalCompositeOperation = 'source-in';
      const grad = t.createLinearGradient(0, height * 0.2, 0, height * 0.8);
      grad.addColorStop(0, css(top));
      grad.addColorStop(1, css(under));
      t.fillStyle = grad;
      t.fillRect(0, 0, width, height);
    }
    this.tintedAt = ev;
  }

  /** Draw the clouds where they've drifted to by `t` seconds. */
  draw(d: CanvasRenderingContext2D, t: number, ev: number) {
    if (!this.clouds.length) return;
    if (Math.abs(ev - this.tintedAt) > 0.01) this.tint(ev);
    for (const cloud of this.clouds) {
      const span = this.w + cloud.mask.width;
      const x = ((((cloud.x + cloud.speed * t) % span) + span) % span) - cloud.mask.width;
      d.drawImage(cloud.tinted, x, cloud.y - cloud.mask.height / 2);
    }
  }
}
