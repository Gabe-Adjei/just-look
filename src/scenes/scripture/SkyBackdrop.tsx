import { useEffect, useRef } from 'react';
import { getSavedSky } from '../../memory';
import { SkyPainter, paintSomething } from '../../lib/art/skyPainter';

/**
 * The sky the person painted, shown again. If they skipped painting it,
 * a few loose strokes stand in.
 */
export default function SkyBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const saved = getSavedSky();

    if (!saved) {
      const painter = new SkyPainter(canvas);
      const fit = () => {
        painter.resize(canvas.clientWidth, canvas.clientHeight);
        painter.render();
      };
      painter.resize(canvas.clientWidth, canvas.clientHeight);
      paintSomething(painter, canvas.clientWidth, canvas.clientHeight);
      painter.render();
      const ro = new ResizeObserver(fit);
      ro.observe(canvas);
      return () => ro.disconnect();
    }

    // Draw the saved sky to cover the screen, like background-size: cover.
    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const s = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const scale = Math.max(canvas.width / saved.width, canvas.height / saved.height);
      const dw = saved.width * scale;
      const dh = saved.height * scale;
      ctx.drawImage(saved, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  return <canvas ref={ref} className="backdrop sky-canvas" aria-hidden="true" />;
}
