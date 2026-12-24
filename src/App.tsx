// The app shell. It owns the state machine (state.ts), decides which scene is
// on screen, and handles everything between scenes:
//   - the cross-fade (the old scene fades out before the new one mounts)
//   - browser history, so the back button steps back one screen at a time
//   - bookmarked reading weeks (#week/<plan>/<day>)
//   - where a visit starts: the journey the first time, Home after that
//   - the top bar (components/SiteNav)
//   - the live region that announces each scene to screen readers
//   - which scenes get the quiet starry backdrop
// Scenes never talk to each other; they call the callbacks App gives them.

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { BRANCH, QUICK, initialState, parentOf, reducer, type Scene, type State } from './state';
import { useReducedMotion } from './hooks/useReducedMotion';
import Question from './scenes/Question';
import Pause from './scenes/Pause';
import Wall from './scenes/Wall';
import Sky from './scenes/Sky';
import Tree from './scenes/Tree';
import Sunrise from './scenes/Sunrise';
import QuestionAgain from './scenes/QuestionAgain';
import Home from './scenes/Home';
import GodIs from './scenes/GodIs';
import HardTime from './scenes/HardTime';
import Feeling from './scenes/Feeling';
import FeelingVerse from './scenes/FeelingVerse';
import FeelingPeople from './scenes/FeelingPeople';
import Stories from './scenes/Stories';
import Week from './scenes/Week';
import Verses from './scenes/Verses';
import SiteNav from './components/SiteNav';
import { feelingByName, feelingFromHash, planFor } from './lib/feelings';
import { dbConfigured, prefetchAnswers, shareAnswer, type ShareResult } from './lib/db';
import { forgetAll, saveSunrise } from './memory';
import Ambient from './components/Ambient';
import BeforeCreation from './components/BeforeCreation';

/** Screens that are mostly words get the quiet ambient backdrop. */
const WORD_SCENES: Scene[] = ['pause', 'wall', 'home', 'god-is', 'verses', 'answers', ...QUICK];

/** Word screens that sink back as they leave (depth.css). Not "God is": its sky has fixed parts a transform would move. */
const SINKS: Scene[] = WORD_SCENES.filter((s) => s !== 'god-is');

/** The verse wall needs the database; on the dev server it shows anyway, to work on. */
const VERSES_ON = dbConfigured || import.meta.env.DEV;

/**
 * Set on a first visit, so later visits start at Home instead of the journey.
 * Only "yes, they've been here"; nothing about what they did.
 */
const VISITED = 'just-look:visited';
function visitedBefore(): boolean {
  try {
    return localStorage.getItem(VISITED) === '1';
  } catch {
    return false; // storage blocked: treat every visit as the first
  }
}

/**
 * Where the visit starts:
 * - a bookmarked reading week (#week/anxious/3) opens that week
 * - in development, ?scene=tree&feeling=lonely (etc.) opens a scene directly
 *   (stripped from the production build)
 * - someone who's been before starts at Home; a first visit takes the journey
 */
function start(init: State): State {
  const week = feelingFromHash();
  if (week) return { ...init, scene: 'plans', feeling: week };
  if (import.meta.env.DEV) {
    const params = new URLSearchParams(window.location.search);
    const scene = params.get('scene') as Scene | null;
    if (params.has('sun')) saveSunrise(Number(params.get('sun')));
    if (scene) return { ...init, scene, feeling: params.get('feeling') };
  }
  return visitedBefore() ? { ...init, scene: 'home' } : init;
}

/** Screens that each get their own history entry (and Home, which they come back to). */
const STEPS: Scene[] = [...BRANCH, 'home'];

/** How long the old scene takes to fade out before the new one mounts (ms). */
const LEAVE_MS = 1400;
/** Between the short hard-time screens, a lighter fade. Keep in step with .scene-quick. */
const LEAVE_QUICK_MS = 700;

