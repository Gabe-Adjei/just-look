import content from '../content';
import type { useTouchGate } from '../hooks/useTouchGate';

type Props = {
  gate: ReturnType<typeof useTouchGate>;
};

/**
 * On a touch screen, once the scene is woken: a "Done" that lets the page
 * scroll again. (Its "tap to begin" sits under the scene's instruction; see
 * SceneHint.) For fingers only, so it stays out of the way of keyboards and
 * screen readers.
 */
export default function TouchGate({ gate }: Props) {
  return gate.active ? (
    <button type="button" className="gate-done fade-in" onClick={gate.release}>
      {content.common.done}
    </button>
  ) : null;
}
