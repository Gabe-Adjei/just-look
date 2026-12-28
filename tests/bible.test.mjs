import assert from 'node:assert/strict';
import test from 'node:test';
import { checkReference, wordsMatch } from '../src/lib/data/bible/index.ts';

const label = (input) => {
  const r = checkReference(input);
  return r.kind === 'ok' ? r.ref.label : r.kind;
};

test('references are tidied, abbreviations and common typos understood', () => {
  assert.equal(label('jn 3 16'), 'John 3:16');
  assert.equal(label('Phillipians 4:13'), 'Philippians 4:13');
  assert.equal(label('Psalms 23:1'), 'Psalm 23:1');
  assert.equal(label('I Samuel 17:45'), '1 Samuel 17:45');
  assert.equal(label('First Corinthians 13:4-7'), '1 Corinthians 13:4–7');
  assert.equal(label('isa 41:10'), 'Isaiah 41:10'); // "isa" is Isaiah, not "1 sa"
  assert.equal(label('Jude 3'), 'Jude 1:3'); // one-chapter books
  assert.equal(label('Revelations 21:4'), 'Revelation 21:4');
  assert.equal(label('jhon 3:16'), 'John 3:16');
  assert.equal(label('john chapter 3 verse 16'), 'John 3:16');
  assert.equal(label('jn 3 vs 16'), 'John 3:16');
  assert.equal(label('Romans 8;28'), 'Romans 8:28');
  assert.equal(label('John 3:16.'), 'John 3:16');
  assert.equal(label('2 ch 7:14'), '2 Chronicles 7:14'); // "ch" here is Chronicles, not "chapter"
});

test('verses that do not exist are caught', () => {
  assert.equal(label('Psalm 151:1'), 'no-chapter');
  assert.equal(label('Genesis 50:27'), 'no-verse');
  assert.equal(label('Hezekiah 3:4'), 'no-book');
  assert.equal(label('ps 23'), 'need-verse');
  assert.equal(label('Matthew 1:1-20'), 'too-many');
});

test('their own translation is accepted, made-up words are not', () => {
  const web = 'For God so loved the world, that he gave his only born Son, that whoever believes in him should not perish, but have eternal life.';
  assert.ok(wordsMatch('For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.', web));
  assert.ok(wordsMatch('God so loved the world', web));
  assert.ok(!wordsMatch('God helps those who help themselves', web));
});
