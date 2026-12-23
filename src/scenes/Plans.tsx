// Reading weeks: seven short readings on one thing (doubt, anxiety, ...).
// Each day can be bookmarked (#week/<plan>/<day>, see lib/week.ts). Moving
// between days replaces the history entry, so Back leaves the week rather
// than stepping back through its days.
// Part of the hard-time area. The screens there, and how back works:
//   HardTime (hub)  ->  Feeling  ->  FeelingVerse | FeelingPeople | Plans
//                   ->  Stories | Plans
// Each screen's "back" goes one step up this map (see parentOf in state.ts).

import { useEffect, useRef, useState } from 'react';
import content from '../content';
import { setHash, weekHash } from '../lib/week';

const c = content.plans;
type Plan = (typeof c.list)[number];

function readHash(hash: string): { plan: Plan | null; day: number } {
  const [, id, day] = hash.replace(/^#/, '').split('/');
  const plan = c.list.find((p) => p.id === id) ?? null;
  const n = Number(day);
  return { plan, day: plan && n >= 1 && n <= plan.days.length ? n : 1 };
}

type Props = {
  /** Where to open, as a #week/... address. */
  start: string;
  /** Open another week, or the list of weeks, as a new screen. */
  onOpen: (planId?: string) => void;
  onBack: () => void;
  announce: (text: string) => void;
};

/** Seven short readings for one hard thing: one a day, at their own pace. */
export default function Plans({ start, onOpen, onBack, announce }: Props) {
  const [{ plan, day }, setPlace] = useState(() => readHash(start));
  const headingRef = useRef<HTMLHeadingElement>(null);

  // keep the address in step as the days change, so a bookmark returns here
  // (not on arrival: App has already put this screen's address in place)
  const arrived = useRef(false);
  useEffect(() => {
    if (!arrived.current) {
      arrived.current = true;
      return;
    }
    setHash(weekHash(plan?.id, plan ? day : undefined));
  }, [plan, day]);

  // each new view starts at its heading, for keyboards and screen readers
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [plan, day]);

  // moving between days stays on this screen, so back leaves the week
  const go = (next: Plan, n: number) => {
    setPlace({ plan: next, day: n });
    announce(`${next.name}. ${c.day} ${n} ${c.of} ${next.days.length}: ${next.days[n - 1].title}`);
  };

  if (!plan) {
    return (
      <article className="plans fade-in-slow">
        <h1 ref={headingRef} tabIndex={-1} className="hard-title">
          {c.title}
        </h1>
        <p>{c.intro}</p>
        {(['faith', 'life'] as const).map((group) => (
          <section key={group} className="plan-group" aria-labelledby={`plans-${group}`}>
            <h2 id={`plans-${group}`} className="plan-group-title">
              {c.groups[group]}
            </h2>
            <ul className="plan-list">
              {c.list
                .filter((p) => p.group === group)
                .map((p) => (
                  <li key={p.id}>
                    <button type="button" className="plan-pick" onClick={() => onOpen(p.id)}>
                      <span className="plan-name">{p.name}</span>
                      <span className="plan-blurb">{p.blurb}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
        <p className="plans-privacy">{c.privacy}</p>
        <div className="hard-links">
          <button type="button" className="quiet-link" onClick={onBack}>
            {c.back}
          </button>
        </div>
      </article>
    );
  }

  const d = plan.days[day - 1];
  const last = day === plan.days.length;

  return (
    <article className="plans fade-in-slow" key={`${plan.id}-${day}`}>
      <p className="plan-kicker">
        {plan.name} · {c.day} {day} {c.of} {plan.days.length}
      </p>
      <h1 ref={headingRef} tabIndex={-1} className="hard-title plan-day-title">
        {d.title}
      </h1>

      <blockquote className="verse small-verse">
        <p>
          {d.text}
          {'continues' in d && d.continues && (
            <span className="verse-continues" role="img" aria-label={content.godIs.continues}>
              {' '}…
            </span>
          )}
        </p>
        <footer>
          <cite>{d.reference}</cite>
          <span className="verse-translation"> · {content.godIs.translation}</span>
        </footer>
      </blockquote>

      <p className="plan-thought">{d.thought}</p>

      <div className="plan-question">
        <p className="story-label">{c.toSitWith}</p>
        <p>{d.question}</p>
      </div>

      <a className="quiet-link chapter-link" href={d.url} target="_blank" rel="noopener noreferrer">
        {c.read} {d.reading}
        <span aria-hidden="true"> ↗</span>
      </a>

      {last && <p className="plan-done">{c.done}</p>}

      <nav className="plan-nav" aria-label={c.days}>
        <ol className="plan-days">
          {plan.days.map((x, i) => (
            <li key={x.title}>
              <button
                type="button"
                className="plan-dot"
                aria-current={i + 1 === day ? 'step' : undefined}
                aria-label={`${c.day} ${i + 1}: ${x.title}`}
                onClick={() => go(plan, i + 1)}
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {/* stays at the foot of the screen while they read, so the next day is always in reach */}
      <div className="plan-steps">
          {day > 1 && (
            <button type="button" className="quiet-link" onClick={() => go(plan, day - 1)}>
              <span aria-hidden="true">← </span>
              {c.prev}
            </button>
          )}
          {!last && (
            <button type="button" className="quiet-link plan-next" onClick={() => go(plan, day + 1)}>
              {c.next}
              <span aria-hidden="true"> →</span>
            </button>
          )}
      </div>

      <p className="plans-privacy">{c.privacy}</p>
      <div className="hard-links">
        <button type="button" className="quiet-link" onClick={() => onOpen()}>
          {c.all}
        </button>
        <button type="button" className="quiet-link" onClick={onBack}>
          {c.back}
        </button>
      </div>
    </article>
  );
}
