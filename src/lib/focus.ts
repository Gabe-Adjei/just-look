/**
 * Move focus to something on the screen (usually its title) without scrolling,
 * so keyboards and screen readers start there. Skipped if the screen has been
 * scrolled out of view: a timed scene changing on its own never pulls them back.
 */
export function focusQuietly(el: HTMLElement | null | undefined): boolean {
  if (!el) return false;
  const journey = el.closest('.journey');
  if (journey && journey.getBoundingClientRect().bottom <= 0) return false;
  el.focus({ preventScroll: true });
  return true;
}
