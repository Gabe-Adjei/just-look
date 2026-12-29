// A tiny state machine for the whole site.
// Answers live only in this memory: never stored, sent or logged.

export type Scene =
  | 'question'
  | 'pause'
  | 'wall'
  | 'sky'
  | 'tree'
  | 'sunrise'
  | 'question-again'
  | 'home'
  | 'god-is'
  | 'hard-time'
  | 'feeling'
  | 'feeling-verse'
  | 'feeling-people'
  | 'stories'
  | 'plans'
  | 'verses';

/**
 * The journey: the default path for a first visit. After they're asked again,
 * it goes on to who the Bible says God is (REVISE), then Home. Everything else
 * is reached from Home (or the top bar) with GO.
 */
const ORDER: Scene[] = ['question', 'pause', 'wall', 'sky', 'tree', 'sunrise', 'question-again', 'home'];

export type State = {
  scene: Scene;
  /** Their first answer. null means "I'm not sure" (or nothing typed). */
  answer: string | null;
  /** What they left it as when asked again. */
  revised: string | null;
  /** The feeling they picked on the hard-time page, if any. */
  feeling: string | null;
  /** They reached "God is" at the end of the journey (it opens with a line that ties the two together). */
  fromJourney: boolean;
};

export type Action =
  | { type: 'ANSWER'; answer: string | null }
  | { type: 'REVISE'; answer: string | null }
  | { type: 'NEXT' }
  | { type: 'GO'; scene: Scene; feeling?: string | null }
  | { type: 'RESTORE'; scene: Scene; feeling: string | null }
  | { type: 'RESTART' };

export const initialState: State = { scene: 'question', answer: null, revised: null, feeling: null, fromJourney: false };

const clean = (text: string | null) => {
  const t = text?.trim() ?? '';
  return t === '' ? null : t;
};

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'ANSWER':
      return { ...state, scene: 'pause', answer: clean(action.answer) };
    case 'REVISE':
      return { ...state, scene: 'god-is', revised: clean(action.answer), fromJourney: true };
    case 'NEXT': {
      const i = ORDER.indexOf(state.scene);
      // Late events from a timed scene must never restart a branch.
      if (i === -1 || i === ORDER.length - 1) return state;
      return { ...state, scene: ORDER[i + 1] };
    }
    case 'GO':
      return {
        ...state,
        scene: action.scene,
        feeling: action.feeling === undefined ? state.feeling : action.feeling,
        fromJourney: false,
      };
    case 'RESTORE':
      return { ...state, scene: action.scene, feeling: action.feeling, fromJourney: false };
    case 'RESTART':
      return initialState;
  }
}

/** Screens reached from Home, where the back button steps between screens. */
export const BRANCH: Scene[] = [
  'god-is',
  'hard-time',
  'feeling',
  'feeling-verse',
  'feeling-people',
  'stories',
  'plans',
  'verses',
];

/** The journey's screens, for the top bar's "Journey". */
export const JOURNEY: Scene[] = ORDER.filter((s) => s !== 'home');

/** The Help screens (struggling, with God or with life): short pages with a lighter fade between them. */
export const QUICK: Scene[] = ['hard-time', 'feeling', 'feeling-verse', 'feeling-people', 'stories', 'plans'];

/** Where "Back" goes when there's no earlier screen to return to (a bookmark, say). */
export function parentOf(scene: Scene): Scene {
  switch (scene) {
    case 'feeling-verse':
    case 'feeling-people':
      return 'feeling';
    case 'feeling':
    case 'stories':
    case 'plans':
      return 'hard-time';
    default:
      return 'home';
  }
}
