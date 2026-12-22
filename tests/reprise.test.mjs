import test from 'node:test';
import assert from 'node:assert/strict';
import { createReprise } from '../being/page/reprise.mjs';

function phrase(seed, rests = false) {
  return Array.from({ length: 80 }, (_, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return rests && i % 14 < 2 ? -1 : seed >>> 28;
  });
}

function play(memory, notes, name, gain = 1) {
  notes.forEach((note, i) => {
    const amp = new Float32Array(28);
    if (note >= 0) amp[note] = gain;
    memory.hear({ amp, level: note >= 0 ? gain : 0 }, { name, i });
    memory.step(.1);
  });
}

test('ordered phrases return their pose at a different volume despite short rests', () => {
  const m = createReprise(), a = phrase(7, true);
  play(m, a, 'chorus');
  play(m, [...a].reverse(), 'reversed');
  assert.equal(m.status().hits, 0);
  play(m, a, 'return', .85);
  assert.equal(m.status().offset, 160);
  assert.deepEqual(m.target, { name: 'chorus', i: 79 });
  assert.ok(m.mix > .9);
  play(m, Array(60).fill(-1), 'silence');
  assert.equal(m.mix, 0);
  assert.equal(m.target, null);
});

test('an exact nearer match beats a stale offset after a section change', () => {
  const m = createReprise(), a = phrase(5), b = phrase(13);
  play(m, a, 'A');
  play(m, phrase(8), 'bridge');
  play(m, b, 'B');
  play(m, a, 'return A');
  assert.equal(m.status().offset, 240);
  play(m, b, 'return B');
  assert.equal(m.status().offset, 160);
  assert.equal(m.target.name, 'B');
});

test('stationary beats and previous tracks do not trigger a return', () => {
  const m = createReprise();
  play(m, Array.from({ length: 200 }, (_, i) => i % 5), 'beat');
  assert.equal(m.status().hits, 0);
  play(m, phrase(44), 'first');
  m.reset();
  play(m, phrase(44), 'new song');
  assert.equal(m.target, null);
});

test('one uninterrupted two-second drum bar does not self-lock', () => {
  const m = createReprise();
  const bar = phrase(83).slice(0, 20);
  play(m, Array.from({ length: 14 }, () => bar).flat(), 'drums');
  assert.equal(m.status().hits, 0);
  assert.equal(m.mix, 0);
});

test('a missing ear stream fades recall and requires a fresh window on resume', () => {
  const m = createReprise(), a = phrase(51);
  play(m, a, 'A');
  play(m, phrase(83), 'B');
  play(m, a.slice(0, 58), 'A again');
  const peak = m.mix;
  assert.ok(peak > .85);
  for (let i = 0; i < 6; i++) m.step(.1);
  assert.ok(m.mix > 0 && m.mix < peak);
  assert.equal(m.status().confidence, 0);
  for (let i = 0; i < 20; i++) m.step(.1);
  assert.equal(m.target, null);
  play(m, a.slice(58), 'resumed');
  assert.equal(m.mix, 0);
  assert.equal(m.status().offset, 0);
});
