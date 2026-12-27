// Matching what someone types ("I feel far from God", "anxious") to a feeling,
// and everything offered for that feeling: verses, people from the Bible, and
// a reading week. All the data lives in content.json (hardTime.feelings,
// hardTime.stories, plans).
//
// SAFETY: respond() checks the crisis phrases first, before any feeling, so
// someone who types something like "I want to die" is always shown the crisis
// message. Keep that order if you change the matcher, and add new crisis
// phrases to hardTime.feelings.crisis.words in content.json.

import content from '../../content';
import { currentWeekHash, readWeek } from './week';

const f = content.hardTime.feelings;
const stories = content.hardTime.stories.list;

export type Feeling = (typeof f.list)[number];
export type Plan = (typeof content.plans.list)[number];

export type Result =
  | { kind: 'feeling'; feeling: Feeling }
  | { kind: 'fallback' }
  | { kind: 'crisis' };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Whole-word match, so "low" doesn't fire on "follow". */
const hasAny = (text: string, words: string[]) =>
  words.some((w) => new RegExp(`(^|[^a-z'])${escape(w)}($|[^a-z'])`).test(text));

/**
 * Work out what they typed. Words that suggest they may not be safe are
 * always checked first, and lead to people who can help right now.
 */
export function respond(input: string): Result | null {
  const text = input.toLowerCase().replace(/[’‘]/g, "'").trim();
  if (!text) return null;
  if (hasAny(text, f.crisis.words)) return { kind: 'crisis' };
  // a plain feeling's own name counts too ("lonely"); a faith state relies on its words
  const found = f.list.find((feeling) =>
    hasAny(text, feeling.label === feeling.name ? [feeling.name, ...feeling.words] : feeling.words),
  );
  return found ? { kind: 'feeling', feeling: found } : { kind: 'fallback' };
}

export const feelingByName = (name: string | null): Feeling | undefined =>
  name ? f.list.find((x) => x.name === name) : undefined;

/** Each feeling points at its week; two of them share one (too far gone → shame). */
export const planFor = (name: string | null): Plan | undefined => {
  const plan = feelingByName(name)?.plan;
  return plan ? content.plans.list.find((p) => p.id === plan) : undefined;
};

/** Stories whose main feeling this is come first, then any others that fit. */
export const peopleFor = (name: string) => [
  ...stories.filter((s) => s.feelings[0] === name),
  ...stories.filter((s) => s.feelings[0] !== name && s.feelings.includes(name)),
];

export type QuickVerse = {
  text: string;
  reference: string;
  continues: boolean;
  note: string;
  read: string;
  url: string;
};

/** The feeling's own verse first, then the key verses from its week, without repeats. */
export function versesFor(feeling: Feeling): QuickVerse[] {
  const all: QuickVerse[] = [
    {
      text: feeling.text,
      reference: feeling.reference,
      continues: 'continues' in feeling && !!feeling.continues,
      note: feeling.explanation,
      read: feeling.chapter,
      url: feeling.chapterUrl,
    },
    ...(planFor(feeling.name)?.days ?? []).map((d) => ({
      text: d.text,
      reference: d.reference,
      continues: 'continues' in d && !!d.continues,
      note: d.thought,
      read: d.reading,
      url: d.url,
    })),
  ];
  return all.filter((v, i) => all.findIndex((w) => w.reference === v.reference) === i);
}

/** "lonely" → "Lonely", "God feels far away" stays as it is. */
export const labelFor = (feeling: Feeling) => `${feeling.label[0].toUpperCase()}${feeling.label.slice(1)}`;
/** The feeling screen's title: "Lonely." or "God feels far away." */
export const titleFor = (feeling: Feeling) => `${labelFor(feeling)}.`;

/** The feeling a bookmarked week (#week/anxious/3) belongs to, or null. Two feelings can share a week. */
export function feelingFromHash(hash = window.location.hash): string | null {
  if (!currentWeekHash(hash)) return null;
  const { id } = readWeek(hash);
  return (content.hardTime.feelings.list.find((x) => x.name === id && x.plan) ?? content.hardTime.feelings.list.find((x) => x.plan === id))?.name ?? null;
}
