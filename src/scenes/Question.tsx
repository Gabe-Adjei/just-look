// Scene 1: "Who is God?" They can answer in their own words, say they're not
// sure, or go straight to the hard-time area if they're struggling.

import { useEffect, useRef, useState, type FormEvent } from 'react';
import content from '../content';
import { useIdleHint } from '../hooks/useIdleHint';

type Props = {
  onAnswer: (answer: string | null) => void;
  /** Straight to the hard-time page, skipping the looking. */
  onHardDay: () => void;
};

/** How long after the title starts fading in before the input appears (ms). */
const INPUT_DELAY = 1800;

export default function Question({ onAnswer, onHardDay }: Props) {
  const c = content.question;
  const [text, setText] = useState('');
  const [inputShown, setInputShown] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const idle = useIdleHint(inputShown && text === '');

  // Let the title arrive on its own first, then bring in the input and focus it.
  useEffect(() => {
    const t = window.setTimeout(() => setInputShown(true), INPUT_DELAY);
    return () => window.clearTimeout(t);
  }, []);

  // Focus only once the input is visible; a hidden input can't take focus.
  useEffect(() => {
    if (inputShown) inputRef.current?.focus({ preventScroll: true });
  }, [inputShown]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onAnswer(text); // an empty answer is treated like "rather not say"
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

        <button
          type="button"
          className="quiet-link"
          onClick={() => onAnswer(null)}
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
    </div>
  );
}
