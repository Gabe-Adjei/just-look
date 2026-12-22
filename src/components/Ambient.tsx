import { useMemo } from 'react';
import { seededRandom } from '../lib/random';

/**
 * A very quiet backdrop for the screens that are mostly words: two slow pools
 * of light, a faint glow low down, and a few dim stars. Near-black, always.
 */
export default function Ambient({ on }: { on: boolean }) {
  // Stars as box-shadows on a single 1px element: cheap to draw, easy to fade.
  const stars = useMemo(() => {
    const rand = seededRandom(31);
    const make = (n: number, alpha: number) =>
      Array.from({ length: n }, () => {
        const x = (rand() * 100).toFixed(2);
        const y = (Math.pow(rand(), 1.3) * 100).toFixed(2);
        return `${x}vw ${y}vh 0 0 rgba(255, 248, 235, ${(alpha * (0.5 + rand() * 0.5)).toFixed(2)})`;
      }).join(', ');
    return [make(40, 0.5), make(25, 0.7)];
  }, []);

  return (
    <div className={`ambient ${on ? 'is-on' : ''}`} aria-hidden="true">
      <div className="ambient-light" />
      <div className="ambient-stars a" style={{ boxShadow: stars[0] }} />
      <div className="ambient-stars b" style={{ boxShadow: stars[1] }} />
    </div>
  );
}
