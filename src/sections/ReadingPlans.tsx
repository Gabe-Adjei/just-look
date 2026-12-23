import { useEffect, useImperativeHandle, useRef, useState, type FormEvent, type Ref } from 'react';
import content from '../content';
import CrisisHelp from '../components/CrisisHelp';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { PLANS_ID } from '../lib/focus';
import { planFor, respond, type Feeling, type Plan } from '../lib/feelings';
import { currentWeekHash, readWeek, setHash, weekHash } from '../lib/week';

const c = content.plans;
const f = content.hardTime.feelings;
const faith = f.list.filter((x) => x.group === 'faith');
const life = f.list.filter((x) => x.group === 'life');

/** What the journey above can ask of this section. */
export type ReadingPlansHandle = {
  /** Scroll down to the plans; with a feeling's name, open its week at day 1. */
  open: (feeling?: string | null) => void;
};

type Props = {
  announce: (text: string) => void;
  ref?: Ref<ReadingPlansHandle>;
};

type Place = {
  plan: Plan | null;
  day: number;
  /** The feeling they chose, so its chip shows as chosen. Two feelings can share a week. */
  feeling: string | null;
};

/** Which feeling a week belongs to, for a week opened from a bookmark. */
const feelingOf = (plan: Plan) =>
  (f.list.find((x) => x.name === plan.id) ?? f.list.find((x) => x.plan === plan.id))?.name ?? null;

/** Read a #week/anxious/3 address. */
function readHash(hash: string): Place {
  const { id, day } = readWeek(hash);
  const plan = c.list.find((p) => p.id === id) ?? null;
  return {
    plan,
    day: plan && day <= plan.days.length ? day : 1,
    feeling: plan ? feelingOf(plan) : null,
  };
}

/** Where to bring into view after the next render, and what to focus there. */
type Jump = 'section' | 'plan' | 'result' | null;

/**
 * The reading weeks, in their own section below the journey. Someone types how
 * they feel or picks it, and that feeling's seven days open right here, one day
 * at a time. Words that suggest they may not be safe bring up people who can
 * help instead, exactly as on the hard-time page.
 */