/** What each history entry remembers: only which screen, never what they typed. */
type Entry = { jl: true; scene: Scene; feeling: string | null; depth: number };
const current = (): Entry | null => (history.state?.jl ? (history.state as Entry) : null);
/** The address for a screen: only the reading week keeps its #week/... part. */
const addressFor = (scene: Scene) =>
  `${window.location.pathname}${window.location.search}${scene === 'plans' ? window.location.hash : ''}`;

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState, start);
  const reduced = useReducedMotion();

  // Keep the outgoing scene mounted for its fade. When motion is disabled,
  // keep this snapshot current so re-enabling motion cannot revive an old scene.
  const [shown, setShown] = useState(state);
  if (reduced && shown !== state) setShown(state);
  const leaving = !reduced && shown !== state;
  const [message, setMessage] = useState('');
  // their answer on its way to the wall, if they chose to share it
  const [shared, setShared] = useState<ShareResult | 'sending' | null>(null);
  const journeyRef = useRef<HTMLDivElement>(null);

  const quick = QUICK.includes(state.scene) && QUICK.includes(shown.scene);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setShown(state), quick ? LEAVE_QUICK_MS : LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [state, leaving, quick]);

  // remember that they've been, so next time starts at Home
  useEffect(() => {
    try {
      localStorage.setItem(VISITED, '1');
    } catch {
      // storage blocked: nothing to do
    }
  }, []);

  // ---- history, so the phone's back button steps back one screen ----
  const replacing = useRef(false); // a "Back" with nowhere earlier to go

  useEffect(() => {
    const entry: Omit<Entry, 'depth'> = { jl: true, scene: state.scene, feeling: state.feeling };
    const url = addressFor(state.scene);
    const now = current();
    // already here: the back or forward button brought us, or nothing changed
    if (now && now.scene === state.scene && now.feeling === state.feeling) return;
    // Home and the screens reached from it each get their own entry. The
    // journey never does, so back can't land in the middle of a timed scene.
    const stepping = STEPS.includes(state.scene) && now && STEPS.includes(now.scene);
    if (stepping && !replacing.current) {
      history.pushState({ ...entry, depth: now.depth + 1 }, '', url);
    } else {
      history.replaceState({ ...entry, depth: replacing.current ? (now?.depth ?? 0) : 0 }, '', url);
    }
    replacing.current = false;
  }, [state.scene, state.feeling]);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const entry = e.state?.jl ? (e.state as Entry) : null;
      if (entry) dispatch({ type: 'RESTORE', scene: entry.scene, feeling: entry.feeling });
      else {
        // a #week/... address typed or pasted in: open that week
        const week = feelingFromHash();
        if (week) dispatch({ type: 'RESTORE', scene: 'plans', feeling: week });
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Each new screen starts at the top of the page.
  const arrived = useRef(false);
  useEffect(() => {
    if (!arrived.current) {
      arrived.current = true;
      return;
    }
    window.scrollTo({ top: 0 });
  }, [shown.scene, shown.feeling]);

  // Screen reader announcements. Clearing first makes repeats announce again.
  const announce = useCallback((text: string) => {
    setMessage('');
    window.setTimeout(() => setMessage(text), 50);
  }, []);

  const next = useCallback(() => dispatch({ type: 'NEXT' }), []);
  const go = useCallback((scene: Scene, feeling?: string | null) => dispatch({ type: 'GO', scene, feeling }), []);

  /** One step back: the previous screen if there is one, otherwise the parent screen. */
  const goBack = useCallback(() => {
    const now = current();
    if (now && now.depth > 0) {
      history.back();
      return;
    }
    replacing.current = true;
    dispatch({ type: 'GO', scene: parentOf(state.scene) });
  }, [state.scene]);

  /** A feeling's week of readings, from day 1. */
  const openWeek = useCallback((feeling: string | null) => go('plans', feeling), [go]);

  const restart = useCallback(() => {
    forgetAll();
    setShared(null);
    dispatch({ type: 'RESTART' });
  }, []);

  // a feeling screen needs a feeling it knows (and the week, a feeling with a
  // week); otherwise start from the Help screen
  const lost =
    (['feeling', 'feeling-verse', 'feeling-people'].includes(shown.scene) && !feelingByName(shown.feeling)) ||
    (shown.scene === 'plans' && !planFor(shown.feeling));

  let scene;
  switch (lost ? 'hard-time' : shown.scene) {
    case 'question':
      scene = (
        <Question
          onAnswer={(answer, share) => {
            dispatch({ type: 'ANSWER', answer });
            // the wall of others' answers comes after the pause: start loading it now
            prefetchAnswers();
            // Sent in the background; the wall says how it went.
            if (share && answer) {
              setShared('sending');
              void shareAnswer(answer).then(setShared);
            }
          }}
          onHardDay={() => go('hard-time')}
        />
      );
      break;
    case 'pause':
      scene = <Pause answer={shown.answer} onDone={next} announce={announce} />;
      break;
    case 'wall':
      scene = <Wall onDone={next} announce={announce} shared={shared} />;
      break;
    case 'sky':
      scene = <Sky onDone={next} announce={announce} />;
      break;
    case 'tree':
      scene = <Tree onDone={next} announce={announce} />;
      break;
    case 'sunrise':
      scene = <Sunrise onDone={next} announce={announce} />;
      break;
    case 'question-again':
      scene = (
        <QuestionAgain
          initial={shown.revised ?? shown.answer}
          onSubmit={(answer) => dispatch({ type: 'REVISE', answer })}
        />
      );
      break;
    case 'home':
      scene = <Home onPick={(s) => go(s)} onJourney={restart} />;
      break;
    case 'answers':
      // the answer wall on its own, from Home: no Continue, the top bar and back lead on
      scene = <Wall announce={announce} shared={shared} />;
      break;
    case 'verses':
      scene = <Verses announce={announce} />;
      break;
    case 'plans':
      scene = <Week name={shown.feeling} announce={announce} onBack={goBack} />;
      break;
    case 'sit':
      scene = <Sunrise quiet announce={announce} onBack={goBack} />;
      break;
    case 'god-is':
      scene = (
        <GodIs
          answer={shown.revised ?? shown.answer}
          announce={announce}
          onBack={() => go('home')}
        />
      );
      break;
    case 'hard-time':
      scene = (
        <HardTime
          onFeeling={(name) => go('feeling', name)}
          onStories={() => go('stories')}
          onBack={() => go('home')}
        />
      );
      break;
    case 'feeling':
      scene = (
        <Feeling
          name={shown.feeling}
          onVerse={() => go('feeling-verse')}
          onPeople={() => go('feeling-people')}
          onWeek={() => openWeek(shown.feeling)}
          onBack={goBack}
        />
      );
      break;
    case 'feeling-verse':
      scene = (
        <FeelingVerse
          name={shown.feeling}
          onPeople={() => go('feeling-people')}
          onWeek={() => openWeek(shown.feeling)}
          onBack={goBack}
        />
      );
      break;
    case 'feeling-people':
      scene = (
        <FeelingPeople
          name={shown.feeling}
          onVerse={() => go('feeling-verse')}
          onWeek={() => openWeek(shown.feeling)}
          onBack={goBack}
        />
      );
      break;
    case 'stories':
      scene = <Stories onBack={goBack} />;
      break;
  }

  return (
    <>
      <SiteNav
        scene={state.scene}
        onHome={() => go('home')}
        onJourney={restart}
        onHelp={() => go('hard-time')}
        onVerses={() => go('verses')}
        versesOn={VERSES_ON}
      />
      <main>
        {/* The journey: one scene at a time, filling the first screen of the page. */}
        <div ref={journeyRef} className="journey">
          <Ambient on={WORD_SCENES.includes(state.scene)} />
          <div
            key={`${shown.scene}-${shown.feeling ?? ''}`}
            className={`scene scene-${shown.scene} ${SINKS.includes(shown.scene) ? 'scene-words' : ''} ${quick ? 'scene-quick' : ''} ${leaving ? 'is-leaving' : ''}`}
            inert={leaving}
          >
            {shown.scene === 'question' || shown.scene === 'question-again' ? (
              <BeforeCreation opening={shown.scene === 'question'}>{scene}</BeforeCreation>
            ) : scene}
          </div>
        </div>
      </main>
      {/* a fine, still film grain over everything, for texture */}
      <div className="grain" aria-hidden="true" />
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {message}
      </div>
    </>
  );
}
