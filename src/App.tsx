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
import Plans from './scenes/Plans';
import { WEEK_HASH, weekHash } from './lib/week';
import { feelingByName } from './lib/feelings';
import { forgetAll, saveSunrise } from './memory';
import Ambient from './components/Ambient';

/** Screens that are mostly words get the quiet ambient backdrop. */
const WORD_SCENES: Scene[] = ['question', 'pause', 'question-again', 'choice', 'god-is', ...QUICK];

/**
 * A bookmarked reading week (#week/anxious/3) opens straight to that day.
 * In development, ?scene=tree&feeling=lonely (etc.) opens a scene directly;
 * that part is stripped from the production build.
 */
function start(init: State): State {
  if (window.location.hash.startsWith(WEEK_HASH)) return { ...init, scene: 'plans' };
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
type Entry = { jl: true; scene: Scene; feeling: string | null; week?: string; depth: number };
const current = (): Entry | null => (history.state?.jl ? (history.state as Entry) : null);
const urlFor = (scene: Scene, week: string) =>
  `${window.location.pathname}${window.location.search}${scene === 'plans' ? week : ''}`;

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState, start);
  const reduced = useReducedMotion();

  // `shown` lags behind `state` so the old scene can fade out first.
  const [lagging, setLagging] = useState<State>(state);
  // With reduced motion there is no fade, so show the new scene at once.
  const shown = reduced ? state : lagging;
  const [leaving, setLeaving] = useState(false);
  const [message, setMessage] = useState('');
  // where the reading-weeks screen opens, as a #week/... address
  const [week, setWeek] = useState(() => (state.scene === 'plans' ? window.location.hash : WEEK_HASH));

  const quick = QUICK.includes(state.scene) && QUICK.includes(lagging.scene);

  useEffect(() => {
    if (state === lagging || reduced) return;
    // Fade the old scene out first; the new one mounts afterwards.
    const begin = window.setTimeout(() => setLeaving(true), 0);
    const swap = window.setTimeout(
      () => {
        setLagging(state);
        setLeaving(false);
      },
      quick ? LEAVE_QUICK_MS : LEAVE_MS,
    );
    return () => {
      window.clearTimeout(begin);
      window.clearTimeout(swap);
    };
  }, [state, lagging, reduced, quick]);

  // ---- history, so the phone's back button steps back one screen ----
  const replacing = useRef(false); // a "Back" with nowhere earlier to go

  useEffect(() => {
    const plans = state.scene === 'plans';
    const entry: Omit<Entry, 'depth'> = {
      jl: true,
      scene: state.scene,
      feeling: state.feeling,
      ...(plans ? { week } : {}),
    };
    const url = urlFor(state.scene, week);
    const now = current();
    // already here: the back or forward button brought us, or nothing changed
    if (now && now.scene === state.scene && now.feeling === state.feeling && (!plans || now.week === week)) return;
    // Screens after the choice each get their own entry. The opening
    // sequence never does, so back can't land in the middle of a timed scene.
    const stepping = BRANCH.includes(state.scene) && now && (BRANCH.includes(now.scene) || now.scene === 'choice');
    if (stepping && !replacing.current) {
      history.pushState({ ...entry, depth: now.depth + 1 }, '', url);
    } else {
      history.replaceState({ ...entry, depth: replacing.current ? (now?.depth ?? 0) : 0 }, '', url);
    }
    replacing.current = false;
  }, [state.scene, state.feeling, week]);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const entry = e.state?.jl ? (e.state as Entry) : null;
      if (entry) {
        if (entry.scene === 'plans') setWeek(entry.week ?? WEEK_HASH);
        dispatch({ type: 'RESTORE', scene: entry.scene, feeling: entry.feeling });
      } else if (window.location.hash.startsWith(WEEK_HASH)) {
        // someone typed or pasted a week address: give it a proper entry
        const hash = window.location.hash;
        history.replaceState({ jl: true, scene: 'plans', feeling: null, week: hash, depth: 0 }, '', window.location.href);
        setWeek(hash);
        dispatch({ type: 'RESTORE', scene: 'plans', feeling: null });
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // each new screen starts at the top
  useEffect(() => {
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
    dispatch({ type: 'GO', scene: parentOf(state.scene, state.feeling) });
  }, [state.scene, state.feeling]);

  const openWeek = useCallback((planId?: string, day?: number) => {
    setWeek(weekHash(planId, day));
    dispatch({ type: 'GO', scene: 'plans' });
  }, []);

  const restart = useCallback(() => {
    forgetAll();
    dispatch({ type: 'RESTART' });
  }, []);

  // a feeling screen needs a feeling it knows; otherwise start from the hub
  const lost = ['feeling', 'feeling-verse', 'feeling-people'].includes(shown.scene) && !feelingByName(shown.feeling);

  let scene;
  switch (lost ? 'hard-time' : shown.scene) {
    case 'question':
      scene = (
        <Question onAnswer={(answer) => dispatch({ type: 'ANSWER', answer })} onHardDay={() => go('hard-time')} />
      );
      break;
    case 'pause':
      scene = <Pause answer={shown.answer} onDone={next} announce={announce} />;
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
          onWeek={() => openWeek(shown.feeling ?? undefined, 1)}
          onBack={goBack}
        />
      );
      break;
    case 'feeling-verse':
      scene = (
        <FeelingVerse
          name={shown.feeling}
          onPeople={() => go('feeling-people')}
          onWeek={() => openWeek(shown.feeling ?? undefined, 1)}
          onBack={goBack}
        />
      );
      break;
    case 'feeling-people':
      scene = (
        <FeelingPeople
          name={shown.feeling}
          onVerse={() => go('feeling-verse')}
          onWeek={() => openWeek(shown.feeling ?? undefined, 1)}
          onBack={goBack}
        />
      );
      break;
    case 'stories':
      scene = <Stories onBack={goBack} />;
      break;
    case 'plans':
      scene = <Plans key={week} start={week} onOpen={(id) => openWeek(id)} onBack={goBack} announce={announce} />;
      break;
  }

  return (
    <>
      <Ambient on={WORD_SCENES.includes(state.scene)} />
      <main
        key={`${shown.scene}-${shown.feeling ?? ''}-${shown.scene === 'plans' ? week : ''}`}
        className={`scene scene-${shown.scene} ${quick ? 'scene-quick' : ''} ${leaving ? 'is-leaving' : ''}`}
        inert={leaving}
      >
        {scene}
      </main>
      {/* a fine, still film grain over everything, for texture */}
      <div className="grain" aria-hidden="true" />
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {message}
      </div>
    </>
  );
}
