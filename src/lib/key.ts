// The visitor's key: how the site knows an answer or verse on the walls is
// theirs when they come back, like a cookie. It stays in this browser and is
// only sent to the database's "your posts" functions (supabase/one-each.sql),
// which keep a hash of it, never the key.
//
// It's made the first time they share something, and never just for
// visiting. Clearing the browser's site data forgets it: their posts stay up,
// but they can no longer change them from this browser.

const STORAGE = 'just-look:key';

export function readKey(): string | null {
  try {
    return localStorage.getItem(STORAGE);
  } catch {
    return null; // storage blocked: they can still share, just not come back to it
  }
}

/** Their key, made the first time they share. */
export function ensureKey(): string {
  const existing = readKey();
  if (existing) return existing;
  // 32 random bytes as hex: far too long to guess
  const key = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem(STORAGE, key);
  } catch {
    // storage blocked: the key lasts until the page closes
  }
  return key;
}

export function forgetKey(): void {
  try {
    localStorage.removeItem(STORAGE);
  } catch {
    // nothing to forget
  }
}
