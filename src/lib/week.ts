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

/**
 * Move to another day of the week on the same history entry, remembering it
 * there too, so back and forward return to the day they were last on.
 */
export function setHash(hash: string) {
  const state = history.state?.jl ? { ...history.state, week: hash } : history.state;
  history.replaceState(state, '', `${window.location.pathname}${window.location.search}${hash}`);
}
