// Scene 3: after the pause, the answers other visitors chose to share, so they
// can see what other people think God is. Only answers that have been read
// and approved in the database appear here.
//
// It opens on its title alone, in the middle of the screen. The title fades,
// and the answers rise into the space it leaves.
//
// Each visitor has one answer on the wall (lib/key.ts keeps track of which is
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
import content from '../content';
import { focusQuietly } from '../lib/focus';
import { seededRandom } from '../lib/random';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { dbConfigured, myPosts, removeMine, takeAnswers, type MyAnswer, type SharedAnswer, type ShareResult } from '../lib/db';

type Props = {
  /** On the journey: carry on. Opened from Home there's nowhere to carry on to, so no Continue. */
  onDone?: () => void;
  announce: (message: string) => void;
  /** How sharing their own answer went, if they chose to share it. */
  shared: ShareResult | 'sending' | null;
};

/** How many answers show at first, and with each "Show more". */
const PAGE = 18;

/** How long the title holds alone before it fades and the answers rise in its place (ms). */
const TITLE_MS = 1800;

/** Answers longer than this are kept near and given more room, so they stay readable. */
const LONG = 120;

/**
 * Where an answer sits in the scatter, from its id: a nudge left or right and
 * up or down from its place, a depth (0 far, 1 near), and its own slow drift.
 */
function placeFor(id: string | number, text: string): CSSProperties {
  let hash = 2166136261;
  for (const ch of String(id)) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  const rand = seededRandom(hash);
  const long = text.length > LONG;
  // short answers can sit anywhere in depth; longer ones come nearer, to be read
  const z = long ? 0.85 + rand() * 0.15 : text.length > 40 ? 0.45 + rand() * 0.55 : rand();
  return {
    '--dx': (rand() * 2 - 1).toFixed(3),
    '--dy': (rand() * 2 - 1).toFixed(3),
    '--z': z.toFixed(3),
    '--drift': `${(11 + rand() * 9).toFixed(1)}s`,
    '--drift-delay': `${(-rand() * 20).toFixed(1)}s`,
  } as CSSProperties;
}

export default function Wall({ onDone, announce, shared }: Props) {
  const c = content.wall;
  const [answers, setAnswers] = useState<SharedAnswer[] | null | 'loading'>('loading');
  const [count, setCount] = useState(PAGE);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const reduced = useReducedMotion();
  // the title alone first; then, as it fades, the answers rise in its place
  const [showing, setShowing] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setShowing(true), TITLE_MS);
    return () => window.clearTimeout(timer);
  }, []);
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

  // As the page scrolls, near answers move a little faster than far ones (wall.css
  // reads --scroll). Eased, so they glide rather than jump.
  const hasList = showing && Array.isArray(answers) && answers.length > 0;
  useEffect(() => {
    const el = listRef.current;
    if (!el || reduced) return;
    let raf = 0;
    let at = window.scrollY;
    const tick = () => {
      const goal = window.scrollY;
      at += (goal - at) * 0.12;
      if (Math.abs(goal - at) < 0.5) at = goal;
      el.style.setProperty('--scroll', at.toFixed(1));
      raf = at === goal ? 0 : requestAnimationFrame(tick);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    tick();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [reduced, hasList]);

  if (!dbConfigured) return null;

  const yours = shared === 'sending' || shared === 'shared' ? c.yours : shared ? c.yoursFailed : '';
  // their own isn't repeated among everyone else's
  const list = Array.isArray(answers) ? answers.filter((a) => a.id !== mine?.id) : [];

  return (
    <div className="stack wall fade-in-slow">
      {/* alone in the middle of the screen at first, then gone; still the page's heading for screen readers */}
      <h1 ref={headingRef} tabIndex={-1} className={`title wall-title ${showing ? 'is-gone' : ''}`}>
        {c.title}
      </h1>

      {showing && answers === 'loading' && <p className="wall-status">{c.loading}</p>}
      {showing && answers === null && <p className="wall-status">{c.error}</p>}
      {showing && Array.isArray(answers) && answers.length === 0 && <p className="wall-status">{c.empty}</p>}

      {showing && list.length > 0 && (
        <ul ref={listRef} className="wall-list" aria-label={c.label}>
          {list.slice(0, count).map((a, i) => (
            <li
              key={a.id}
              className={`wall-answer ${a.answer.length > LONG ? 'is-long' : ''}`}
              // each answer arrives a moment after the one before, at its own place and depth
              style={{ '--i': i % PAGE, ...placeFor(a.id, a.answer) } as CSSProperties}
            >
              <span className="wall-words">{a.answer}</span>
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
      {onDone && showing && (
      <div className="continue-bar">
        <button type="button" className="quiet-link wall-continue" onClick={onDone}>
          {c.continue} <span aria-hidden="true">→</span>
        </button>
      </div>
      )}
    </div>
  );
}
