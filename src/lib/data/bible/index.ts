// Checking a Bible reference someone typed, and getting its words.
//
// Everything is checked against the World English Bible, shipped with the
// site (books.json and text/, made by scripts/build-bible.mjs). Nothing is
// looked up on another server, so no one learns what verse anyone chose.
//
//   checkReference('jn 3 16')  -> { kind: 'ok', label: 'John 3:16', ... }
//   checkReference('Psalm 151:1') -> { kind: 'no-chapter', ... }
//   wordsFor(ref)              -> the verse's words (loads that book's text)

import books from './books.json' with { type: 'json' };

/** A book's names. The first is how it's written; the rest are what people might type. */
const NAMES: Record<string, string[]> = {
  GEN: ['Genesis', 'gen', 'ge', 'gn'],
  EXO: ['Exodus', 'exod', 'exo', 'ex'],
  LEV: ['Leviticus', 'lev', 'le', 'lv'],
  NUM: ['Numbers', 'num', 'nu', 'nm', 'nb'],
  DEU: ['Deuteronomy', 'deut', 'deu', 'dt', 'de'],
  JOS: ['Joshua', 'josh', 'jos', 'jsh'],
  JDG: ['Judges', 'judg', 'jdg', 'jg', 'jdgs'],
  RUT: ['Ruth', 'rth', 'ru'],
  '1SA': ['1 Samuel', '1sam', '1sa', '1sm', '1s', 'isamuel', 'firstsamuel'],
  '2SA': ['2 Samuel', '2sam', '2sa', '2sm', '2s', 'iisamuel', 'secondsamuel'],
  '1KI': ['1 Kings', '1kgs', '1ki', '1kg', '1k', 'ikings', 'firstkings'],
  '2KI': ['2 Kings', '2kgs', '2ki', '2kg', '2k', 'iikings', 'secondkings'],
  '1CH': ['1 Chronicles', '1chron', '1chr', '1ch', 'ichronicles', 'firstchronicles'],
  '2CH': ['2 Chronicles', '2chron', '2chr', '2ch', 'iichronicles', 'secondchronicles'],
  EZR: ['Ezra', 'ezr', 'ez'],
  NEH: ['Nehemiah', 'neh', 'ne'],
  EST: ['Esther', 'esth', 'est', 'es'],
  JOB: ['Job', 'jb'],
  PSA: ['Psalms', 'psalm', 'ps', 'psa', 'pss', 'psm', 'pslm'],
  PRO: ['Proverbs', 'prov', 'pro', 'prv', 'pr', 'proverb'],
  ECC: ['Ecclesiastes', 'eccles', 'eccl', 'ecc', 'ec', 'qoheleth'],
  SOL: ['Song of Solomon', 'songofsongs', 'song', 'sos', 'so', 'canticles', 'songs', 'sng'],
  ISA: ['Isaiah', 'isa', 'is'],
  JER: ['Jeremiah', 'jer', 'je', 'jr'],
  LAM: ['Lamentations', 'lam', 'la'],
  EZE: ['Ezekiel', 'ezek', 'eze', 'ezk'],
  DAN: ['Daniel', 'dan', 'da', 'dn'],
  HOS: ['Hosea', 'hos', 'ho'],
  JOE: ['Joel', 'jl'],
  AMO: ['Amos', 'am'],
  OBA: ['Obadiah', 'obad', 'ob'],
  JON: ['Jonah', 'jnh', 'jon'],
  MIC: ['Micah', 'mic', 'mc'],
  NAH: ['Nahum', 'nah', 'na'],
  HAB: ['Habakkuk', 'hab', 'hb'],
  ZEP: ['Zephaniah', 'zeph', 'zep', 'zp'],
  HAG: ['Haggai', 'hag', 'hg'],
  ZEC: ['Zechariah', 'zech', 'zec', 'zc'],
  MAL: ['Malachi', 'mal', 'ml'],
  MAT: ['Matthew', 'matt', 'mat', 'mt'],
  MAR: ['Mark', 'mrk', 'mar', 'mk', 'mr'],
  LUK: ['Luke', 'luk', 'lk'],
  JOH: ['John', 'jhn', 'jn', 'joh'],
  ACT: ['Acts', 'act', 'ac'],
  ROM: ['Romans', 'rom', 'ro', 'rm'],
  '1CO': ['1 Corinthians', '1cor', '1co', 'icorinthians', 'firstcorinthians'],
  '2CO': ['2 Corinthians', '2cor', '2co', 'iicorinthians', 'secondcorinthians'],
  GAL: ['Galatians', 'gal', 'ga'],
  EPH: ['Ephesians', 'eph', 'ephes'],
  PHI: ['Philippians', 'phil', 'php', 'pp'],
  COL: ['Colossians', 'col', 'co'],
  '1TH': ['1 Thessalonians', '1thess', '1thes', '1th', 'ithessalonians', 'firstthessalonians'],
  '2TH': ['2 Thessalonians', '2thess', '2thes', '2th', 'iithessalonians', 'secondthessalonians'],
  '1TI': ['1 Timothy', '1tim', '1ti', 'itimothy', 'firsttimothy'],
  '2TI': ['2 Timothy', '2tim', '2ti', 'iitimothy', 'secondtimothy'],
  TIT: ['Titus', 'tit', 'ti'],
  PHM: ['Philemon', 'philem', 'phm', 'pm'],
  HEB: ['Hebrews', 'heb'],
  JAM: ['James', 'jas', 'jm', 'jam'],
  '1PE': ['1 Peter', '1pet', '1pe', '1pt', '1p', 'ipeter', 'firstpeter'],
  '2PE': ['2 Peter', '2pet', '2pe', '2pt', '2p', 'iipeter', 'secondpeter'],
  '1JO': ['1 John', '1jn', '1jhn', '1jo', '1j', 'ijohn', 'firstjohn'],
  '2JO': ['2 John', '2jn', '2jhn', '2jo', '2j', 'iijohn', 'secondjohn'],
  '3JO': ['3 John', '3jn', '3jhn', '3jo', '3j', 'iiijohn', 'thirdjohn'],
  JUD: ['Jude', 'jud', 'jd'],
  REV: ['Revelation', 'rev', 're', 'revelations', 'apocalypse'],
  TOB: ['Tobit', 'tob', 'tb'],
  JDT: ['Judith', 'jdt', 'jdth'],
  WIS: ['Wisdom', 'wisdomofsolomon', 'wis', 'ws'],
  SIR: ['Sirach', 'sir', 'ecclesiasticus', 'ecclus'],
  BAR: ['Baruch', 'bar'],
  '1MA': ['1 Maccabees', '1macc', '1mac', '1ma', 'imaccabees', 'firstmaccabees'],
  '2MA': ['2 Maccabees', '2macc', '2mac', '2ma', 'iimaccabees', 'secondmaccabees'],
};

