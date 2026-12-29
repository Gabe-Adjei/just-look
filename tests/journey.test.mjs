import assert from 'node:assert/strict';
import test from 'node:test';
import content from '../src/content.json' with { type: 'json' };
import { initialState, reducer, parentOf } from '../src/state.ts';
import { currentWeekHash, readWeek, weekHash } from '../src/lib/data/week.ts';

test('the journey keeps the first answer, accepts a revision, and clears both on restart', () => {
  let state = reducer(initialState, { type: 'ANSWER', answer: '  Creator  ' });
  for (const scene of ['pause', 'wall', 'sky', 'tree', 'sunrise']) {
    assert.equal(state.scene, scene);
    state = reducer(state, { type: 'NEXT' });
  }
  assert.equal(state.scene, 'question-again');
  assert.equal(state.answer, 'Creator');
  state = reducer(state, { type: 'REVISE', answer: 'Love' });
  assert.equal(state.scene, 'god-is');
  assert.equal(state.fromJourney, true);
  assert.equal(state.revised, 'Love');
  assert.deepEqual(reducer(state, { type: 'RESTART' }), initialState);
});

test('late scene timers cannot restart a branch or clear its selection', () => {
  const state = reducer(initialState, { type: 'GO', scene: 'feeling', feeling: 'lonely' });
  const verse = reducer(state, { type: 'GO', scene: 'feeling-verse' });
  assert.equal(verse.feeling, 'lonely');
  assert.equal(parentOf(verse.scene), state.scene);
  assert.equal(reducer(verse, { type: 'NEXT' }), verse);
});

test('reading bookmarks round-trip and invalid days fall back to day one', () => {
  for (const plan of content.plans.list) {
    for (let day = 1; day <= plan.days.length; day++) {
      assert.deepEqual(readWeek(weekHash(plan.id, day)), { id: plan.id, day });
    }
  }
  for (const day of ['', '2.5', '0', '8', '-4', 'abc']) {
    assert.equal(readWeek('#week/lonely/' + day).day, 1);
  }
  assert.equal(currentWeekHash('#weekend'), '');
  assert.equal(currentWeekHash('#week'), '#week');
});

test('every feeling has stories and a complete reading week', () => {
  const { feelings, stories } = content.hardTime;
  const plans = new Map(content.plans.list.map(plan => [plan.id, plan]));
  assert.equal(plans.size, content.plans.list.length, 'duplicate plan ID');
  for (const { name, plan } of feelings.list) {
    assert.ok(plans.has(plan), 'missing plan for ' + name);
    assert.ok(stories.list.some(story => story.feelings.includes(name)), 'missing story for ' + name);
  }
  for (const plan of plans.values()) {
    assert.equal(plan.days.length, 7, plan.id);
    for (const day of plan.days) {
      for (const field of ['title', 'text', 'reference', 'thought', 'question', 'reading', 'url']) {
        assert.ok(day[field]?.trim(), plan.id + ' needs ' + field);
      }
    }
  }
});