export default function ReadingPlans({ announce, ref }: Props) {
  const reduced = useReducedMotion();
  const [place, setPlace] = useState<Place>(() => readHash(currentWeekHash()));
  const [text, setText] = useState('');
  const [result, setResult] = useState<'crisis' | 'no-match' | null>(null);
  // bumps on every jump, so asking for the same place again still scrolls there
  const [round, setRound] = useState(0);

  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const planRef = useRef<HTMLElement>(null);
  const dayTitleRef = useRef<HTMLHeadingElement>(null);

  // A bookmarked week (#week/anxious/3) opens straight there, without a glide.
  const jump = useRef<Jump>(currentWeekHash() ? (place.plan ? 'plan' : 'section') : null);
  const firstJump = useRef(true);

  useEffect(() => {
    const to = jump.current;
    jump.current = null;
    const instant = firstJump.current;
    firstJump.current = false;
    if (!to) return;
    const behavior: ScrollBehavior = reduced || instant ? 'auto' : 'smooth';
    const [target, focus] =
      to === 'plan'
        ? [planRef.current, dayTitleRef.current]
        : to === 'result'
          ? [resultRef.current, resultRef.current]
          : [sectionRef.current, headingRef.current];
    target?.scrollIntoView({ block: to === 'result' ? 'center' : 'start', behavior });
    focus?.focus({ preventScroll: true });
  }, [place, result, round, reduced]);

  const moveTo = (next: Place, to: Jump) => {
    jump.current = to;
    setPlace(next);
    setRound((n) => n + 1);
    // keep the address in step, so a bookmark returns to this day
    setHash(next.plan ? weekHash(next.plan.id, next.day) : '');
    if (next.plan) {
      const d = next.plan.days[next.day - 1];
      announce(`${next.plan.name}. ${c.day} ${next.day} ${c.of} ${next.plan.days.length}: ${d.title}`);
    }
  };

  /** Open the week for a feeling they picked or typed. */
  const openFeeling = (feeling: Feeling) => {
    const plan = planFor(feeling.name);
    if (!plan) return;
    setResult(null);
    moveTo({ plan, day: 1, feeling: feeling.name }, 'plan');
  };

  const goToDay = (n: number) => {
    if (place.plan) moveTo({ ...place, day: n }, 'plan');
  };

  const chooseAgain = () => moveTo({ plan: null, day: 1, feeling: null }, 'section');

  useImperativeHandle(ref, () => ({
    open(name) {
      const feeling = name ? f.list.find((x) => x.name === name) : undefined;
      if (feeling && planFor(feeling.name)) {
        openFeeling(feeling);
        return;
      }
      jump.current = 'section';
      setRound((n) => n + 1);
    },
  }));

  // Someone typed or pasted a #week address: open that week. Back and forward
  // within the journey above carry their own place, so those are left alone.
  useEffect(() => {
    const onHash = () => {
      const hash = currentWeekHash();
      if (!hash || history.state?.jl) return;
      const next = readHash(hash);
      jump.current = next.plan ? 'plan' : 'section';
      setPlace(next);
      setRound((n) => n + 1);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const r = respond(text);
    if (!r) return;
    if (r.kind === 'feeling' && planFor(r.feeling.name)) {
      openFeeling(r.feeling);
      return;
    }
    // a crisis, or words that don't match a week: answer here, by the box
    jump.current = 'result';
    setResult(r.kind === 'crisis' ? 'crisis' : 'no-match');
    setRound((n) => n + 1);
  };

  const chips = (list: Feeling[], className = '') => (
    <ul className={`feeling-chips ${className}`}>
      {list.map((feeling) => (
        <li key={feeling.name}>
          <button
            type="button"
            className="feeling-chip"
            aria-pressed={place.feeling === feeling.name}
            onClick={() => openFeeling(feeling)}
          >
            {feeling.label}
          </button>
        </li>
      ))}
    </ul>
  );

  const { plan, day } = place;
  const d = plan?.days[day - 1];
  const last = plan ? day === plan.days.length : false;

  return (
    <section ref={sectionRef} id={PLANS_ID} className="reading-plans" aria-labelledby="plans-title">
      <div className="plans">
        <h2 ref={headingRef} id="plans-title" tabIndex={-1} className="hard-title">
          {c.title}
        </h2>
        <p>{c.intro}</p>

        <div className="plans-finder">
          <h3 id="plans-finder-heading" className="feelings-heading">
            {c.finder.heading}
          </h3>
          <form className="feelings-form" onSubmit={onSubmit}>
            <div className="answer-row">
              <input
                className="answer-input feelings-input"
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={c.finder.placeholder}
                aria-labelledby="plans-finder-heading"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="go"
                maxLength={200}
              />
              <button
                type="submit"
                className={`submit ${text.trim() ? 'is-shown' : ''}`}
                aria-label={c.finder.submit}
                tabIndex={text.trim() ? 0 : -1}
              >
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </form>

          {result && (
            <div key={round} ref={resultRef} tabIndex={-1} className="feeling-result fade-in-slow">
              {result === 'crisis' ? <CrisisHelp /> : <p className="no-match">{c.finder.noMatch}</p>}
            </div>
          )}

          <h4 className="plan-group-title">{c.groups.faith}</h4>
          {chips(faith, 'faith-chips')}
          <h4 className="plan-group-title">{c.groups.life}</h4>
          {chips(life)}
        </div>

        {plan && d && (
          <article
            ref={planRef}
            key={`${plan.id}-${day}`}
            className="plan-view fade-in"
            aria-labelledby="plan-day-title"
          >
            <p className="plan-kicker">
              {plan.name} · {c.day} {day} {c.of} {plan.days.length}
            </p>
            <h3 ref={dayTitleRef} id="plan-day-title" tabIndex={-1} className="hard-title plan-day-title">
              {d.title}
            </h3>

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
                      onClick={() => goToDay(i + 1)}
                    >
                      {i + 1}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>

            {/* A sibling of the day list so sticky positioning spans the whole reading. */}
            <div className="plan-steps">
              {day > 1 && (
                <button type="button" className="quiet-link" onClick={() => goToDay(day - 1)}>
                  <span aria-hidden="true">← </span>
                  {c.prev}
                </button>
              )}
              {!last && (
                <button type="button" className="quiet-link plan-next" onClick={() => goToDay(day + 1)}>
                  {c.next}
                  <span aria-hidden="true"> →</span>
                </button>
              )}
            </div>

            <div className="hard-links">
              <button type="button" className="quiet-link" onClick={chooseAgain}>
                <span aria-hidden="true">↑ </span>
                {c.finder.change}
              </button>
            </div>
          </article>
        )}

        <p className="plans-privacy">{c.privacy}</p>
      </div>
    </section>
  );
}
