// A week of readings for one feeling, one day at a time. Part of the Help
// area: opened from a feeling's "A week to work through it" (Feeling.tsx).
//
// Where they are lives only in the address, like #week/anxious/3, so a
// bookmark brings them back to the same day (lib/week.ts). Moving between
// days replaces the address instead of adding to history, so the back button
// leaves the week instead of stepping back through its days.

import { useEffect, useRef, useState } from 'react';
import content from '../content';
import BackLink from '../components/BackLink';
import ScreenHeading from '../components/ScreenHeading';
import { feelingByName, planFor, titleFor } from '../lib/feelings';
import { readWeek, setHash, weekHash } from '../lib/week';

const c = content.plans;

type Props = {
  name: string | null;
  announce: (text: string) => void;
  onBack: () => void;
};

export default function Week({ name, announce, onBack }: Props) {
  const feeling = feelingByName(name);
  const plan = feeling ? planFor(feeling.name) : undefined;

  // a bookmarked day of this week, otherwise day 1
  const [day, setDay] = useState(() => {
    const { id, day: d } = readWeek(window.location.hash);
    return plan && id === plan.id && d <= plan.days.length ? d : 1;
  });
  const dayTitleRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // keep the address in step, so a bookmark returns to this day
  useEffect(() => {
    if (!plan) return;
    setHash(weekHash(plan.id, day));
    if (first.current) {
      first.current = false;
      return;
    }
    // a new day starts at the top, with its title focused
    window.scrollTo({ top: 0 });
    dayTitleRef.current?.focus({ preventScroll: true });
    const d = plan.days[day - 1];
    announce(`${c.day} ${day} ${c.of} ${plan.days.length}: ${d.title}`);
  }, [plan, day, announce]);

  // App only opens this screen with a feeling that has a week
  if (!feeling || !plan) return null;
  const d = plan.days[day - 1];
  const last = day === plan.days.length;

  return (
    <article className="hard-screen plans week-screen fade-in-slow" aria-labelledby="week-title">
      <BackLink label={titleFor(feeling).replace(/\.$/, '')} onBack={onBack} />
      <ScreenHeading className="week-title">
        <span id="week-title">{plan.name}</span>
      </ScreenHeading>
      <p className="week-intro">{c.intro}</p>

      <section key={day} className="plan-view fade-in" aria-labelledby="plan-day-title">
        <p className="plan-kicker">
          {c.day} {day} {c.of} {plan.days.length}
        </p>
        <h2 ref={dayTitleRef} id="plan-day-title" tabIndex={-1} className="hard-title plan-day-title">
          {d.title}
        </h2>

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
      </section>

      <nav className="plan-nav" aria-label={c.days}>
        <ol className="plan-days">
          {plan.days.map((x, i) => (
            <li key={x.title}>
              <button
                type="button"
                className="plan-dot"
                aria-current={i + 1 === day ? 'step' : undefined}
                aria-label={`${c.day} ${i + 1}: ${x.title}`}
                onClick={() => setDay(i + 1)}
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="plan-steps">
        {day > 1 && (
          <button type="button" className="quiet-link" onClick={() => setDay(day - 1)}>
            <span aria-hidden="true">← </span>
            {c.prev}
          </button>
        )}
        {!last && (
          <button type="button" className="quiet-link plan-next" onClick={() => setDay(day + 1)}>
            {c.next}
            <span aria-hidden="true"> →</span>
          </button>
        )}
      </div>

      <p className="plans-privacy">{c.privacy}</p>
    </article>
  );
}
