// A tiny state machine for the whole site.
// Answers live only in this memory: never stored, sent or logged.

export type Scene =
  | 'question'
  | 'pause'
  | 'sky'
  | 'tree'
  | 'sunrise'
  | 'question-again'
  | 'choice'
  | 'god-is'
  | 'hard-time'
  | 'plans'
  | 'feeling'
  | 'feeling-verse'
  | 'feeling-people'
  | 'stories'
  | 'sit';

/** The default path through the site. Branches after 'choice' use GO. */
const ORDER: Scene[] = ['question', 'pause', 'sky', 'tree', 'sunrise', 'question-again', 'choice'];

export type State = {
  scene: Scene;
  /** Their first answer. null means "I'm not sure" (or nothing typed). */
  answer: string | null;
  /** What they left it as when asked again. */
  revised: string | null;
  /** The feeling they picked on the hard-time page, if any. */
  feeling: string | null;
};

export type Action =
  | { type: 'ANSWER'; answer: string | null }
  | { type: 'REVISE'; answer: string | null }
  | { type: 'NEXT' }
  | { type: 'GO'; scene: Scene; feeling?: string | null }
  | { type: 'RESTORE'; scene: Scene; feeling: string | null }
  | { type: 'RESTART' };

export const initialState: State = { scene: 'question', answer: null, revised: null, feeling: null };

const clean = (text: string | null) => {
  const t = text?.trim() ?? '';
  return t === '' ? null : t;
};

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'ANSWER':
      return { ...state, scene: 'pause', answer: clean(action.answer) };
    case 'REVISE':
      return { ...state, scene: 'choice', revised: clean(action.answer) };
    case 'NEXT': {
      const i = ORDER.indexOf(state.scene);
      const next = ORDER[Math.min(i + 1, ORDER.length - 1)];
      return { ...state, scene: next };
    }
    case 'GO':
      return {
        ...state,
        scene: action.scene,
        feeling: action.feeling === undefined ? state.feeling : action.feeling,
      };
    case 'RESTORE':
      return { ...state, scene: action.scene, feeling: action.feeling };
    case 'RESTART':
      return initialState;
  }
}

/** Screens after the choice, where the back button steps between screens. */
export const BRANCH: Scene[] = [
  'god-is',
  'hard-time',
  'sit',
  'plans',
  'feeling',
  'feeling-verse',
  'feeling-people',
  'stories',
];

/** The hard-time screens: short pages with a lighter fade between them. */
export const QUICK: Scene[] = ['hard-time', 'plans', 'feeling', 'feeling-verse', 'feeling-people', 'stories'];

/** Where "Back" goes when there's no earlier screen to return to (a bookmark, say). */
export function parentOf(scene: Scene, feeling: string | null): Scene {
  switch (scene) {
    case 'feeling-verse':
    case 'feeling-people':
      return 'feeling';
    case 'feeling':
    case 'stories':
      return 'hard-time';
    case 'plans':
      return feeling ? 'feeling' : 'hard-time';
    default:
      return 'choice';
  }
}
