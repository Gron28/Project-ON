import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createParticles, waterPresence } from '../being/particles.mjs';

test('only substantial water emits bubbles and they leave with the water', () => {
  assert.equal(waterPresence([16, 15, 6], [.5, .25, .25]), 0);
  assert.equal(waterPresence([16, 7], [.8, .2]), 0);
  assert.equal(waterPresence([7, 6], [.85, .15]), 1);
  const { system, frame } = setup();
  system.burst('bubble', 50, .36);
  assert.equal(frame({ water: 1 }).filter(k => k === 1).length, 5);
  assert.equal(frame({ water: 0 }).length, 0);
});

const setup = () => {
  const system = createParticles(THREE, {});
  const geo = system.points.geometry;
  function frame(opts = {}, dt = .05) {
    const n = system.step(dt, [], .36, 1, opts);
    assert.equal(geo.instanceCount, n);
    assert.equal(system.points.visible, n > 0);
    const kinds = [];
    for (let i = 0; i < n; i++) kinds.push(geo.attributes.aB.getW(i));
    return kinds;
  }
  return { system, geo, frame };
};

test('packed draw keeps all 384 lightning channels even at particle capacity', () => {
  const { system, geo, frame } = setup();
  system.gather(1600, .36, .3);
  const bolts = new Float32Array(384 * 9).fill(.14);
  system.lines(bolts, 400);
  const kinds = frame({ accents: 1, kick: 1, hat: 1 });
  assert.equal(kinds.filter(k => k === 9).length, 1600);
  assert.equal(kinds.filter(k => k === 10).length, 384);
  assert.ok(kinds.includes(11) && kinds.includes(12) && kinds.includes(13));
  for (const attr of ['aA', 'aB', 'aC']) {
    const a = geo.attributes[attr];
    assert.equal(a.updateRanges[0].count, kinds.length * 4);
    assert.ok(a.array.every(Number.isFinite));
  }
  system.lines(null, 0);
  assert.equal(frame().length, 1600);
});

test('pressure launches curved wakes; sustained notes do not spray; accents turn off immediately', () => {
  const { frame, geo } = setup();
  const held = { accents: 1, pressure: { z: .2 }, hat: 1 };
  for (let i = 0; i < 4; i++) frame(held);
  const kinds = frame(held);
  const i = kinds.indexOf(11), b = geo.attributes.aB;
  assert.ok(i >= 0 && kinds[i+1] === 11);
  assert.notEqual(b.getX(i) * b.getY(i+1) - b.getY(i) * b.getX(i+1), 0);
  for (let i = 0; i < 20; i++) frame(held);
  assert.deepEqual([...new Set(frame(held))], [13]);
  frame({ accents: 1 });
  assert.ok(frame(held).includes(12));
  assert.deepEqual(frame({ accents: 0, kick: 1 }), []);
});
