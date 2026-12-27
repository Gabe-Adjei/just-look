// Turns the World English Bible from eBible.org into the files the site uses
// to check verses and fill in their words (src/lib/data/bible/).
//
// The WEB is public domain. Never edit the generated files by hand: to update
// the text, download it again and rerun this.
//
//   1. Download https://ebible.org/Scriptures/eng-web_vpl.zip and unzip it.
//   2. npm run bible -- path/to/eng-web_vpl.txt
//
// Writes:
//   src/lib/data/bible/books.json      every book's code, and how many verses each chapter has
//   src/lib/data/bible/text/<CODE>.json one file per book: [chapter][verse] -> words
//                                  ("" where the WEB has no text for that number)

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

// The books the site knows, in Bible order, by eBible's codes: the 66 books,
// then the deuterocanonical books many Catholic and Orthodox readers know.
const BOOKS = [
  'GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA', '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH',
  'EST', 'JOB', 'PSA', 'PRO', 'ECC', 'SOL', 'ISA', 'JER', 'LAM', 'EZE', 'DAN', 'HOS', 'JOE', 'AMO', 'OBA', 'JON',
  'MIC', 'NAH', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL',
  'MAT', 'MAR', 'LUK', 'JOH', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHI', 'COL', '1TH', '2TH', '1TI', '2TI',
  'TIT', 'PHM', 'HEB', 'JAM', '1PE', '2PE', '1JO', '2JO', '3JO', 'JUD', 'REV',
  'TOB', 'JDT', 'WIS', 'SIR', 'BAR', '1MA', '2MA',
];

const file = process.argv[2];
if (!file) {
  console.error('Usage: node scripts/build-bible.mjs path/to/eng-web_vpl.txt');
  process.exit(1);
}

/** code -> chapters -> verses (1-based numbers stored at index - 1) */
const text = new Map(BOOKS.map((b) => [b, []]));
for (const line of readFileSync(file, 'utf8').split('\n')) {
  const m = /^([0-9A-Z]{3}) (\d+):(\d+) ?(.*)$/.exec(line);
  if (!m || !text.has(m[1])) continue;
  const chapters = text.get(m[1]);
  const c = Number(m[2]) - 1;
  const v = Number(m[3]) - 1;
  chapters[c] ??= [];
  chapters[c][v] = m[4].trim();
}

const out = new URL('../src/lib/data/bible/', import.meta.url);
mkdirSync(new URL('text/', out), { recursive: true });
const books = [];
for (const code of BOOKS) {
  const chapters = text.get(code).map((verses) => Array.from(verses ?? [], (v) => v ?? ''));
  if (!chapters.length) throw new Error(`No text found for ${code}`);
  books.push({ code, verses: chapters.map((c) => c.length) });
  writeFileSync(new URL(`text/${code}.json`, out), JSON.stringify(chapters));
}
writeFileSync(new URL('books.json', out), JSON.stringify(books));
const total = books.reduce((n, b) => n + b.verses.reduce((a, c) => a + c, 0), 0);
console.log(`Wrote ${books.length} books, ${total} verse numbers.`);
