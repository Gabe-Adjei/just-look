// The shared walls: answers to "Who is God?" and favorite verses that visitors
// choose to share. This is the only part of the site that talks to a server,
// and only when someone shares or opens a wall.
//
// The database (Supabase) only lets visitors add new posts and read approved
// ones. Every post waits, hidden, until it is approved in the Supabase
// dashboard. Nothing else is ever sent: no names, no accounts, no tracking.

import type { SupabaseClient } from '@supabase/supabase-js';
import { respond } from './feelings';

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
