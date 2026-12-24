// The shared walls: answers to "Who is God?" and favorite verses that visitors
// choose to share. This is the only part of the site that talks to a server,
// and only when someone shares or opens a wall.
//
// The database (Supabase) only lets visitors add new posts and read approved
// ones. Every post waits, hidden, until it is approved in the Supabase
// dashboard. Nothing else is ever sent: no names, no accounts, no tracking.
//
// Each visitor has one answer and one verse. The first time they share, their
// browser keeps a random key (lib/key.ts) so they can change or take down
// their posts later; the database stores only a hash of it (see the bottom of
// this file and supabase/one-each.sql).

import type { SupabaseClient } from '@supabase/supabase-js';
import { respond } from './feelings';
import { ensureKey, forgetKey, readKey } from './key';

const DB_URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** False when .env.local is missing: the walls stay hidden and nothing is sent. */
export const dbConfigured = Boolean(DB_URL && KEY);

/** Longest post of each kind. Keep in step with the checks on the database tables. */
export const LIMITS = { answer: 1000, reference: 40, verse: 600 } as const;

export type SharedAnswer = { id: number; answer: string; created_at: string };
export type SharedVerse = { id: number; reference: string; verse: string; created_at: string };

/**
 * What happened when someone tried to share.
 * - shared: saved, and waiting for approval before anyone sees it
 * - crisis: their words suggest they may not be safe, so it wasn't posted; show help instead
 * - empty / too-long: nothing was sent
 * - offline: the site has no database set up
 * - error: the database couldn't be reached, or said no
 */
export type ShareResult = 'shared' | 'crisis' | 'empty' | 'too-long' | 'offline' | 'error';

// The library is only downloaded the first time a wall is used, so the rest
// of the site stays as light as it was.
let client: Promise<SupabaseClient> | null = null;
function db(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(DB_URL!, KEY!, {
      // No sign-in, so nothing to remember: keep the library from storing anything in the browser.
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }),
  );
  return client;
}

/** Words that suggest someone may not be safe. Those are never posted. */
export const isCrisis = (text: string) => respond(text)?.kind === 'crisis';

function report(error: unknown) {
  if (import.meta.env.DEV) console.error('[just-look database]', error);
}

/** Check a post, then add it to a table (waiting for approval). */
async function share(table: string, row: Record<string, string>, limits: Record<string, number>): Promise<ShareResult> {
  const values = Object.values(row);
  if (values.some((v) => !v)) return 'empty';
  if (Object.entries(row).some(([k, v]) => v.length > limits[k])) return 'too-long';
  // Words that suggest someone may not be safe are never posted: they get help instead.
  if (values.some(isCrisis)) return 'crisis';
  if (!dbConfigured) return 'offline';
  // One post of each kind per visitor: with their key, a new one replaces the old.
  const keyed = await shareWithKey(table, row);
  if (keyed !== 'unavailable') return keyed;
  try {
    // No .select() after the insert: visitors can't read unapproved posts, even their own.
    const { error } = await (await db()).from(table).insert(row);
    if (error) report(error);
    return error ? 'error' : 'shared';
  } catch (e) {
    report(e);
    return 'error';
  }
}

/** Read the newest approved posts from a table. Null means it couldn't be reached. */
async function list<T>(table: string, columns: string, limit: number): Promise<T[] | null> {
  if (!dbConfigured) return null;
  try {
    const { data, error } = await (await db())
      .from(table)
      .select(columns)
      .eq('approved', true) // the database only shows these anyway; asking keeps it clear
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) report(error);
    return error ? null : (data as T[]);
  } catch (e) {
    report(e);
    return null;
  }
}

/** Share an answer to "Who is God?". Only call this when the person has chosen to share it. */
export function shareAnswer(answer: string): Promise<ShareResult> {
  return share('god_answers', { answer: answer.trim() }, LIMITS);
}

