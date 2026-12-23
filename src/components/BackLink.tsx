import { useEffect, useRef } from 'react';
import { busyInPlans } from '../lib/focus';

type Props = { label: string; onBack: () => void };

/** A quiet "← somewhere" at the top of a screen. Escape does the same. */
export default function BackLink({ label, onBack }: Props) {
  const back = useRef(onBack);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    back.current = onBack;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // a screen that's fading out is inert; only the arriving one answers.
      // Escape in the reading plans below belongs to them, not to this screen.
      if (e.key !== 'Escape' || e.defaultPrevented || button.current?.closest('[inert]') || busyInPlans()) return;
      e.preventDefault();
      back.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <button ref={button} type="button" className="quiet-link back-link" onClick={onBack}>
      <span aria-hidden="true">← </span>
      {label}
    </button>
  );
}
