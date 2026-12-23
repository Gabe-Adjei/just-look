import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { Camera } from '../lib/camera';
import { seededRandom } from '../lib/random';
import { twinkle } from '../lib/twinkle';

/** Dim stars at three distances: many faint far ones, a few nearer and brighter. */
const STARS = (() => {
  const rand = seededRandom(31);
  // star colour runs from warm to blue-white, as real stars do; most sit near white
  const tints = ['255, 236, 214', '255, 248, 235', '255, 250, 244', '232, 240, 255'];
  return Array.from({ length: 120 }, () => {
    const depth = rand() < 0.62 ? 0.25 : rand() < 0.7 ? 0.55 : 1;
    return {
      x: rand() * 1.1 - 0.05,
      y: Math.pow(rand(), 1.3) * 1.05 - 0.02,
      r: 0.35 + depth * 0.55 + rand() * 0.3,
      alpha: (0.18 + depth * 0.45) * (0.6 + rand() * 0.4),
      depth,
      k: rand() * 40,
      tint: tints[Math.floor(rand() * tints.length)],
    };
  });
})();

/** How far (px) the nearest stars drift with the camera. */
const REACH = 14;

/**
 * A very quiet backdrop for the screens that are mostly words: two slow pools
 * of light, a faint glow low down, and dim stars that twinkle each in their own
 * time and drift, the nearer ones a little further, so the dark has depth.
 * Near-black, always.
 */
export default function Ambient({ on }: { on: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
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
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const st of STARS) {
        const x = st.x * w + camera.x * st.depth * REACH;
        const y = st.y * h + camera.y * st.depth * REACH * 0.5;
        const a = st.alpha * (reduced ? 0.8 : twinkle(t, st.k));
        ctx.fillStyle = `rgba(${st.tint}, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, st.r, 0, Math.PI * 2);
        ctx.fill();
        // the nearer, brighter ones carry a faint halo
        if (st.depth === 1) {
          ctx.fillStyle = `rgba(${st.tint}, ${(a * 0.12).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, st.r * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };
    fit();
    draw(performance.now() / 1000);
    const ro = new ResizeObserver(() => {
      fit();
      draw(performance.now() / 1000);
    });
    ro.observe(canvas);
    if (reduced || !on) return () => ro.disconnect();

    // about 30 fps: the stars move slowly enough that more would only cost battery
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 33) return;
      camera.update(now / 1000, last ? (now - last) / 1000 : 0);
      last = now;
      draw(now / 1000);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [reduced, on]);

  return (
    <div className={`ambient ${on ? 'is-on' : ''}`} aria-hidden="true">
      <div className="ambient-light" />
      <canvas ref={canvasRef} className="ambient-stars" />
    </div>
  );
}
