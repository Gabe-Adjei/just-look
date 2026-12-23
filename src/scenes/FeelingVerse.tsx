// A verse for the feeling they named, with a short note and the chapter to
// read; "Another verse" steps through the rest for that feeling.
// Part of the hard-time area. The screens there, and how back works:
//   HardTime (hub)  ->  Feeling  ->  FeelingVerse | FeelingPeople | Plans
//                   ->  Stories | Plans
// Each screen's "back" goes one step up this map (see parentOf in state.ts).

import { useState } from 'react';
import content from '../content';
import BackLink from '../components/BackLink';
import CrossLinks from '../components/CrossLinks';
import ScreenHeading from '../components/ScreenHeading';
import { feelingByName, peopleFor, planFor, labelFor, versesFor } from '../lib/feelings';

type Props = {
  name: string | null;
  onPeople: () => void;
  onWeek: () => void;
  onBack: () => void;
};

/** A verse for right now, and another, and another, if they want one. */
export default function FeelingVerse({ name, onPeople, onWeek, onBack }: Props) {
  const c = content.hardTime.feelingScreen;
  const f = content.hardTime.feelings;
  const [n, setN] = useState(0);
  const feeling = feelingByName(name);
  // App only opens this screen with a known feeling
  if (!feeling) return null;
  const verses = versesFor(feeling);
  const verse = verses[n % verses.length];

  return (
    <article className="hard-screen fade-in-slow">
      <BackLink label={labelFor(feeling)} onBack={onBack} />
      <ScreenHeading className="screen-small-title">{c.verse}</ScreenHeading>

      <div key={n} className="verse-panel fade-in-slow" aria-live="polite">
        <blockquote className="verse small-verse">
          <p>
            {verse.text}
            {verse.continues && (
              <span className="verse-continues" role="img" aria-label={f.continues}>
                {' '}…
              </span>
            )}
          </p>
          <footer>
            <cite>{verse.reference}</cite>
            <span className="verse-translation"> · {f.translation}</span>
          </footer>
        </blockquote>
        <p className="feeling-explain">{verse.note}</p>
      </div>

      <div className="path-row">
        <a className="quiet-link chapter-link" href={verse.url} target="_blank" rel="noopener noreferrer">
          {f.readChapter} {verse.read}
          <span aria-hidden="true"> ↗</span>
        </a>
        {verses.length > 1 && (
          <button type="button" className="quiet-link path-more" onClick={() => setN((k) => k + 1)}>
            {c.anotherVerse}
            <span className="story-passage">
              {' '}
              · {(n % verses.length) + 1} {c.of} {verses.length}
            </span>
          </button>
        )}
      </div>

      <CrossLinks
        links={[
          ...(peopleFor(feeling.name).length ? [{ label: c.people, onClick: onPeople }] : []),
          ...(planFor(feeling.name) ? [{ label: c.week, onClick: onWeek }] : []),
        ]}
      />
    </article>
  );
}
