// "What's your favorite Bible verse?": the verse wall, its own screen, reached
// from Home or the top bar. Visitors can share a verse (it waits for approval,
// like the answer wall) and read the ones others have shared.
//
// One box: they type the verse the way they remember it, or where it's found.
// - Where it's found ("jn 3 16", "Phillipians 4:13"): the reference is checked
//   and corrected against the World English Bible shipped with the site
//   (lib/bible), and the verse comes back.
// - The words ("you may not know what I'm doing now but later you'll
//   understand"): the whole Bible is searched, and the closest verses are
//   offered (John 13:7) to choose from.
// Only a real verse, in the WEB's exact words, can be shared. Nothing they
// type is sent anywhere until they press "Share it".
//
// It opens on its question. Someone who hasn't shared a verse yet finds the
// box right under it, to answer there and then; everyone's verses are below.
// Someone who already has one sees the question fade, and the page goes on
// to everyone's verses. The verses are
// scattered like the stars behind them (lib/scatter.ts), like the answer wall.
//
// Each visitor has one verse (lib/data/key.ts keeps track of which is theirs).
// When they share it, their verse rises away into the stars, like their
// answer does on the journey. Once it's gone it isn't repeated: a quiet line
// in place of the box
// says whether it's up yet, with ways to change it (back for approval) or take
// it down.
//
// Verses go to the favorite_verses table through lib/data/db.ts. Without a
// database Home and the top bar leave it out on the live site; on the dev
// server it still shows, so it can be worked on.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import content from '../../content';
import CrisisHelp from '../../components/CrisisHelp';
import { dbConfigured, isCrisis, listVerses, myPosts, removeMine, shareVerse, type MyVerse, type SharedVerse, type ShareResult } from '../../lib/data/db';
import { FEW, LONG, NEAREST, placeFor } from '../../lib/scatter';
import { focusQuietly } from '../../lib/focus';
import { useScrollDepth } from '../../hooks/useScrollDepth';
import { useTitleFirst } from '../../hooks/useTitleFirst';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { canSearch, checkReference, findVerses, prepareSearch, wordsFor, type Check, type Found } from '../../lib/data/bible';

type Props = {
  announce: (message: string) => void;
};

/** How many shared verses show at first, and with each "Show more". */
const PAGE = 18;

/** How long their verse takes to rise away into the stars once shared; keep in step with .verses-sent (ms). */
const SEND_OFF_MS = 1800;

/** The question's fade, once they've shared; keep in step with .verses-title in verses.css (ms). */
const QUESTION_FADE_MS = 1000;

/** How long to wait after they stop typing before searching by words (ms). */
const SEARCH_DELAY = 350;

/** Did they type a reference ("John 3:16", "ps 23") rather than words? */
const isReference = (check: Check) => check.kind !== 'no-book' && check.kind !== 'empty';

