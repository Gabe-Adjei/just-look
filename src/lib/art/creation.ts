import { makeCanvas } from './noise.ts';
import { seededRandom } from './random.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export const INTRO_SECONDS = 7.5;
const CROSSING = 3.8;

/** The canvas and the two cloud layers share a single playback clock. */
export function flightProgress(seconds: number) {
  return Math.max(0, Math.min(1, (seconds - CROSSING) / (INTRO_SECONDS - CROSSING)));
}

// Expand a pinprick into a disc of pure white. The diagonal guarantees
// that the solid core reaches all four corners, even on a tall phone.
function firstLight(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, light: HTMLCanvasElement) {
  const progress = time / CROSSING;
  const radius = 2 + 10 * progress ** 2 + Math.hypot(w, h) * 0.52 * progress ** 6;
  const softness = 12 + 0.52 * radius + Math.min(w, h) * 0.24 * progress ** 2;
  const glow = ctx.createRadialGradient(w / 2, h / 2, radius, w / 2, h / 2, radius + softness);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.16, '#ffffffaa');
  glow.addColorStop(0.48, '#ffffff36');
  glow.addColorStop(1, '#ffffff00');
  ctx.fillStyle = '#020308';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  // Let fine white rays emerge from the point as it gains speed.
  const span = Math.min(12 * radius + 2 * softness, 2.5 * Math.hypot(w, h));
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = smooth(progress * 2) * 0.68;
  ctx.drawImage(light, (w - span) / 2, (h - span) / 2, span, span);
}

// Paint the halo and fine diffraction rays once. The same light, much
// smaller, gives a handful of foreground stars their glints.
function starlight() {
  const sprite = makeCanvas(1024, 1024);
  const ctx = sprite.getContext('2d')!;
  ctx.translate(512, 512);
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 512);
  halo.addColorStop(0, '#ffffff');
  halo.addColorStop(0.025, '#ffffff');
  halo.addColorStop(0.055, '#ffffffe0');
  halo.addColorStop(0.095, '#ffffffa0');
  halo.addColorStop(0.18, '#ffffff56');
  halo.addColorStop(0.4, '#ffffff1e');
  halo.addColorStop(1, '#ffffff00');
  ctx.fillStyle = halo;
  ctx.fillRect(-512, -512, 1024, 1024);

  const rand = seededRandom(71);
  function ray(angle: number, length: number, width: number, strength: number) {
    ctx.save();
    ctx.rotate(angle);
    ctx.scale(length, width);
    ctx.globalAlpha = strength;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, '#ffffff99');
    g.addColorStop(1, '#ffffff00');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  for (let i = 0; i < 90; i++) ray(rand() * Math.PI, 35 + rand() ** 3 * 165, 1 + rand() * 4, 0.13);
  ray(0, 500, 14, 0.45);
  ray(0, 440, 2.5, 1);
  ray(Math.PI / 2, 135, 2.5, 0.95);
  return sprite;
}

export function createStarField(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const rand = seededRandom(193);
  const light = starlight();
  const cx = w / 2;
  const cy = h * (h < 580 ? 0.89 : 0.82);
  const diameter = Math.min(w * 1.55, h * 1.18, 1380);
  const quietWidth = Math.min(310, w * 0.42);
  const colors = ['#b9d9ff', '#fff5e1', '#ffd29e'];
  const count = Math.min(5400, Math.max(1600, Math.floor(w * h / 260)));
  const stars = Array.from({ length: count }, () => {
    const depth = rand() ** 4;
    return {
      x: (rand() * w - cx) * 1.3,
      y: (rand() * h - cy) * 1.3,
      phase: rand(),
      speed: 0.004 + depth * 0.016,
      size: 0.65 + rand() * 0.55 + depth * 1.1,
      brightness: 0.23 + rand() * 0.38 + depth * 0.44,
      color: colors[Math.floor(rand() * colors.length)],
      glint: depth > 0.935,
    };
  });

  return (time: number) => {
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (time < CROSSING) {
      firstLight(ctx, w, h, time, light);
      return;
    }

    // Travel through the light. Nearby stars rush past faster than the
    // distant sky. Both settle into their ordinary drift at the same time.
    const flight = flightProgress(time);
    const remaining = (1 - flight) ** 3;
    const glow = diameter * (1 + 0.045 * Math.sin(time * 0.73));
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = smooth((flight - 0.33) / 0.64);
    ctx.drawImage(light, cx - glow / 2, cy - glow / 2, glow, glow);

    for (const star of stars) {
      // Project from the distant light. Fade each star at both ends of
      // its flight so there is no visible jump when it wraps around.
      const age = (star.phase + time * star.speed) % 1;
      const scale = 0.55 + 0.85 * age;
      const distance = 1 + remaining * (1.4 + star.speed * 400);
      const x = cx + star.x * scale / distance;
      const y = h / 2 + (cy - h / 2 + star.y * scale) / distance;
      if (x < 0 || x > w || y < 0 || y > h) continue;
      const fade = smooth(age * 6) * smooth((1 - age) * 6);
      const pulse = 0.84 + 0.16 * Math.sin(time * (0.8 + star.phase) + star.x);
      // Leave space around the title and the answer.
      const quiet = smooth(Math.abs(x - cx) / quietWidth + Math.abs(y / h - 0.42) * 2 - 0.55);
      ctx.globalAlpha = Math.min(1, star.brightness * fade * pulse * (0.14 + quiet + remaining));
      const size = star.size * scale;
      ctx.fillStyle = star.color;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      if (flight < 1 && star.speed > 0.008) {
        const trail = (1 - 1 / distance) * 0.32;
        ctx.strokeStyle = star.color;
        ctx.lineWidth = size * 0.48;
        const brightness = ctx.globalAlpha;
        ctx.globalAlpha *= 0.55;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (cx - x) * trail, y + (h / 2 - y) * trail);
        ctx.stroke();
        ctx.globalAlpha = brightness;
      }
      if (star.glint) {
        ctx.globalAlpha *= quiet * 0.78;
        const radius = size * (7 + star.phase * 7);
        ctx.drawImage(light, x - radius, y - radius, radius * 2, radius * 2);
      }
    }

    // The edges clear first, leaving a luminous vanishing point.
    if (flight < 0.82) {
      const exit = smooth(flight / 0.82);
      const radius = Math.hypot(w, h) * (0.07 + 0.9 * (1 - exit));
      const veil = ctx.createRadialGradient(cx, h / 2, 0, cx, h / 2, radius);
      veil.addColorStop(0, '#ffffff');
      veil.addColorStop(0.24, '#ffffffe0');
      veil.addColorStop(1, '#ffffff00');
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#fff';
      ctx.globalAlpha = 1 - smooth(flight / 0.44);
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1 - exit;
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, w, h);
    }
  };
}
