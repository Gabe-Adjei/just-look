import content from '../content';
import type { useTouchGate } from '../hooks/useTouchGate';

type Props = {
  gate: ReturnType<typeof useTouchGate>;
  /** What tapping will do, such as "tap to start painting". */
  prompt: string;
};

/**
 * On a touch screen: a quiet "tap to start" until the scene is woken, then a
 * "Done" that lets the page scroll again. Both are for fingers only, so they
 * stay out of the way of keyboards and screen readers.
 */
export default function TouchGate({ gate, prompt }: Props) {
  return (
    <>
      {gate.waiting && (
        <div className="gate-prompt" aria-hidden="true">
          <span className="gate-prompt-text">{prompt}</span>
        </div>
      )}
      {gate.active && (
        <button type="button" className="gate-done fade-in" onClick={gate.release}>
          {content.common.done}
        </button>
      )}
    </>
  );
}
