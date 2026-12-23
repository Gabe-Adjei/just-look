// The hard-time hub: where are they with God, or what are they carrying?
// Part of the hard-time area. The screens there, and how back works:
//   HardTime (hub)  ->  Feeling  ->  FeelingVerse | FeelingPeople | Plans
//                   ->  Stories | Plans
// Each screen's "back" goes one step up this map (see parentOf in state.ts).

import { useEffect, useRef, useState, type FormEvent } from 'react';
import content from '../content';
import ScreenHeading from '../components/ScreenHeading';
import { respond, type Result } from '../lib/feelings';

type Props = {
  /** They named a feeling we know: open its own screen. */
  onFeeling: (name: string) => void;
  onStories: () => void;
  onWeeks: () => void;
  onSit: () => void;
  onBack: () => void;
};

/**
 * A short, honest page for a hard day. It doesn't promise everything will be
 * fixed. Someone names what they feel, and the next screen offers ways to
 * stay with it. Words that suggest they may not be safe are answered here,
 * straight away, with people who can help.
 */
export default function HardTime({ onFeeling, onStories, onWeeks, onSit, onBack }: Props) {
  const c = content.hardTime;
  const f = c.feelings;
  const faith = f.list.filter((x) => x.group === 'faith');
  const life = f.list.filter((x) => x.group === 'life');
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  // only what can't go to a feeling screen stays here: a crisis, or no match
  const [result, setResult] = useState<Exclude<Result, { kind: 'feeling' }> | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!result) return;
    resultRef.current?.focus({ preventScroll: true });
    resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [result, round]);

  const show = (value: string) => {
    const r = respond(value);
    if (!r) return;
    if (r.kind === 'feeling') {
      onFeeling(r.feeling.name);
      return;
    }
    setResult(r);
    setRound((n) => n + 1);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    show(text);
  };

  return (
    <article className="hard-time fade-in-slow">
      <ScreenHeading>{c.title}</ScreenHeading>

      {c.paragraphs.map((p) => (
        <p key={p}>{p}</p>
      ))}

      <section className="feelings" aria-labelledby="feelings-heading">
        <h2 id="feelings-heading" className="feelings-heading">
          {f.heading}
        </h2>

        <form className="feelings-form" onSubmit={onSubmit}>
          <div className="answer-row">
            <input
              ref={inputRef}
              className="answer-input feelings-input"
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={f.placeholder}
              aria-labelledby="feelings-heading"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="go"
              maxLength={200}
            />
            <button
              type="submit"
              className={`submit ${text.trim() ? 'is-shown' : ''}`}
              aria-label={f.submit}
              tabIndex={text.trim() ? 0 : -1}
            >
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </form>

        {result && (
          <div key={round} ref={resultRef} tabIndex={-1} className="feeling-result fade-in-slow">
            {result.kind === 'crisis' ? (
              <div className="crisis">
                <p className="crisis-message">{f.crisis.message}</p>
                <p>{f.crisis.us}</p>
                <p className="help-actions">
                  <a className="help-link" href="tel:988">
                    {f.crisis.call988}
                  </a>
                  <a className="help-link" href="sms:988">
                    {f.crisis.text988}
                  </a>
                  <a className="help-link" href="tel:911">
                    {f.crisis.call911}
                  </a>
                </p>
                <p>
                  {f.crisis.elsewhere}{' '}
                  <a className="inline-link" href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">
                    {f.crisis.elsewhereLink}
                  </a>
                </p>
                <blockquote className="verse small-verse">
                  <p>{f.crisis.text}</p>
                  <footer>
                    <cite>{f.crisis.reference}</cite>
                    <span className="verse-translation"> · {f.translation}</span>
                  </footer>
                </blockquote>
              </div>
            ) : (
              <>
                <blockquote className="verse small-verse">
                  <p>{f.fallback.text}</p>
                  <footer>
                    <cite>{f.fallback.reference}</cite>
                    <span className="verse-translation"> · {f.translation}</span>
                  </footer>
                </blockquote>
                <p className="feeling-explain">{f.fallback.explanation}</p>
                <a className="quiet-link chapter-link" href={f.fallback.chapterUrl} target="_blank" rel="noopener noreferrer">
                  {f.readChapter} {f.fallback.chapter}
                  <span aria-hidden="true"> ↗</span>
                </a>
                <p className="no-match">{c.noMatch}</p>
              </>
            )}
          </div>
        )}

        <p id="feelings-suggestions" className="visually-hidden">
          {f.suggestionsLabel}
        </p>
        <ul className="feeling-chips faith-chips" aria-labelledby="feelings-heading">
          {faith.map((feeling) => (
            <li key={feeling.name}>
              <button type="button" className="feeling-chip" onClick={() => onFeeling(feeling.name)}>
                {feeling.label}
              </button>
            </li>
          ))}
        </ul>

        <h3 id="life-heading" className="life-heading">
          {f.lifeHeading}
        </h3>
        <ul className="feeling-chips" aria-labelledby="life-heading">
          {life.map((feeling) => (
            <li key={feeling.name}>
              <button type="button" className="feeling-chip" onClick={() => onFeeling(feeling.name)}>
                {feeling.label}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="hard-links">
        <button type="button" className="quiet-link" onClick={onStories}>
          {c.links.stories}
          <span aria-hidden="true"> →</span>
        </button>
        <button type="button" className="quiet-link" onClick={onWeeks}>
          {c.links.weeks}
          <span aria-hidden="true"> →</span>
        </button>
        <button type="button" className="quiet-link" onClick={onSit}>
          {c.sit}
        </button>
        <button type="button" className="quiet-link" onClick={onBack}>
          {c.back}
        </button>
      </div>

    </article>
  );
}
