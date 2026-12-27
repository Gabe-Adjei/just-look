import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { Camera } from '../lib/art/camera';
import { seededRandom } from '../lib/art/random';
import { twinkle } from '../lib/art/twinkle';

// A very quiet backdrop for the screens that are mostly words: two slow pools
// of light, a faint glow low down, and stars hung at real distances in a deep
// field. We drift through them very slowly, so near stars slide past while far
// ones barely move; the camera leans with a mouse, and scrolling moves the near
// stars more than the far ones. Near-black, always.

/** How deep the field is, in screen widths. */
const NEAR = 0.35;
const FAR = 4;
/** Forward travel through the field, in screen widths per second: slow enough to feel, not to watch. */
const SPEED = 0.018;
/** How far the camera leans with a mouse, and how much scrolling carries the stars. */
const LEAN = 0.02;
const SCROLL = 0.35;

const COUNT = 170;
// star colour runs from warm to blue-white, as real stars do; most sit near white
const TINTS = ['255, 236, 214', '255, 248, 235', '255, 250, 244', '232, 240, 255'];

type Star = { x: number; y: number; z: number; size: number; bright: number; k: number; tint: number };

function makeStars(): Star[] {
  const rand = seededRandom(31);
  return Array.from({ length: COUNT }, () => ({
    // spread wide enough that leaning and scrolling never show an empty edge
    x: (rand() - 0.5) * 2.4,
    y: (rand() - 0.5) * 2.4,
    z: NEAR + rand() * (FAR - NEAR),
    size: 0.6 + rand() * 0.8,
    bright: 0.45 + rand() * 0.55,
    k: rand() * 40,
    tint: Math.floor(rand() * TINTS.length),
  }));
}

/**
 * One soft star per tint, drawn once: a bright core inside a wide falloff.
 * Copying these is much cheaper than building gradients every frame, which
 * keeps the motion smooth on a phone.
 */
function makeSprites(): HTMLCanvasElement[] {
  return TINTS.map((tint) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${tint}, 1)`);
    grad.addColorStop(0.12, `rgba(${tint}, 0.9)`);
    grad.addColorStop(0.3, `rgba(${tint}, 0.2)`);
    grad.addColorStop(1, `rgba(${tint}, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return c;
  });
}

export default function Ambient({ on }: { on: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const stars = makeStars();
    const sprites = makeSprites();
    let w = 0;
    let h = 0;
    const fit = () => {
      const s = Math.min(window.devicePixelRatio || 1, 1.5);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      ctx.setTransform(s, 0, 0, s, 0, 0);
    };

    const camera = new Camera();
    const onMove = (e: PointerEvent) => camera.aim(e, new DOMRect(0, 0, window.innerWidth, window.innerHeight));
    const onLeave = () => camera.release();
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    const unlisten = () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };

    // scrolling eases rather than jumps, so the field glides behind the words
    let scroll = window.scrollY;
    let travel = 0;

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const unit = Math.max(w, h) * 0.5;
      const cx = w / 2;
      const cy = h / 2;
      const scrolled = (scroll / unit) * SCROLL;
      const span = FAR - NEAR;
      for (const st of stars) {
        // travel forward: each star comes nearer, and wraps to the back once it's passed
        const z = NEAR + ((((st.z - travel - NEAR) % span) + span) % span);
        const p = 1 / z; // perspective: nearer is bigger and moves more
        const x = cx + (st.x + camera.x * LEAN) * p * unit;
        const y = cy + (st.y + camera.y * LEAN * 0.6 - scrolled) * p * unit;
        // fade in from the far distance and out just before passing, so nothing pops
        const depthFade = Math.min(1, (FAR - z) / 0.8) * Math.min(1, (z - NEAR) / 0.25);
        const a = st.bright * depthFade * (reduced ? 0.8 : twinkle(t, st.k)) * Math.min(1, 0.3 + p * 0.3);
        if (a < 0.01) continue;
        // far ones are pin-points; near ones larger and softer, a little out of focus
        const d = st.size * (0.9 + p * 1.4) * 6;
        if (x < -d || x > w + d || y < -d || y > h + d) continue;
        ctx.globalAlpha = Math.min(1, a);
        ctx.drawImage(sprites[st.tint], x - d / 2, y - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
    };

    fit();
    draw(performance.now() / 1000);
    const ro = new ResizeObserver(() => {
      fit();
      draw(performance.now() / 1000);
    });
    ro.observe(canvas);
    if (reduced || !on) {
      return () => {
        ro.disconnect();
        unlisten();
      };
    }

    // every frame, for smooth motion: a frame is only a couple of hundred image copies
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      camera.update(now / 1000, dt);
      travel += SPEED * dt;
      scroll += (window.scrollY - scroll) * (1 - Math.exp(-dt * 6));
      draw(now / 1000);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      unlisten();
    };
  }, [reduced, on]);

  return (
    <div className={`ambient ${on ? 'is-on' : ''}`} aria-hidden="true">
      <div className="ambient-light" />
      <canvas ref={canvasRef} className="ambient-stars" />
    </div>
  );
}
