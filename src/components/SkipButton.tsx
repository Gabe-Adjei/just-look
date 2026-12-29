import type { Ref } from 'react';
import content from '../content';

type Props = {
  onSkip: () => void;
  label?: string;
  ref?: Ref<HTMLButtonElement>;
};

/** Keep custom skip actions distinct from the journey's Next button. */
export default function SkipButton({ onSkip, label, ref }: Props) {
  return (
    <button ref={ref} type="button" className={label == null ? 'skip advance-button' : 'skip'} onClick={onSkip}>
      {label ?? content.common.next}
    </button>
  );
}
