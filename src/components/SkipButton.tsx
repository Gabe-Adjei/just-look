import type { Ref } from 'react';
import content from '../content';

type Props = {
  onSkip: () => void;
  label?: string;
  ref?: Ref<HTMLButtonElement>;
};

/** Quiet text button pinned to the bottom corner. Every scene uses it. */
export default function SkipButton({ onSkip, label = content.common.skip, ref }: Props) {
  return (
    <button ref={ref} type="button" className="skip" onClick={onSkip}>
      {label}
    </button>
  );
}
