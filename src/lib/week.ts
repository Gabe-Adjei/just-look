/**
 * Where someone is in a reading week lives only in the address, like
 * #week/anxious/3, so a bookmark brings them back to the same day. Nothing is
 * stored anywhere, and the part after # is never sent to a server.
 */
export const WEEK_HASH = '#week';

export function weekHash(planId?: string, day?: number) {
  if (!planId) return WEEK_HASH;
  return `${WEEK_HASH}/${planId}${day ? `/${day}` : ''}`;
}

/** The current address's #week part, or '' when it has none. */
export function currentWeekHash(hash = window.location.hash) {
  return hash === WEEK_HASH || hash.startsWith(`${WEEK_HASH}/`) ? hash : '';
}

/** Malformed or out-of-range days open the first reading. */
export function readWeek(hash: string) {
  const [, id, day] = currentWeekHash(hash).split('/');
  return { id, day: /^[1-7]$/.test(day) ? Number(day) : 1 };
}

/**
 * Put a reading week in the address (or take it out, with '') on the current
 * history entry. The journey above keeps its own place in that entry, so this
 * never adds a step to the back button.
 */
export function setHash(hash: string) {
  history.replaceState(history.state, '', `${window.location.pathname}${window.location.search}${hash}`);
}
