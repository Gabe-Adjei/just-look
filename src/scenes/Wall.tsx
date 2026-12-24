// Scene 3: after the pause, the answers other visitors chose to share, so they
// can see what other people think God is. Only answers that have been read
// and approved in the database appear here.

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import content from '../content';
import { focusQuietly } from '../lib/focus';
import { dbConfigured, takeAnswers, type SharedAnswer, type ShareResult } from '../lib/db';

type Props = {
  onDone: () => void;
  announce: (message: string) => void;
  /** How sharing their own answer went, if they chose to share it. */
  shared: ShareResult | 'sending' | null;
};

/** How many answers show at first, and with each "Show more". */
const PAGE = 12;

export default function Wall({ onDone, announce, shared }: Props) {
  const c = content.wall;
  const [answers, setAnswers] = useState<SharedAnswer[] | null | 'loading'>('loading');
  const [count, setCount] = useState(PAGE);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // Without a database there is no wall: carry straight on.
    if (!dbConfigured) {
      onDone();
      return;
    }
    focusQuietly(headingRef.current);
    let current = true;
    void takeAnswers().then((list) => {
      if (!current) return;
      setAnswers(list);
      announce(list === null ? c.error : list.length ? `${c.title}. ${list.length}.` : c.empty);
    });
    return () => {
      current = false;
    };
    // onDone and announce are stable callbacks from App; this runs once per visit.
  }, [onDone, announce, c]);

  if (!dbConfigured) return null;

  const yours = shared === 'sending' || shared === 'shared' ? c.yours : shared ? c.yoursFailed : '';
  const list = Array.isArray(answers) ? answers : [];

  return (
    <div className="stack wall fade-in-slow">
      <h1 ref={headingRef} tabIndex={-1} className="title wall-title">
        {c.title}
      </h1>

      {answers === 'loading' && <p className="wall-status">{c.loading}</p>}
      {answers === null && <p className="wall-status">{c.error}</p>}
      {Array.isArray(answers) && answers.length === 0 && <p className="wall-status">{c.empty}</p>}

      {list.length > 0 && (
        <ul className="wall-list" aria-label={c.label}>
          {list.slice(0, count).map((a, i) => (
            <li
              key={a.id}
              className="wall-answer"
              // each answer arrives a moment after the one before
              style={{ '--i': i % PAGE } as CSSProperties}
            >
              {a.answer}
            </li>
          ))}
        </ul>
      )}

      {yours && <p className="wall-yours">{yours}</p>}

      <div className="wall-actions">
        {list.length > count && (
          <button type="button" className="quiet-link" onClick={() => setCount((n) => n + PAGE)}>
            {c.more}
          </button>
        )}
        <button type="button" className="quiet-link wall-continue" onClick={onDone}>
          {c.continue} <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}
