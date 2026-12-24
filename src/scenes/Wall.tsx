// Scene 3: after the pause, the answers other visitors chose to share, so they
// can see what other people think God is. Only answers that have been read
// and approved in the database appear here.
//
// Each visitor has one answer on the wall (lib/key.ts keeps track of which is
// theirs). Their own shows above the others with whether it's up yet, and
// they can take it down. To change it, they tick "Replace my answer on the
// wall" on the question next time.

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import content from '../content';
import { focusQuietly } from '../lib/focus';
import { dbConfigured, myPosts, removeMine, takeAnswers, type MyAnswer, type SharedAnswer, type ShareResult } from '../lib/db';

type Props = {
  /** On the journey: carry on. Opened from Home there's nowhere to carry on to, so no Continue. */
  onDone?: () => void;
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
  // their own answer, once we know (and once their new one, if any, has been saved)
  const [mine, setMine] = useState<MyAnswer | null>(null);
  const [takenDown, setTakenDown] = useState(false);

  useEffect(() => {
    if (shared === 'sending') return;
    let current = true;
    void myPosts().then((posts) => current && setMine(posts?.answer ?? null));
    return () => {
      current = false;
    };
  }, [shared]);

  const takeDown = async () => {
    if (await removeMine('answer')) {
      // gone from everyone's list too, not just from "Yours"
      const gone = mine?.id;
      setAnswers((l) => (Array.isArray(l) ? l.filter((a) => a.id !== gone) : l));
      setMine(null);
      setTakenDown(true);
      announce(c.takenDown);
    }
  };

  useEffect(() => {
    // Without a database there is no wall: carry straight on.
    if (!dbConfigured) {
      onDone?.();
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
  // their own isn't repeated among everyone else's
  const list = Array.isArray(answers) ? answers.filter((a) => a.id !== mine?.id) : [];

  return (
    <div className="stack wall fade-in-slow">
      <h1 ref={headingRef} tabIndex={-1} className="title wall-title">
        {c.title}
      </h1>

      {mine && (
        <div className="wall-mine">
          <p className="wall-mine-label">{c.mineLabel}</p>
          <p className="wall-answer wall-answer-mine">{mine.answer}</p>
          <p className="wall-yours">{mine.approved ? c.mineLive : c.yours}</p>
          <button type="button" className="quiet-link" onClick={takeDown}>
            {c.takeDown}
          </button>
        </div>
      )}
      {takenDown && <p className="wall-yours">{c.takenDown}</p>}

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

      {!mine && !takenDown && yours && <p className="wall-yours">{yours}</p>}

      {list.length > count && (
        <div className="wall-actions">
          <button type="button" className="quiet-link" onClick={() => setCount((n) => n + PAGE)}>
            {c.more}
          </button>
        </div>
      )}

      {/* pinned to the bottom of the screen, so it's in reach however long the wall is */}
      {onDone && (
      <div className="continue-bar">
        <button type="button" className="quiet-link wall-continue" onClick={onDone}>
          {c.continue} <span aria-hidden="true">→</span>
        </button>
      </div>
      )}
    </div>
  );
}