export default function Verses({ announce }: Props) {
  const c = content.verses;
  const [query, setQuery] = useState('');
  const [touched, setTouched] = useState(false);
  // what came back, and for which text (so an old answer is never shown for new text)
  const [found, setFound] = useState<{ q: string; list: Found[] } | null>(null);
  // the verse they chose from a word search
  const [picked, setPicked] = useState<{ q: string; label: string } | null>(null);
  const [status, setStatus] = useState<ShareResult | 'sending' | null>(null);
  const [list, setList] = useState<SharedVerse[] | null | 'loading'>('loading');
  const [count, setCount] = useState(PAGE);
  const crisisRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  // the question holds a moment before it fades (only for someone who's already shared)
  const held = useTitleFirst();
  // whether we know yet if they've shared one, and whether the question has gone
  const [known, setKnown] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    focusQuietly(headingRef.current);
  }, []);
  // their own verse, if they've shared one; while changing it, the box shows again
  const [mine, setMine] = useState<MyVerse | null>(null);
  const [changing, setChanging] = useState(false);
  const [takenDown, setTakenDown] = useState(false);
  // the verse they just shared, while it rises away
  const [sentOff, setSentOff] = useState<{ words: string; label: string } | null>(null);
  const reduced = useReducedMotion();
  // "Change my verse" is at the foot; the box opens at the top, so take them up to it
  useEffect(() => {
    if (!changing) return;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    boxRef.current?.focus({ preventScroll: true });
  }, [changing, reduced]);
  const loadMine = () => myPosts().then((posts) => setMine(posts?.verse ?? null));

  const q = query.trim();
  const crisis = q !== '' && isCrisis(q);
  const check = useMemo(() => checkReference(q), [q]);
  const byReference = isReference(check);
  /** undefined while still looking (or before there's anything to look for) */
  const results = found && found.q === q ? found.list : undefined;
  const chosen = byReference
    ? results?.[0]
    : results?.find((r) => picked && picked.q === q && r.ref.label === picked.label);

  // their own verse, and everyone else's
  useEffect(() => {
    let current = true;
    void myPosts().then((posts) => {
      if (!current) return;
      setMine(posts?.verse ?? null);
      setKnown(true);
    });
    void listVerses().then((verses) => {
      if (!current) return;
      // on the dev server with no database, show an empty list rather than an error
      setList(verses ?? (dbConfigured ? null : []));
    });
    return () => {
      current = false;
    };
  }, []);

  // Look the verse up whenever what they've typed changes.
  useEffect(() => {
    if (!q || crisis) return;
    let current = true;
    const done = (list: Found[]) => current && setFound({ q, list });
    if (byReference) {
      if (check.kind !== 'ok') return;
      const { ref } = check;
      void wordsFor(ref).then((words) => done(words ? [{ ref, words }] : []));
      return () => {
        current = false;
      };
    }
    if (!canSearch(q)) return;
    // words: wait until they pause, then search the whole Bible
    const timer = window.setTimeout(() => void findVerses(q).then(done, () => done([])), SEARCH_DELAY);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [q, crisis, byReference, check]);

  // Words that suggest they may not be safe: move to the help, so it's seen and read out.
  useEffect(() => {
    if (!crisis && status !== 'crisis') return;
    crisisRef.current?.focus({ preventScroll: true });
    crisisRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [crisis, status]);

  const share = async (e: FormEvent) => {
    e.preventDefault();
    if (!dbConfigured || !chosen || status === 'sending') return;
    setStatus('sending');
    const sent = { words: chosen.words, label: chosen.ref.label };
    const result = await shareVerse(sent.label, sent.words);
    if (result === 'shared') {
      // the box goes, and their verse rises away; their line comes once it's gone
      if (!reduced) setSentOff(sent);
      setQuery('');
      setChanging(false);
      setTakenDown(false);
      await Promise.all([loadMine(), new Promise((r) => window.setTimeout(r, reduced ? 0 : SEND_OFF_MS))]);
      setSentOff(null);
    }
    setStatus(result);
    if (result !== 'crisis') announce(c.status[result]);
  };

  /** The line under the box: what was found, or what's wrong. */
  const hint = (() => {
    if (!q || crisis) return '';
    if (byReference) return referenceMessage(check, results, touched, c.check);
    if (!canSearch(q)) return '';
    if (results === undefined) return c.check.looking;
    if (results.length === 0) return c.check.noMatch;
    return chosen ? '' : results.length === 1 ? c.check.oneMatch : c.check.matches;
  })();

  const takeDown = async () => {
    if (await removeMine('verse')) {
      // gone from everyone's list too, not just from "Your verse"
      const gone = mine?.id;
      setList((l) => (Array.isArray(l) ? l.filter((v) => v.id !== gone) : l));
      setMine(null);
      setStatus(null);
      setTakenDown(true);
      announce(c.takenDown);
    }
  };

  const shared = status === 'shared';
  // the box shows until they've shared, and again while they change their verse
  const showBox = mine ? changing : !shared;
  // their own isn't repeated among everyone else's
  const othersVerses = Array.isArray(list) ? list.filter((v) => v.id !== mine?.id) : [];
  // their own comes first, marked, so they can find it among everyone's
  const verses = mine && !changing ? [{ id: mine.id, reference: mine.reference, verse: mine.verse, mine: true }, ...othersVerses] : othersVerses;
  // as the page scrolls, near verses move a little faster than far ones
  // no verse of theirs yet (or changing it): the box under the question
  const asking = !mine || changing;
  // they have one: the question fades, then gives way to everyone's verses
  const fading = known && held && !asking && !sentOff;
  useEffect(() => {
    if (!fading) return;
    const timer = window.setTimeout(() => setCollapsed(true), reduced ? 0 : QUESTION_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [fading, reduced]);
  const showOthers = dbConfigured && known && (asking ? !sentOff : collapsed);
  useScrollDepth(listRef, showOthers && verses.length > 0);

  return (
    <article className="favorite-verses fade-in-slow">
      <div className="stack verses">
        {/* the question, with the box under it for someone who hasn't shared one yet */}
        {collapsed ? (
          <h1 className="visually-hidden">{c.title}</h1>
        ) : (
          <section className="verses-ask">
            <h1 ref={headingRef} tabIndex={-1} className={`title verses-title ${fading ? 'is-gone' : ''}`}>
              {c.title}
            </h1>

            {known && asking && !sentOff && (
              <p className="verses-intro fade-in">{dbConfigured ? c.intro : c.lookup}</p>
            )}
            {takenDown && asking && <p className="verses-status">{c.takenDown}</p>}

            {/* the verse they just shared, rising away into the stars */}
            {sentOff && (
              <figure className="verses-chosen verses-sent" aria-hidden="true">
                <blockquote className="verses-quote">{sentOff.words}</blockquote>
                <figcaption className="verses-ref">{sentOff.label}</figcaption>
              </figure>
            )}

            {known && showBox && !sentOff && (
              <form className="verses-form fade-in" onSubmit={share}>
                <label className="verses-field">
                  <span className="verses-label">{c.box}</span>
                  <textarea
                    ref={boxRef}
                    className="verses-input verses-words"
                    value={query}
                    rows={2}
                    maxLength={300}
                    placeholder={c.boxPlaceholder}
                    onFocus={prepareSearch}
                    onChange={(e) => setQuery(e.target.value)}
                    onBlur={() => setTouched(true)}
                    onKeyDown={(e) => {
                      // Enter shares the verse once there is one. Otherwise it closes the
                      // phone's keyboard, so the verses it found can be seen.
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        if (dbConfigured && chosen) e.currentTarget.form?.requestSubmit();
                        else e.currentTarget.blur();
                      }
                    }}
                    aria-describedby="verse-hint"
                    enterKeyHint="done"
                    autoComplete="off"
                  />
                </label>
                <p id="verse-hint" className="verses-check" aria-live="polite">
                  {hint}
                </p>
                {changing && (
                  <button type="button" className="quiet-link verses-keep" onClick={() => setChanging(false)}>
                    {c.keep}
                  </button>
                )}

                {/* a word search found several: let them choose */}
                {!byReference && !chosen && results && results.length > 0 && (
                  <ul className="verses-options" aria-label={c.check.matches}>
                    {results.map((r) => (
                      <li key={r.ref.label}>
                        <button type="button" className="verses-option" onClick={() => setPicked({ q, label: r.ref.label })}>
                          <span className="verses-option-words">{shorten(r.words)}</span>
                          <span className="verses-option-ref">{r.ref.label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {/* the verse itself, ready to share */}
                {chosen && (
                  <figure className="verses-chosen fade-in">
                    <blockquote className="verses-quote">{chosen.words}</blockquote>
                    <figcaption className="verses-ref">
                      {chosen.ref.label} · {c.translation}
                    </figcaption>
                  </figure>
                )}

                {chosen && (
                  <div className="verses-form-actions">
                    {dbConfigured && (
                      <button type="submit" className="quiet-link verses-share" disabled={status === 'sending'}>
                        {status === 'sending' ? c.sending : c.share}
                      </button>
                    )}
                    {!byReference && (
                      <button type="button" className="quiet-link" onClick={() => setPicked(null)}>
                        {c.notThisOne}
                      </button>
                    )}
                  </div>
                )}
              </form>
            )}
          </section>
        )}

        {known && (
          <div className="verses-body">
            {/* how sharing went (once their verse shows above, it says so itself) */}
            {status && status !== 'sending' && status !== 'crisis' && !(shared && mine) && (
              <p className="verses-status" role="status">
                {c.status[status]}
              </p>
            )}
            {(crisis || status === 'crisis') && (
              <div ref={crisisRef} tabIndex={-1} className="verses-crisis fade-in">
                <CrisisHelp />
              </div>
            )}

            {showOthers && (
              <section className="verses-others" aria-label={c.label}>
                <p className="verses-label">{c.others}</p>
                {list === 'loading' && <p className="verses-status">{c.loading}</p>}
                {list === null && <p className="verses-status">{c.error}</p>}
                {Array.isArray(list) && verses.length === 0 && <p className="verses-status">{c.empty}</p>}
                {verses.length > 0 && (
                  <ul ref={listRef} className={`verses-list scatter ${verses.length <= FEW ? 'is-few' : ''}`}>
                    {verses.slice(0, count).map((v, i) => (
                      <li
                        key={v.id}
                        className={`verses-item scatter-item ${v.verse.length > LONG ? 'is-long' : ''} ${'mine' in v ? 'is-mine' : ''}`}
                        // each verse arrives a moment after the one before, at its own place and depth
                        // (their own sits nearest, so it's easy to find)
                        style={{ '--i': i % PAGE, ...placeFor(v.id, v.verse), ...('mine' in v ? NEAREST : {}) } as CSSProperties}
                      >
                        {'mine' in v && <span className="scatter-mine">{mine?.approved ? c.yoursTag : c.yoursWaiting}</span>}
                        <span className="scatter-words">
                          <blockquote className="verses-quote">{v.verse}</blockquote>
                          <cite className="verses-ref">{v.reference}</cite>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {showOthers && verses.length > count && (
              <div className="verses-actions">
                <button type="button" className="quiet-link" onClick={() => setCount((n) => n + PAGE)}>
                  {c.more}
                </button>
              </div>
            )}

            {/* their own verse: not repeated. A small row at the foot, after everyone's verses,
                says whether it's up, with ways to change it or take it down */}
            {showOthers && mine && !changing && !sentOff && (
              <div className="verses-mine fade-in">
                <p className="verses-mine-status">{mine.approved ? c.mineLive : c.mineWaiting}</p>
                <div className="verses-mine-actions">
                  <button
                    type="button"
                    className="quiet-link verses-share verses-change"
                    onClick={() => {
                      setChanging(true);
                      setCollapsed(false);
                      setStatus(null);
                    }}
                  >
                    {c.change}
                  </button>
                  <button type="button" className="quiet-link verses-mine-down" onClick={takeDown}>
                    {c.takeDown}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

/** A long verse, cut to a readable length for the list of choices. */
const shorten = (words: string, max = 160) => (words.length > max ? `${words.slice(0, max).replace(/\s+\S*$/, '')}…` : words);

/** What to say about a typed reference: that it was found, or what's wrong with it. */
function referenceMessage(
  check: Check,
  results: Found[] | undefined,
  touched: boolean,
  t: typeof content.verses.check,
): string {
  switch (check.kind) {
    case 'empty':
    case 'no-book':
      return '';
    case 'ok':
      if (results === undefined) return '';
      return results.length ? '' : t.noText.replace('{label}', check.ref.label);
    // while they may still be typing the verse number, don't nag yet
    case 'need-verse':
      return touched ? t.needVerse.replace('{example}', check.example) : '';
    case 'no-chapter':
      return t.noChapter.replace('{book}', check.book).replace('{n}', String(check.chapters));
    case 'no-verse':
      return t.noVerse.replace('{label}', check.label).replace('{n}', String(check.verses));
    case 'no-text':
      return t.noText.replace('{label}', check.label);
    case 'too-many':
      return t.tooMany;
  }
}
