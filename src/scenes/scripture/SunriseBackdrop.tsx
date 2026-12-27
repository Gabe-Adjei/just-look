import { useEffect, useRef } from 'react';
import { getSunrise } from '../../memory';
import { Camera } from '../../lib/art/camera';
import { SunriseScene } from '../../lib/art/sunrise';
import { useReducedMotion } from '../../hooks/useReducedMotion';

type Props = {
  /** When true, the sun finishes rising from wherever they left it. */
  rise: boolean;
};

const RISE_SECONDS = 7;

/** The lake at the light the person left it, rising the rest of the way when asked. */
export default function SunriseBackdrop({ rise }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const riseRef = useRef(rise);
  const reduced = useReducedMotion();

  useEffect(() => {
    riseRef.current = rise;
  }, [rise]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const scene = new SunriseScene(canvas);
    let progress = getSunrise();
    const fit = () => {
      scene.resize(canvas.clientWidth, canvas.clientHeight);
      scene.draw(progress, performance.now() / 1000);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);

    let raf = 0;
    let last = performance.now();
    let lastDraw = 0;
    const still = performance.now() / 1000;
    // behind words the camera only drifts, and only half as far
    const camera = new Camera();
    const cam = { x: 0, y: 0 };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = (now - last) / 1000;
      last = now;
      const before = progress;
      if (riseRef.current && progress < 1) {
        progress = reduced ? 1 : Math.min(1, progress + dt / RISE_SECONDS);
      }
      const changed = progress !== before;
      if (reduced && !changed) return;
      if (!changed && now - lastDraw < 33) return;
      lastDraw = now;
      if (!reduced) {
        camera.update(now / 1000, dt);
        cam.x = camera.x * 0.5;
        cam.y = camera.y * 0.5;
      }
      scene.draw(progress, reduced ? still : now / 1000, cam);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [reduced]);

  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}