/** The newest approved answers, newest first. */
export function listAnswers(limit = 100): Promise<SharedAnswer[] | null> {
  return list<SharedAnswer>('god_answers', 'id, answer, created_at', limit);
}

/** Share a favorite verse, such as "Psalm 23:1" and its words. */
export function shareVerse(reference: string, verse: string): Promise<ShareResult> {
  return share('favorite_verses', { reference: reference.trim(), verse: verse.trim() }, LIMITS);
}

/** The newest approved favorite verses, newest first. */
export function listVerses(limit = 100): Promise<SharedVerse[] | null> {
  return list<SharedVerse>('favorite_verses', 'id, reference, verse, created_at', limit);
}

// The wall of answers opens after the pause. Loading starts as soon as they
// answer, so it's usually ready by the time they get there.
let early: Promise<SharedAnswer[] | null> | null = null;

/** Start loading the wall now, while the pause plays. */
export function prefetchAnswers(): void {
  if (dbConfigured) early ??= listAnswers();
}

/** The wall's answers: the early load if there is one (used once), otherwise a fresh one. */
export function takeAnswers(): Promise<SharedAnswer[] | null> {
  const answers = early ?? listAnswers();
  early = null;
  return answers;
}

// ---------------------------------------------------------------------------
// One answer and one verse per visitor, which they can change or take down.
//
// Their browser keeps a key (lib/key.ts), made the first time they share. The
// database functions in supabase/one-each.sql use it to find their posts;
// they store only a hash of it. Until that SQL has been run, the functions
// don't exist (Supabase answers PGRST202), and sharing falls back to the
// plain insert above, with no replacing.

/** null until we know; false once we've found the database doesn't have the functions. */
let keysWork: boolean | null = null;

const MISSING = 'PGRST202';

export type MyAnswer = { id: number; answer: string; approved: boolean };
export type MyVerse = { id: number; reference: string; verse: string; approved: boolean };
export type MyPosts = { answer: MyAnswer | null; verse: MyVerse | null };

/** Share through the key functions; 'unavailable' means use the plain insert instead. */
async function shareWithKey(table: string, row: Record<string, string>): Promise<ShareResult | 'unavailable'> {
  if (keysWork === false) return 'unavailable';
  const hadKey = readKey() !== null;
  const args =
    table === 'god_answers'
      ? { fn: 'share_my_answer', params: { p_token: ensureKey(), p_answer: row.answer } }
      : { fn: 'share_my_verse', params: { p_token: ensureKey(), p_reference: row.reference, p_verse: row.verse } };
  try {
    const { error } = await (await db()).rpc(args.fn, args.params);
    if (!error) {
      keysWork = true;
      return 'shared';
    }
    if (error.code === MISSING) {
      keysWork = false;
      if (!hadKey) forgetKey(); // no use for a key the database can't read
      return 'unavailable';
    }
    report(error);
    return 'error';
  } catch (e) {
    report(e);
    return 'error';
  }
}

/** Their answer and verse, if they've shared any. null if there's no key, no database, or it can't say. */
export async function myPosts(): Promise<MyPosts | null> {
  const key = readKey();
  if (!dbConfigured || !key || keysWork === false) return null;
  try {
    const { data, error } = await (await db()).rpc('my_posts', { p_token: key });
    if (error) {
      if (error.code === MISSING) keysWork = false;
      else report(error);
      return null;
    }
    keysWork = true;
    return data as MyPosts;
  } catch (e) {
    report(e);
    return null;
  }
}

/** Take their answer or verse down. True if it worked. */
export async function removeMine(kind: 'answer' | 'verse'): Promise<boolean> {
  const key = readKey();
  if (!dbConfigured || !key) return false;
  try {
    const { error } = await (await db()).rpc('remove_my_post', { p_token: key, p_kind: kind });
    if (error) report(error);
    return !error;
  } catch (e) {
    report(e);
    return false;
  }
}
