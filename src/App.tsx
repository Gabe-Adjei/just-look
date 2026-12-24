// The app shell. It owns the state machine (state.ts), decides which scene is
// on screen, and handles everything between scenes:
//   - the cross-fade (the old scene fades out before the new one mounts)
//   - browser history, so the back button steps back one screen at a time
//   - bookmarked reading weeks (#week/<plan>/<day>)
//   - the live region that announces each scene to screen readers
//   - which scenes get the quiet starry backdrop
// Scenes never talk to each other; they call the callbacks App gives them.

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { BRANCH, QUICK, initialState, parentOf, reducer, type Scene, type State } from './state';
import { useReducedMotion } from './hooks/useReducedMotion';
import Question from './scenes/Question';
import Pause from './scenes/Pause';
import Wall from './scenes/Wall';
import Verses from './scenes/Verses';
import Sky from './scenes/Sky';
import Tree from './scenes/Tree';
import Sunrise from './scenes/Sunrise';
import QuestionAgain from './scenes/QuestionAgain';
import Choice from './scenes/Choice';
import GodIs from './scenes/GodIs';
import HardTime from './scenes/HardTime';
import Feeling from './scenes/Feeling';
import FeelingVerse from './scenes/FeelingVerse';
import FeelingPeople from './scenes/FeelingPeople';
import Stories from './scenes/Stories';
import ReadingPlans, { type ReadingPlansHandle } from './sections/ReadingPlans';
import { feelingByName } from './lib/feelings';
import { prefetchAnswers, shareAnswer, type ShareResult } from './lib/db';
import { forgetAll, saveSunrise } from './memory';
import Ambient from './components/Ambient';
import BeforeCreation from './components/BeforeCreation';

/** Screens that are mostly words get the quiet ambient backdrop. */
const WORD_SCENES: Scene[] = ['pause', 'wall', 'verses', 'choice', 'god-is', ...QUICK];

/**
 * In development, ?scene=tree&feeling=lonely (etc.) opens a scene directly;
 * that part is stripped from the production build. (A bookmarked reading week,
 * #week/anxious/3, is opened by the reading plans section below the journey.)
 */
function start(init: State): State {
  if (!import.meta.env.DEV) return init;
  const params = new URLSearchParams(window.location.search);
  const scene = params.get('scene') as Scene | null;
  if (params.has('sun')) saveSunrise(Number(params.get('sun')));
  return scene ? { ...init, scene, feeling: params.get('feeling') } : init;
}

/** How long the old scene takes to fade out before the new one mounts (ms). */
const LEAVE_MS = 1400;
/** Between the short hard-time screens, a lighter fade. Keep in step with .scene-quick. */
const LEAVE_QUICK_MS = 700;

/** What each history entry remembers: only which screen, never what they typed. */
type Entry = { jl: true; scene: Scene; feeling: string | null; depth: number };
const current = (): Entry | null => (history.state?.jl ? (history.state as Entry) : null);
/** The address stays as it is: the reading week below may have put its day after the #. */
const here = () => `${window.location.pathname}${window.location.search}${window.location.hash}`;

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
  const plansRef = useRef<ReadingPlansHandle>(null);

  const quick = QUICK.includes(state.scene) && QUICK.includes(shown.scene);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setShown(state), quick ? LEAVE_QUICK_MS : LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [state, leaving, quick]);

  // ---- history, so the phone's back button steps back one screen ----
  const replacing = useRef(false); // a "Back" with nowhere earlier to go

  useEffect(() => {
    const entry: Omit<Entry, 'depth'> = { jl: true, scene: state.scene, feeling: state.feeling };
    const url = here();
    const now = current();
    // already here: the back or forward button brought us, or nothing changed
    if (now && now.scene === state.scene && now.feeling === state.feeling) return;
    // Screens after the choice each get their own entry. The opening
    // sequence never does, so back can't land in the middle of a timed scene.
    const stepping = BRANCH.includes(state.scene) && now && (BRANCH.includes(now.scene) || now.scene === 'choice');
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
      // (an address typed with a new #week/... is the reading plans' to open)
      if (entry) dispatch({ type: 'RESTORE', scene: entry.scene, feeling: entry.feeling });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Each new screen starts at the top of the page, if they're looking at the
  // journey. Someone down in the reading plans stays where they are, even when
  // a timed scene above moves on by itself.
  const arrived = useRef(false);
  useEffect(() => {
    if (!arrived.current) {
      arrived.current = true;
      return;
    }
    const journey = journeyRef.current;
    if (journey && journey.getBoundingClientRect().bottom > 0) window.scrollTo({ top: 0 });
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

  /** Down to the reading plans below; with a feeling, its week opens at day 1. */
  const openWeek = useCallback((feeling?: string | null) => plansRef.current?.open(feeling), []);

  const restart = useCallback(() => {
    forgetAll();
    setShared(null);
    dispatch({ type: 'RESTART' });
  }, []);

  // a feeling screen needs a feeling it knows; otherwise start from the hub
  const lost = ['feeling', 'feeling-verse', 'feeling-people'].includes(shown.scene) && !feelingByName(shown.feeling);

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
    case 'verses':
      // after the sunrise, whether they went through the sky, tree and sunrise or skipped them
      scene = <Verses onDone={next} announce={announce} />;
      break;
    case 'question-again':
      scene = (
        <QuestionAgain
          initial={shown.revised ?? shown.answer}
          onSubmit={(answer) => dispatch({ type: 'REVISE', answer })}
        />
      );
      break;
    case 'choice':
      scene = <Choice onPick={(s) => go(s)} />;
      break;
    case 'sit':
      scene = <Sunrise quiet announce={announce} onBack={goBack} />;
      break;
    case 'god-is':
      scene = (
        <GodIs
          answer={shown.revised ?? shown.answer}
          announce={announce}
          onBack={goBack}
          onRestart={restart}
          onWeek={() => openWeek()}
        />
      );
      break;
    case 'hard-time':
      scene = (
        <HardTime
          onFeeling={(name) => go('feeling', name)}
          onStories={() => go('stories')}
          onWeeks={() => openWeek()}
          onSit={() => go('sit')}
          onBack={goBack}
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
      <main>
        {/* The journey: one scene at a time, filling the first screen of the page. */}
        <div ref={journeyRef} className="journey">
          <Ambient on={WORD_SCENES.includes(state.scene)} />
          <div
            key={`${shown.scene}-${shown.feeling ?? ''}`}
            className={`scene scene-${shown.scene} ${quick ? 'scene-quick' : ''} ${leaving ? 'is-leaving' : ''}`}
            inert={leaving}
          >
            {shown.scene === 'question' || shown.scene === 'question-again' ? (
              <BeforeCreation opening={shown.scene === 'question'}>{scene}</BeforeCreation>
            ) : scene}
          </div>
        </div>

        {/* Below it, the reading weeks: scroll down, say how you feel, and a week opens. */}
        <ReadingPlans ref={plansRef} announce={announce} />
      </main>
      {/* a fine, still film grain over everything, for texture */}
      <div className="grain" aria-hidden="true" />
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {message}
      </div>
    </>
  );
}
