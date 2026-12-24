// The top bar: where they are, and a way to Home, the journey, Help and the
// verse wall from any screen. Kept small and quiet so the scenes stay the
// focus; the part they're in is lit and underlined.

import content from '../content';
import { JOURNEY, QUICK, type Scene } from '../state';

type Props = {
  scene: Scene;
  onHome: () => void;
  /** Start the journey from the beginning (only offered when they're not already in it). */
  onJourney: () => void;
  onHelp: () => void;
  onVerses: () => void;
  /** The verse wall needs the database (always shown on the dev server). */
  versesOn: boolean;
};

type Part = 'home' | 'journey' | 'help' | 'verses';

/** Which part of the site a screen belongs to. */
function partOf(scene: Scene): Part {
  if (JOURNEY.includes(scene)) return 'journey';
  if (QUICK.includes(scene)) return 'help';
  if (scene === 'verses') return 'verses';
  return 'home'; // Home, and what's reached only from it: God is, sit, the answer wall
}

export default function SiteNav({ scene, onHome, onJourney, onHelp, onVerses, versesOn }: Props) {
  const c = content.nav;
  const here = partOf(scene);
  const items: { part: Part; label: string; go: () => void }[] = [
    { part: 'home', label: c.home, go: onHome },
    { part: 'journey', label: c.journey, go: onJourney },
    { part: 'help', label: c.help, go: onHelp },
    ...(versesOn ? [{ part: 'verses' as const, label: c.verses, go: onVerses }] : []),
  ];

  return (
    <nav className="site-nav" aria-label={c.label}>
      <ul>
        {items.map((item) => (
          <li key={item.part}>
            <button
              type="button"
              aria-current={item.part === here ? 'page' : undefined}
              // already there: nothing to do (and the journey would start over)
              onClick={item.part === here && item.part !== 'home' ? undefined : item.go}
            >
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
