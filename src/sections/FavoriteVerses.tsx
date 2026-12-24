// "What's your favorite Bible verse?": a section at the bottom of the page,
// under the reading weeks. Visitors can share a verse (it waits for approval,
// like the answer wall) and read the ones others have shared. It loads the
// shared verses only once someone scrolls near it.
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
// Each visitor has one verse (lib/key.ts keeps track of which is theirs).
// Once they've shared, their verse shows in place of the box, with whether
// it's up yet; they can change it (back for approval) or take it down.
//
// Verses go to the favorite_verses table through lib/db.ts. Without a
// database the section is hidden on the live site; on the dev server it
// still shows, so it can be worked on, and says sharing isn't set up.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import content from '../content';
import CrisisHelp from '../components/CrisisHelp';
import { dbConfigured, isCrisis, listVerses, myPosts, removeMine, shareVerse, type MyVerse, type SharedVerse, type ShareResult } from '../lib/db';
import { canSearch, checkReference, findVerses, prepareSearch, wordsFor, type Check, type Found } from '../lib/bible';

type Props = {
  announce: (message: string) => void;
};

/** How many shared verses show at first, and with each "Show more". */
const PAGE = 12;

/** How long to wait after they stop typing before searching by words (ms). */
const SEARCH_DELAY = 350;

/** Shown when there's a database, and always on the dev server. */
const ON = dbConfigured || import.meta.env.DEV;

/** Did they type a reference ("John 3:16", "ps 23") rather than words? */
const isReference = (check: Check) => check.kind !== 'no-book' && check.kind !== 'empty';

export default function FavoriteVerses({ announce }: Props) {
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
  const sectionRef = useRef<HTMLElement>(null);
  // true once they've scrolled near the section: only then is anything loaded
  const [near, setNear] = useState(false);
  const crisisRef = useRef<HTMLDivElement>(null);
  // their own verse, if they've shared one; while changing it, the box shows again
  const [mine, setMine] = useState<MyVerse | null>(null);
  const [changing, setChanging] = useState(false);
  const [takenDown, setTakenDown] = useState(false);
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

  // Wait until they scroll near the section before loading anything.
  useEffect(() => {
    const el = sectionRef.current;
    if (!ON || !el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        io.disconnect();
      },
      { rootMargin: '800px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let current = true;
    void myPosts().then((posts) => current && setMine(posts?.verse ?? null));
    void listVerses().then((verses) => {
      if (!current) return;
      // on the dev server with no database, show an empty list rather than an error
      setList(verses ?? (dbConfigured ? null : []));
    });
    return () => {
      current = false;
    };
  }, [near]);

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

  if (!ON) return null;

  const share = async (e: FormEvent) => {
    e.preventDefault();
    if (!chosen || status === 'sending') return;
    setStatus('sending');
    const result = await shareVerse(chosen.ref.label, chosen.words);
    setStatus(result);
    if (result === 'shared') {
      setQuery('');
      setChanging(false);
      setTakenDown(false);
      await loadMine();
    }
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
  const verses = Array.isArray(list) ? list.filter((v) => v.id !== mine?.id) : [];

  return (
    <section ref={sectionRef} id="verses" className="favorite-verses" aria-labelledby="verses-title">
      <div className="stack verses">
        <h2 id="verses-title" className="hard-title verses-title">
          {c.title}
        </h2>
        <p className="verses-intro">{c.intro}</p>

        {mine && !changing && (
          <div className="verses-mine">
            <p className="verses-label">{c.mineLabel}</p>
            <blockquote className="verses-quote">{mine.verse}</blockquote>
            <cite className="verses-ref">{mine.reference}</cite>
            <p className="verses-status">{mine.approved ? c.mineLive : c.mineWaiting}</p>
            <div className="verses-form-actions">
              <button
                type="button"
                className="quiet-link"
                onClick={() => {
                  setChanging(true);
                  setStatus(null);
                }}
              >
                {c.change}
              </button>
              <button type="button" className="quiet-link" onClick={takeDown}>
                {c.takeDown}
              </button>
            </div>
          </div>
        )}
        {takenDown && <p className="verses-status">{c.takenDown}</p>}

        {showBox && (
          <form className="verses-form" onSubmit={share}>
            <label className="verses-field">
              <span className="verses-label">{c.box}</span>
              <textarea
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
                    if (chosen) e.currentTarget.form?.requestSubmit();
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
                <button type="submit" className="quiet-link verses-share" disabled={status === 'sending'}>
                  {status === 'sending' ? c.sending : c.share}
                </button>
                {!byReference && (
                  <button type="button" className="quiet-link" onClick={() => setPicked(null)}>
                    {c.notThisOne}
                  </button>
                )}
              </div>
            )}
          </form>
        )}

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

        <section className="verses-others" aria-label={c.label}>
          <p className="verses-label">{c.others}</p>
          {list === 'loading' && near && <p className="verses-status">{c.loading}</p>}
          {list === null && <p className="verses-status">{c.error}</p>}
          {Array.isArray(list) && list.length === 0 && <p className="verses-status">{c.empty}</p>}
          {verses.length > 0 && (
            <ul className="verses-list">
              {verses.slice(0, count).map((v, i) => (
                <li
                  key={v.id}
                  className="verses-item"
                  // each verse arrives a moment after the one before
                  style={{ '--i': i % PAGE } as CSSProperties}
                >
                  <blockquote className="verses-quote">{v.verse}</blockquote>
                  <cite className="verses-ref">{v.reference}</cite>
                </li>
              ))}
            </ul>
          )}
        </section>

        {verses.length > count && (
          <div className="verses-actions">
            <button type="button" className="quiet-link" onClick={() => setCount((n) => n + PAGE)}>
              {c.more}
            </button>
          </div>
        )}

      </div>
    </section>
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
