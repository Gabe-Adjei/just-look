// "God is...": one trait of God at a time, each revealed on a tap, with its
// verse (World English Bible, never written from memory), a short note, and
// a link to read the whole chapter. It ends by showing their own answer
// alongside, and ways to go on.

import { useEffect, useRef, useState } from 'react';
import content from '../content';
import SkipButton from '../components/SkipButton';
import SkyBackdrop from '../components/SkyBackdrop';
import SunriseBackdrop from '../components/SunriseBackdrop';
import { useIdleHint } from '../hooks/useIdleHint';
import { useReducedMotion } from '../hooks/useReducedMotion';

type Props = {
  /** What they last said God is, or null. */
  answer: string | null;
  announce: (message: string) => void;
  onBack: () => void;
  onRestart: () => void;
  onWeek: () => void;
};

/** How long one trait takes to fade before the next arrives (ms). */
const LEAVE_MS = 900;

export default function GodIs({ answer, announce, onBack, onRestart, onWeek }: Props) {
  const c = content.godIs;
  const traits = c.traits;
  const reduced = useReducedMotion();

  // ?trait=5&reveal opens a given trait, in development only
  const dev = import.meta.env.DEV ? new URLSearchParams(window.location.search) : null;
  const [index, setIndex] = useState(() => Number(dev?.get('trait') ?? 0));
  const [revealed, setRevealed] = useState(() => dev?.has('reveal') ?? false);
  const [leaving, setLeaving] = useState(false);
  const revealButton = useRef<HTMLButtonElement>(null);
  const revealedRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number | undefined>(undefined);

  const atEnd = index >= traits.length;
  const trait = atEnd ? null : traits[index];
  const idle = useIdleHint(!revealed && !atEnd);

  // Move focus to whatever is new, so keyboard and screen reader users follow along.
  useEffect(() => {
    if (atEnd) endRef.current?.focus({ preventScroll: true });
    else if (revealed) revealedRef.current?.focus({ preventScroll: true });
    else revealButton.current?.focus({ preventScroll: true });
  }, [index, revealed, atEnd]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const goTo = (i: number) => {
    const swap = () => {
      setIndex(i);
      setRevealed(false);
      setLeaving(false);
    };
    if (reduced) return swap();
    setLeaving(true);
    timer.current = window.setTimeout(swap, LEAVE_MS);
  };

  const background = trait && 'background' in trait ? trait.background : null;

  return (
    <div className={`godis ${atEnd ? 'is-end' : `trait-${index}`} ${revealed ? 'is-revealed' : ''}`}>
      <h1 className="visually-hidden">{c.label}</h1>

      {/* Creator shows the sky they painted; Faithful, their sunrise. */}
      {background === 'sky' && <SkyBackdrop />}
      {background === 'sunrise' && <SunriseBackdrop rise={revealed} />}
      {!background && <div className="backdrop godis-glow" aria-hidden="true" />}
      <div className="godis-shade" aria-hidden="true" />

      <div className={`godis-body ${leaving ? 'is-leaving' : ''}`} key={index}>
        {trait && !revealed && (
          <button
            ref={revealButton}
            type="button"
            className="godis-reveal"
            onClick={() => setRevealed(true)}
            aria-label={`${c.intro} ${trait.name}. ${c.reveal}. ${index + 1} ${c.of} ${traits.length}.`}
          >
            <span className="godis-intro fade-in-slow">{c.intro}</span>
            <span className="godis-name fade-in-slow delayed">{trait.name}</span>
          </button>
        )}

        {trait && revealed && (
          <div ref={revealedRef} tabIndex={-1} className="godis-revealed">
            <p className="godis-intro">{c.intro}</p>
            <h2 className="godis-name is-small">{trait.name}</h2>

            <blockquote className="verse fade-in-slow">
              <p>
                {trait.text}
                {'continues' in trait && trait.continues && (
                  <span className="verse-continues" role="img" aria-label={c.continues}>
                    {' '}…
                  </span>
                )}
              </p>
              <footer>
                <cite>{trait.reference}</cite>
                <span className="verse-translation"> · {c.translation}</span>
              </footer>
            </blockquote>

            {'note' in trait && trait.note && <p className="godis-note fade-in-slow">{trait.note}</p>}

            <p className="godis-explain fade-in-slow delayed">{trait.explanation}</p>

            <div className="godis-actions fade-in-slow delayed">
              <a className="quiet-link chapter-link" href={trait.chapterUrl} target="_blank" rel="noopener noreferrer">
                {c.readChapter} {trait.chapter}
                <span aria-hidden="true"> ↗</span>
              </a>
              <button type="button" className="quiet-link godis-next" onClick={() => goTo(index + 1)}>
                {c.next} <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        )}

        {atEnd && (
          <div className="stack godis-end">
            <h2 ref={endRef} tabIndex={-1} className="title fade-in-slow">
              {c.end.title}
            </h2>
            {answer && <p className="godis-answer fade-in-slow delayed">{answer}</p>}
            <div className="godis-end-links fade-in-slow delayed">
              <button type="button" className="quiet-link" onClick={onWeek}>
                {c.end.week}
              </button>
              <button type="button" className="quiet-link" onClick={onBack}>
                {c.end.back}
              </button>
              <button type="button" className="quiet-link" onClick={onRestart}>
                {c.end.again}
              </button>
            </div>
          </div>
        )}
      </div>

      {trait && (
        <p className="godis-count" aria-hidden="true">
          {index + 1} / {traits.length}
        </p>
      )}

      {idle && trait && !revealed && (
        <div className="godis-hint" aria-hidden="true">
          <span className="hint-text">{c.hint}</span>
        </div>
      )}

      {trait && (
        <SkipButton
          label={c.skip}
          onSkip={() => {
            announce(c.end.title);
            goTo(traits.length);
          }}
        />
      )}
    </div>
  );
}
