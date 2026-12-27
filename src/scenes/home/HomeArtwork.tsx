import { useEffect, useRef } from 'react';
import day from '../../assets/home-day.webp';
import night from '../../assets/home-night.webp';
import type { Palette } from '../../hooks/usePalette';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { animateFire } from '../../lib/art/homeFire';

export default function HomeArtwork({ palette }: { palette: Palette }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!reduced && canvas.current) return animateFire(canvas.current);
  }, [reduced]);

  return (
    <div className="home-view" aria-hidden="true">
      <div className="home-art">
        <img src={palette === 'light' ? day : night} alt="" fetchPriority="high" draggable={false} />
        <canvas ref={canvas} hidden={reduced} />
        <div className="home-sunlight" />
      </div>
    </div>
  );
}
