// Scene 1: "Who is God?" They can answer in their own words, say they're not
// sure, or go straight to the hard-time area if they're struggling.
// They can choose to add their answer to the wall. It's never shared unless
// they tick the box.

import { useEffect, useRef, useState, type FormEvent } from 'react';
import content from '../../content';
import CrisisHelp from '../../components/CrisisHelp';
import { useIdleHint } from '../../hooks/useIdleHint';
import { useAnswerField } from './useAnswerField';
import { dbConfigured, isCrisis, myPosts } from '../../lib/data/db';

type Props = {
  /** share is true only when they ticked "Add my answer to the wall". */
  onAnswer: (answer: string | null, share: boolean) => void;
  /** Straight to the hard-time page, skipping the looking. */
  onHardDay: () => void;
};

export default function Question({ onAnswer, onHardDay }: Props) {
  const c = content.question;
  const [text, setText] = useState('');
  const [share, setShare] = useState(false);
  // they already have an answer on the wall (from an earlier visit): sharing replaces it
  const [hasAnswer, setHasAnswer] = useState(false);
  useEffect(() => {
    let current = true;
    void myPosts().then((posts) => current && setHasAnswer(Boolean(posts?.answer)));
    return () => {
      current = false;
    };
  }, []);
  // bumps each time words that suggest they may not be safe stop a share
  const [crisis, setCrisis] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const crisisRef = useRef<HTMLDivElement>(null);
  const inputShown = useAnswerField(inputRef);
  const idle = useIdleHint(inputShown && text === '');

  useEffect(() => {
    if (!crisis) return;
    crisisRef.current?.focus({ preventScroll: true });
    crisisRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [crisis]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const sharing = share && dbConfigured && text.trim() !== '';
    // Words that suggest they may not be safe are never posted. They see
    // people who can help instead, and can carry on when they're ready.
    if (sharing && isCrisis(text)) {
      setShare(false);
      setCrisis((n) => n + 1);
      return;
    }
    onAnswer(text, sharing); // an empty answer is treated like "rather not say"
  };

  return (
    <div className="stack">
      <h1 id="question-title" className="title fade-in-slow">
        {c.title}
      </h1>

      <form
        className={`answer-form ${inputShown ? 'is-shown' : ''}`}
        onSubmit={submit}
        aria-hidden={!inputShown || undefined}
      >
        <div className={`answer-row ${idle ? 'hint' : ''}`}>
          <input
            ref={inputRef}
            className="answer-input"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={c.placeholder}
            aria-labelledby="question-title"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            maxLength={500}
            tabIndex={inputShown ? 0 : -1}
          />
          <button
            type="submit"
            className={`submit ${text.trim() ? 'is-shown' : ''}`}
            aria-label={c.submit}
            tabIndex={text.trim() ? 0 : -1}
            aria-hidden={!text.trim() || undefined}
          >
            <span aria-hidden="true">→</span>
          </button>
        </div>

        {/* Off unless they choose it. Hidden when the site has no database. */}
        {dbConfigured && (
          <label className="share-choice">
            <input
              type="checkbox"
              checked={share}
              onChange={(e) => setShare(e.target.checked)}
              tabIndex={inputShown ? 0 : -1}
            />
            <span>{hasAnswer ? c.shareReplace : c.share}</span>
          </label>
        )}

        <button
          type="button"
          className="quiet-link"
          onClick={() => onAnswer(null, false)}
          tabIndex={inputShown ? 0 : -1}
        >
          {c.ratherNotSay}
        </button>
        <button
          type="button"
          className="quiet-link hard-day-link"
          onClick={onHardDay}
          tabIndex={inputShown ? 0 : -1}
        >
          {c.hardDay}
        </button>
      </form>

      {crisis > 0 && (
        <div key={crisis} ref={crisisRef} tabIndex={-1} className="share-crisis fade-in">
          <p className="note">{c.notShared}</p>
          <CrisisHelp />
        </div>
      )}
    </div>
  );
}
