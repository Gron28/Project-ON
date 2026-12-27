import test from 'node:test';
import assert from 'node:assert/strict';
import { createAnalyzer } from '../being/analysis.mjs';
import { createResonance } from '../being/resonance.mjs';

const sound = { level: .4, bass: .75, lead: .6, pads: .5, centroid: .4 };
const quiet = { ...sound, level: 0 };

test('hits peak once, decay independently and release into silence', () => {
  const m = createResonance();
  for (const type of ['kick', 'snare', 'hat']) {
    m.hit(type, .9);
    m.hit(type, .4);
  }
  m.step(.016, sound, -.6, 1, 1);
  assert.deepEqual(m.strikes, { kick: .9, snare: .9, hat: .9 });
  assert.ok(m.pan < 0 && m.flow > 0 && m.bass > 0);
  m.step(.016, sound, 0, 1, 1);
  assert.deepEqual(m.strikes, { kick: 0, snare: 0, hat: 0 });
  assert.ok(m.kick > m.snare && m.snare > m.hat);
  for (let i = 0; i < 120; i++) {
    m.hit('kick', 1);
    m.step(.025, quiet, 0, 1, 1);
  }
  assert.ok(m.kick < .001 && m.flow < .001 && m.bass < .001);
});

test('a sustained note and a single kick have consistent envelopes at different frame rates', () => {
  function run(hz) {
    const m = createResonance();
    m.hit('kick', 1);
    m.step(0, sound, .4, 1, 1);
    for (let i = 0; i < hz / 2; i++) m.step(1 / hz, sound, .4, 1, 1);
    return m;
  }
  const slow = run(30), fast = run(120);
  for (const key of ['kick', 'flow', 'bass', 'pan']) assert.ok(Math.abs(slow[key] - fast[key]) < 1e-6);
});

test('isolated bass sweeps trigger kicks alone, a layered noise attack keeps the snare', () => {
  for (const layered of [false, true]) {
    const analyzer = createAnalyzer({ suppressKickSpill: true }), kicks = [], snares = [];
    let seed = 11;
    for (let frame = 0; frame < 180; frame++) {
      const samples = Float32Array.from({ length: 800 }, (_, i) => {
        const t = (frame * 800 + i) / 48000;
        if (t < 1 || t >= 2.3) return 0;
        const age = t % .5;
        const kick = .75 * Math.sin(2 * Math.PI * (50 * age + 4 * (1 - Math.exp(-35 * age)))) * Math.exp(-12 * age);
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return kick + (layered ? .22 * (seed / 2147483648 - 1) * Math.exp(-16 * age) : 0);
      });
      analyzer.push(samples);
      analyzer.analyseUpTo(analyzer.total);
      for (const event of analyzer.drain()) {
        if (event.type === 'kick') kicks.push(frame);
        if (event.type === 'snare') snares.push(frame);
      }
    }
    assert.deepEqual(kicks, [60, 90, 120]);
    assert.deepEqual(snares, layered ? kicks : []);
  }
});
