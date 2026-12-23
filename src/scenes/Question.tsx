// Scene 1: "Who is God?" They can answer in their own words, say they're not
// sure, or go straight to the hard-time area if they're struggling.

import { useRef, useState, type FormEvent } from 'react';
import content from '../content';
import { useIdleHint } from '../hooks/useIdleHint';
import { useAnswerField } from '../hooks/useAnswerField';

type Props = {
  onAnswer: (answer: string | null) => void;
  /** Straight to the hard-time page, skipping the looking. */
  onHardDay: () => void;
};

export default function Question({ onAnswer, onHardDay }: Props) {
  const c = content.question;
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const inputShown = useAnswerField(inputRef);
  const idle = useIdleHint(inputShown && text === '');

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
