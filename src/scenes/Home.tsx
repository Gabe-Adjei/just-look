import { useEffect, useRef } from 'react';
import HomeArtwork from '../components/HomeArtwork';
import content from '../content';
import type { Palette } from '../hooks/usePalette';
import { focusQuietly } from '../lib/focus';

type Props = {
  onJourney: () => void;
  onScripture: () => void;
  palette: Palette;
};

export default function Home({ onJourney, onScripture, palette }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const c = content.home;

  useEffect(() => {
    focusQuietly(heading.current);
  }, []);

  return (
    <div className="home">
      <HomeArtwork palette={palette} />
      <div className="home-copy">
        <h1 ref={heading} tabIndex={-1}>{c.title}</h1>
        <p>{c.subtitle}</p>
        <div className="home-actions">
          <button type="button" className="begin-journey" onClick={onJourney}>{c.journey}</button>
          <button type="button" className="open-scripture" aria-haspopup="dialog" onClick={onScripture}>
            {c.scripture}
          </button>
        </div>
      </div>
    </div>
  );
}
