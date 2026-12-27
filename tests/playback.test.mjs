import assert from 'node:assert/strict';
import test from 'node:test';
import { flightProgress, INTRO_SECONDS } from '../src/lib/art/creation.ts';
import { createPlayback } from '../src/lib/art/creationPlayback.ts';

// Drive the browser clock and visibility events without real delays or audio.
// No resize is emitted here. These tests exercise playback, not canvas pixels.
function setup(t, blockAudio = false) {
  let now = 0;
  let frame;
  let intersect;
  let finished = 0;
  t.mock.method(performance, 'now', () => now);
  const doc = new EventTarget();
  const globals = {
    document: doc,
    ResizeObserver: class { observe() {} disconnect() {} },
    IntersectionObserver: class {
      constructor(callback) { intersect = visible => callback([{ isIntersecting: visible }]); }
      observe() {}
      disconnect() {}
    },
    requestAnimationFrame(callback) { frame = callback; return 1; },
    cancelAnimationFrame() { frame = undefined; },
  };
  Object.assign(globalThis, globals);
  const canvas = { getContext: () => ({}), parentElement: { classList: { toggle() {} } } };
  const audio = {
    paused: true,
    async play() {
      if (blockAudio) throw new Error('autoplay blocked');
      this.paused = false;
    },
    pause() { this.paused = true; },
  };
  const player = createPlayback(canvas, audio, () => finished++);
  t.after(() => {
    player.dispose();
    for (const key of Object.keys(globals)) delete globalThis[key];
  });
  return {
    player, audio, intersect,
    advance(ms) { now += ms; frame?.(now); },
    hidden(value) { doc.hidden = value; doc.dispatchEvent(new Event('visibilitychange')); },
    get running() { return Boolean(frame); },
    get finished() { return finished; },
  };
}

test('blocked audio cannot prevent autoplay or delay the question', t => {
  const scene = setup(t, true);
  scene.player.start('auto');
  scene.intersect(true);
  assert.ok(scene.running);
  scene.advance(INTRO_SECONDS * 1000);
  assert.equal(scene.finished, 1);
});

test('only time in a visible tab and in the viewport counts toward the opening', t => {
  const scene = setup(t);
  scene.player.start('auto');
  scene.advance(20000);
  scene.intersect(true);
  scene.advance(2000);
  scene.hidden(true);
  assert.ok(scene.audio.paused);
  scene.advance(30000);
  scene.hidden(false);
  assert.equal(scene.audio.currentTime, 2);
  scene.advance(1000);
  scene.intersect(false);
  scene.advance(10000);
  scene.intersect(true);
  assert.equal(scene.finished, 0);
  assert.equal(scene.audio.currentTime, 3);
  scene.advance(INTRO_SECONDS * 1000 - 3000);
  assert.equal(scene.finished, 1);
});

test('skip and reduced motion stop sound, manual replay starts at zero', t => {
  const scene = setup(t);
  scene.intersect(true);
  scene.player.start('auto');
  scene.advance(1000);
  scene.player.start('drift');
  assert.ok(scene.audio.paused);
  scene.player.start('still');
  assert.equal(scene.running, false);
  scene.player.start('replay');
  assert.equal(scene.audio.currentTime, 0);
  assert.equal(scene.audio.paused, false);
  scene.player.toggleSound();
  scene.hidden(true);
  scene.hidden(false);
  assert.equal(scene.audio.paused, true, 'a muted track must stay muted');
});

test('the star flight starts after the flash and settles at the end', () => {
  assert.equal(flightProgress(0), 0);
  assert.ok(flightProgress(5) > 0 && flightProgress(5) < 1);
  assert.equal(flightProgress(INTRO_SECONDS), 1);
  assert.equal(flightProgress(90), 1);
});
