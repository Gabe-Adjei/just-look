import { useEffect, useState } from 'react';

/** How long a wall's title holds alone before it fades and the posts rise in its place (ms). */
const TITLE_MS = 1800;

/** False while the title shows alone; true once it's fading and the rest should come. */
export function useTitleFirst(): boolean {
  const [showing, setShowing] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setShowing(true), TITLE_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return showing;
}
