import { useEffect, useState, type RefObject } from 'react';
import { focusQuietly } from '../../lib/focus';

const INPUT_DELAY_MS = 1800;

/** Both questions give the title a moment before revealing the answer field. */
export function useAnswerField(ref: RefObject<HTMLInputElement | HTMLTextAreaElement | null>) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), INPUT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const field = ref.current;
    if (!shown || !field || !focusQuietly(field)) return;
    field.setSelectionRange(field.value.length, field.value.length);
  }, [ref, shown]);

  return shown;
}