type Book = { code: string; name: string; verses: number[] };
const BOOKS: Book[] = books.map((b) => ({ ...b, name: NAMES[b.code][0] }));

/** How a book is written in a reference: "Psalm 23:1", not "Psalms 23:1". */
const refName = (b: Book) => (b.code === 'PSA' ? 'Psalm' : b.name);

/** Lowercase, no spaces or dots, so "1 Sam." and "1sam" match. */
const squash = (s: string) => s.toLowerCase().replace(/[\s.]/g, '');

const ALIASES = new Map<string, Book>();
for (const b of BOOKS) for (const n of NAMES[b.code]) ALIASES.set(squash(n), b);

/** How many single-letter edits turn a into b (swaps of neighbours count as one). */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** The book they meant: an exact name or abbreviation, then the start of a name, then the closest spelling. */
function findBook(typed: string): Book | null {
  // "I Samuel", "Second Kings", "3rd John" -> 1, 2, 3. Roman numerals only
  // count before a space, so "Isaiah" stays Isaiah.
  const t = squash(
    typed
      .trim()
      .replace(/^(iii|third|3rd)\s*(?=[a-z])/i, (m) => (/^iii$/i.test(m.trim()) && !/\s$/.test(m) ? m : '3 '))
      .replace(/^(ii|second|2nd)\s*(?=[a-z])/i, (m) => (/^ii$/i.test(m.trim()) && !/\s$/.test(m) ? m : '2 '))
      .replace(/^(i|first|1st)\s*(?=[a-z])/i, (m) => (/^i$/i.test(m.trim()) && !/\s$/.test(m) ? m : '1 ')),
  );
  if (!t) return null;
  const exact = ALIASES.get(t);
  if (exact) return exact;
  if (t.length >= 3) {
    const start = BOOKS.find((b) => squash(b.name).startsWith(t));
    if (start) return start;
  }
  if (t.length < 4) return null;
  // a typo: the closest name, if it's close enough for its length
  let best: Book | null = null;
  let bestD = Infinity;
  for (const b of BOOKS)
    for (const n of NAMES[b.code]) {
      const s = squash(n);
      if (s.length < 4) continue;
      const dist = distance(t, s);
      if (dist < bestD) [best, bestD] = [b, dist];
    }
  return bestD <= (t.length >= 5 ? 2 : 1) ? best : null;
}

/** A verse, or a run of verses in one chapter. */
export type Reference = { code: string; chapter: number; from: number; to: number; label: string };

