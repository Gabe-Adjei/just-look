// Home: where the journey ends, and where returning visitors start. Every part
// of the site is listed here once:
// - three ways forward (who God is, help when it's hard, just sit)
// - the two walls other visitors fill (what they say God is, favorite verses)
// - the journey again, from the beginning
// The top bar (components/SiteNav) gets back here from anywhere.

import { useEffect, useRef } from 'react';
import content from '../content';
import { focusQuietly } from '../lib/focus';
import { dbConfigured } from '../lib/db';
import type { Scene } from '../state';

type Props = {
  onPick: (scene: Scene) => void;
  /** Start the journey again from the first question. */
  onJourney: () => void;
};

/** The walls need the database; on the dev server the verse wall still shows, to work on. */
const ANSWERS_ON = dbConfigured;
const VERSES_ON = dbConfigured || import.meta.env.DEV;

export default function Home({ onPick, onJourney }: Props) {
  const c = content.home;
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    focusQuietly(headingRef.current);
  }, []);

  const ways: { scene: Scene; label: string }[] = [
    { scene: 'god-is', label: c.godIs },
    { scene: 'hard-time', label: c.help },
    { scene: 'sit', label: c.sit },
  ];
  const walls: { scene: Scene; label: string; on: boolean }[] = [
    { scene: 'answers', label: c.answers, on: ANSWERS_ON },
    { scene: 'verses', label: c.verses, on: VERSES_ON },
  ];
  const shownWalls = walls.filter((w) => w.on);

  return (
    <div className="stack home fade-in-slow">
      <h1 ref={headingRef} tabIndex={-1} className="title home-title">
        {c.title}
      </h1>

      {/* three equal ways forward: nothing pre-selected or made to look more important */}
      <ul className="choice-list home-ways">
        {ways.map((o) => (
          <li key={o.scene}>
            <button type="button" className="choice-option" onClick={() => onPick(o.scene)}>
              {o.label}
            </button>
          </li>
        ))}
      </ul>

      {shownWalls.length > 0 && (
        <section className="home-walls" aria-labelledby="home-walls-title">
          <h2 id="home-walls-title" className="home-label">
            {c.wallsLabel}
          </h2>
          <ul className="home-wall-list">
            {shownWalls.map((w) => (
              <li key={w.scene}>
                <button type="button" className="quiet-link home-wall" onClick={() => onPick(w.scene)}>
                  {w.label}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <button type="button" className="quiet-link home-journey" onClick={onJourney}>
        {c.journey}
      </button>
    </div>
  );
}
