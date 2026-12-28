import type { Ref } from 'react';
import content from '../content';

type Props = {
  onSkip: () => void;
  label?: string;
  ref?: Ref<HTMLButtonElement>;
};

/**
 * Quiet button pinned to the bottom corner: "Next →" unless given another label.
 * Every journey screen shows one until its own Continue appears, so no one is
 * ever stuck on a screen they can't work out.
 */
export default function SkipButton({ onSkip, label, ref }: Props) {
  return (
    <button ref={ref} type="button" className="skip" onClick={onSkip}>
      {label ?? (
        <>
          {content.common.next} <span aria-hidden="true">→</span>
        </>
      )}
    </button>
  );
}
