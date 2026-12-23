// Scene 6: after the sky, the tree and the sunrise, the first question is
// asked again, with their first answer kept beside it if they gave one.

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import content from '../content';

type Props = {
  /** Their first answer, or null if they weren't sure. */
  initial: string | null;
  onSubmit: (answer: string | null) => void;
};

const INPUT_DELAY = 1800;

export default function QuestionAgain({ initial, onSubmit }: Props) {
  const c = content.questionAgain;
  const [text, setText] = useState(initial ?? '');
  const [shown, setShown] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setShown(true), INPUT_DELAY);
    return () => window.clearTimeout(t);
  }, []);

  // Focus once visible, with the cursor at the end, ready to add to it.
  useEffect(() => {
    const el = ref.current;
    if (!shown || !el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, [shown]);

  // Grow with the text, so a longer answer is never hidden.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    onSubmit(text);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter continues; Shift+Enter makes a new line.
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="stack">
      <h1 id="again-title" className="title fade-in-slow">
        {c.title}
      </h1>

      <form className={`answer-form ${shown ? 'is-shown' : ''}`} onSubmit={submit} aria-hidden={!shown || undefined}>
        <div className="answer-row">
          <textarea
            ref={ref}
            className="answer-input answer-area"
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            aria-labelledby="again-title"
            aria-describedby="again-note"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="done"
            maxLength={1000}
            tabIndex={shown ? 0 : -1}
          />
          <button type="submit" className="submit is-shown" aria-label={c.submit} tabIndex={shown ? 0 : -1}>
            <span aria-hidden="true">→</span>
          </button>
        </div>
        <p id="again-note" className="note">
          {c.note}
        </p>
      </form>
    </div>
  );
}
