// Scene 3: after the pause, the answers other visitors chose to share, so they
// can see what other people think God is. Only answers that have been read
// and approved in the database appear here.
//
// It opens on its title alone, in the middle of the screen. The title fades,
// and the answers rise into the space it leaves.
//
// Each visitor has one answer on the wall (lib/data/key.ts keeps track of which is
// theirs). Their own isn't repeated here: a quiet line at the foot says
// whether it's up yet, with a way to take it down. To change it, they tick
// "Replace my answer on the wall" on the question next time.
//
// The answers are scattered like the stars behind them, not stacked in a
// list: each sits at its own depth (nearer is bigger and brighter), drifts a
// little on its own, and moves by its depth as the page scrolls. Where each
// one sits comes from its id, so it's in the same place on every visit. In
// the page they're still a list, in order, for screen readers.

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import content from '../../content';
import { focusQuietly } from '../../lib/focus';
import { FEW, LONG, NEAREST, placeFor } from '../../lib/scatter';
import { useScrollDepth } from '../../hooks/useScrollDepth';
import { useTitleFirst } from '../../hooks/useTitleFirst';
import { dbConfigured, myPosts, removeMine, takeAnswers, type MyAnswer, type SharedAnswer, type ShareResult } from '../../lib/data/db';

type Props = {
  /** On the journey: carry on. Opened from Home there's nowhere to carry on to, so no Continue. */
  onDone?: () => void;
  announce: (message: string) => void;
  /** How sharing their own answer went, if they chose to share it. */
  shared: ShareResult | 'sending' | null;
};

/** How many answers show at first, and with each "Show more". */
const PAGE = 18;

export default function Wall({ onDone, announce, shared }: Props) {
  const c = content.wall;
  const [answers, setAnswers] = useState<SharedAnswer[] | null | 'loading'>('loading');
  const [count, setCount] = useState(PAGE);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // the title alone first; then, as it fades, the answers rise in its place
  const showing = useTitleFirst();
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

  // as the page scrolls, near answers move a little faster than far ones
  useScrollDepth(listRef, showing && Array.isArray(answers) && answers.length > 0);

  if (!dbConfigured) return null;

  const yours = shared === 'sending' || shared === 'shared' ? c.yours : shared ? c.yoursFailed : '';
  // their own isn't repeated among everyone else's
  const others = Array.isArray(answers) ? answers.filter((a) => a.id !== mine?.id) : [];
  // their own comes first, marked, so they can find it among everyone's
  const list = mine ? [{ id: mine.id, answer: mine.answer, mine: true }, ...others] : others;

  return (
    <div className="stack wall fade-in-slow">
      {/* alone in the middle of the screen at first, then gone; still the page's heading for screen readers */}
      <h1 ref={headingRef} tabIndex={-1} className={`title wall-title intro-title ${showing ? 'is-gone' : ''}`}>
        {c.title}
      </h1>

      {showing && answers === 'loading' && <p className="wall-status">{c.loading}</p>}
      {showing && answers === null && <p className="wall-status">{c.error}</p>}
      {showing && Array.isArray(answers) && list.length === 0 && <p className="wall-status">{c.empty}</p>}

      {showing && list.length > 0 && (
        <ul ref={listRef} className={`wall-list scatter ${list.length <= FEW ? 'is-few' : ''}`} aria-label={c.label}>
          {list.slice(0, count).map((a, i) => (
            <li
              key={a.id}
              className={`wall-answer scatter-item ${a.answer.length > LONG ? 'is-long' : ''} ${'mine' in a ? 'is-mine' : ''}`}
              // each answer arrives a moment after the one before, at its own place and depth
              // (their own sits nearest, so it's easy to find)
              style={{ '--i': i % PAGE, ...placeFor(a.id, a.answer), ...('mine' in a ? NEAREST : {}) } as CSSProperties}
            >
              {'mine' in a && <span className="scatter-mine">{mine?.approved ? c.yoursTag : c.yoursWaiting}</span>}
              <span className="scatter-words">{a.answer}</span>
            </li>
          ))}
        </ul>
      )}

      {showing && list.length > count && (
        <div className="wall-actions">
          <button type="button" className="quiet-link" onClick={() => setCount((n) => n + PAGE)}>
            {c.more}
          </button>
        </div>
      )}

      {/* their own answer: not repeated, just whether it's up, and a way to take it down */}
      {showing && (
        <div className="wall-mine-note fade-in-slow">
          {mine ? (
            <p className="wall-yours">
              {mine.approved ? c.mineLive : c.yours}{' '}
              <button type="button" className="quiet-link wall-take-down" onClick={takeDown}>
                {c.takeDown}
              </button>
            </p>
          ) : takenDown ? (
            <p className="wall-yours">{c.takenDown}</p>
          ) : (
            yours && <p className="wall-yours">{yours}</p>
          )}
        </div>
      )}

      {/* pinned to the bottom of the screen, so it's in reach however long the wall is */}
      {/* only once the answers are there, so nobody carries on before seeing them */}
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