export type Check =
  | { kind: 'empty' }
  /** Not a book of the Bible, or not one we could recognise. */
  | { kind: 'no-book' }
  /** They wrote a book (and maybe a chapter) but no verse. */
  | { kind: 'need-verse'; example: string }
  | { kind: 'no-chapter'; book: string; chapters: number }
  | { kind: 'no-verse'; label: string; verses: number }
  /** The number exists, but the WEB has no text for it (e.g. Acts 8:37). */
  | { kind: 'no-text'; label: string }
  | { kind: 'too-many'; label: string }
  | { kind: 'ok'; ref: Reference };

/** The most verses one share can hold. */
const MAX_VERSES = 6;

// "1 John 4:8", "jn 3 16", "Psalm 23:1-3", "Ps. 23.1", "Jude 3"
const PATTERN = /^\s*((?:[123]|i{1,3}|first|second|third|1st|2nd|3rd)?\s*[a-z][a-z.\s]*?)\s*(\d+)?(?:\s*[:.,\s]\s*(\d+)(?:\s*[-–—]\s*(\d+))?)?\s*$/i;

/**
 * The ways people write a reference that the pattern doesn't expect:
 * "john chapter 3 verse 16", "jn 3 vs 16", "Romans 8;28", "John 3:16."
 */
function tidyReference(input: string): string {
  return input
    .replace(/[’']/g, '')
    // only after a book's name, so "2 ch 7:14" stays 2 Chronicles
    .replace(/(?<=[a-z.]\s+)(?:chapter|chap|ch)\.?\s*(?=\d)/gi, '')
    .replace(/(\d)\s*(?:verses?|vv?|vs)\.?\s*(?=\d)/gi, '$1:')
    .replace(/;/g, ':')
    .replace(/[\s.,!?]+$/, '');
}

/** What a typed reference points to, or why it doesn't point to a real verse. */
export function checkReference(input: string): Check {
  if (!input.trim()) return { kind: 'empty' };
  const m = PATTERN.exec(tidyReference(input));
  if (!m) return { kind: 'no-book' };
  const book = findBook(m[1]);
  if (!book) return { kind: 'no-book' };

  let chapter = m[2] ? Number(m[2]) : null;
  let from = m[3] ? Number(m[3]) : null;
  let to = m[4] ? Number(m[4]) : from;
  // one-chapter books are quoted by verse alone: "Jude 3" is Jude 1:3
  if (book.verses.length === 1 && chapter !== null && from === null) {
    [chapter, from, to] = [1, chapter, chapter];
  }
  if (chapter !== null && (chapter < 1 || chapter > book.verses.length)) {
    return { kind: 'no-chapter', book: book.name, chapters: book.verses.length };
  }
  if (chapter === null || from === null || to === null) {
    return { kind: 'need-verse', example: `${refName(book)} ${chapter ?? 1}:1` };
  }
  const count = book.verses[chapter - 1];
  const label = `${refName(book)} ${chapter}:${from}${to !== from ? `–${to}` : ''}`;
  if (from < 1 || to > count || to < from) return { kind: 'no-verse', label: `${refName(book)} ${chapter}`, verses: count };
  if (to - from + 1 > MAX_VERSES) return { kind: 'too-many', label };
  return { kind: 'ok', ref: { code: book.code, chapter, from, to, label } };
}

// Each book's words are loaded only when someone looks one up.
// (Vite turns this into one small file per book.)
const bookText = () => import.meta.glob<string[][]>('./text/*.json', { import: 'default' });
const loaded = new Map<string, Promise<string[][]>>();

/** The verse's words in the World English Bible, or null if it has no text there. */
export async function wordsFor(ref: Reference): Promise<string | null> {
  if (!loaded.has(ref.code)) loaded.set(ref.code, bookText()[`./text/${ref.code}.json`]());
  const chapters = await loaded.get(ref.code)!;
  const verses = chapters[ref.chapter - 1].slice(ref.from - 1, ref.to);
  if (verses.some((v) => !v)) return null;
  return verses.join(' ');
}

// ---------------------------------------------------------------------------
// Do the words they typed belong to this verse? They may know it in another
// translation (KJV, NIV...), so this doesn't ask for the WEB wording, only
// that most of their words are found in the verse. Made-up words aren't.

const COMMON = new Set(
  'the and that for but not you your his her him its our they them this with have has had was were are will shall all who whom which what from into unto upon then than there their when also may let out one'.split(' '),
);

/** Only the emptiest words, for searching: "with", "not" and "you" help find a verse. */
const FILLER = new Set('the and that for but this then than'.split(' '));

/**
 * The meaningful words, roughly stemmed, so "believeth" and "believes" match,
 * and "don't" counts as "not".
 */
function keyWords(text: string, skip: Set<string> = COMMON): Set<string> {
  const words =
    text
      .toLowerCase()
      .replace(/[’']/g, '')
      .replace(/\b(dont|doesnt|didnt|wont|cant|isnt|arent|wasnt|shouldnt|wouldnt|couldnt)\b/g, '$1 not')
      // the WEB says "Yahweh" where most translations say "the Lord"
      .replace(/\b(yahweh|jehovah)\b/g, 'lord')
      .match(/[a-z]+/g) ?? [];
  return new Set(
    words
      .filter((w) => w.length > 2 && !skip.has(w))
      .map((w) => w.replace(/(eth|est|ing|ed|es|s)$/, '').slice(0, 7)),
  );
}

/** True when most of what they typed is found in the verse's words. */
export function wordsMatch(typed: string, verse: string): boolean {
  const mine = keyWords(typed);
  if (mine.size === 0) return false;
  const real = keyWords(verse);
  let found = 0;
  for (const w of mine) if (real.has(w)) found++;
  return found / mine.size >= 0.5;
}

// ---------------------------------------------------------------------------
// Finding a verse from the words someone remembers: "you may not know what
// I'm doing now but later you will understand" -> John 13:7.
//
// The first search loads every book (about 1.3 MB over the network, once),
// then compares their meaningful words with every verse's. Typos are
// forgiven: a word that isn't in the Bible at all ("shephard", "beleive")
// also matches the Bible's words a letter or two away from it.

type Indexed = { code: string; chapter: number; verse: number; words: string; keys: Set<string> };
let index: Promise<Indexed[]> | null = null;
/** Every meaningful word in the Bible, for spotting typos. Filled in with the index. */
const vocabulary = new Set<string>();

function buildIndex(): Promise<Indexed[]> {
  index ??= (async () => {
    const files = bookText();
    const all: Indexed[] = [];
    for (const b of BOOKS) {
      const chapters = await (loaded.get(b.code) ?? files[`./text/${b.code}.json`]());
      loaded.set(b.code, Promise.resolve(chapters));
      chapters.forEach((verses, c) =>
        verses.forEach((words, v) => {
          if (!words) return;
          const keys = keyWords(words, FILLER);
          for (const k of keys) vocabulary.add(k);
          all.push({ code: b.code, chapter: c + 1, verse: v + 1, words, keys });
        }),
      );
    }
    return all;
  })();
  // if it fails (offline), let the next search try again
  index.catch(() => (index = null));
  return index;
}

export type Found = { ref: Reference; words: string };

/** True when there are enough meaningful words to search for a verse by them. */
export const canSearch = (remembered: string) => keyWords(remembered, FILLER).size >= 2;

/** Start loading the Bible for searching, before they've finished typing. */
export function prepareSearch(): void {
  void buildIndex().catch(() => {});
}

/** A misspelt word counts for a little less than one spelt right. */
const TYPO_WEIGHT = 0.8;

/** How many wrong letters to forgive in a word this long: none in short words, where a typo is another word. */
const slack = (length: number) => (length >= 6 ? 2 : length >= 4 ? 1 : 0);

/**
 * For each word they typed, the Bible's words it could mean, with how much
 * each counts. A word the Bible uses means only itself; any other word may
 * be a typo of a close one.
 */
function meanings(mine: Set<string>): Map<string, number>[] {
  return [...mine].map((w) => {
    const options = new Map([[w, 1]]);
    const s = slack(w.length);
    if (vocabulary.has(w) || s === 0) return options;
    for (const v of vocabulary) {
      if (Math.abs(v.length - w.length) <= s && distance(w, v) <= s) options.set(v, TYPO_WEIGHT);
    }
    return options;
  });
}

/** The verses that best fit the words someone remembers, best first. Needs at least two meaningful words. */
export async function findVerses(remembered: string, limit = 3): Promise<Found[]> {
  const mine = keyWords(remembered, FILLER);
  if (mine.size < 2) return [];
  const all = await buildIndex();
  const typed = meanings(mine);
  const scored: { item: Indexed; score: number; tight: number }[] = [];
  for (const item of all) {
    let found = 0;
    for (const options of typed) {
      let best = 0;
      for (const [w, weight] of options) if (weight > best && item.keys.has(w)) best = weight;
      found += best;
    }
    const score = found / mine.size;
    // most of what they remember must be in the verse
    if (score >= 0.6) scored.push({ item, score, tight: found / item.keys.size });
  }
  // the best fit first; between equals, the verse with fewest other words
  scored.sort((a, b) => b.score - a.score || b.tight - a.tight);
  return scored.slice(0, limit).map(({ item }) => {
    const book = BOOKS.find((b) => b.code === item.code)!;
    const label = `${refName(book)} ${item.chapter}:${item.verse}`;
    return { ref: { code: item.code, chapter: item.chapter, from: item.verse, to: item.verse, label }, words: item.words };
  });
}
