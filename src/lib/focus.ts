/** The id of the reading-plans section that sits below the journey. */
export const PLANS_ID = 'reading-plans';

/** True when something inside the reading-plans section has focus. */
export function busyInPlans(): boolean {
  return !!document.activeElement?.closest(`#${PLANS_ID}`);
}

/**
 * Move focus to something in the journey at the top of the page, unless the
 * person is busy in the reading plans below or has scrolled the journey out of
 * view. A timed scene changing on its own should never pull them back up.
 */
export function focusQuietly(el: HTMLElement | null | undefined): boolean {
  if (!el || busyInPlans()) return false;
  const journey = el.closest('.journey');
  if (journey && journey.getBoundingClientRect().bottom <= 0) return false;
  el.focus({ preventScroll: true });
  return true;
}
