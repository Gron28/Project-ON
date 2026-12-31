import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceSurface, createPressure } from '../being/page/surface.mjs';

const fresh = () => ({ x: 0, y: 0, z: 0 });

test('a kick compresses, rebounds, then settles at the same rate across refresh rates', () => {
  const samples = [];
  for (const fps of [30, 60, 120]) {
    const step = createPressure(), v = {};
    for (let i = 0; i < fps / 10; i++) step(v, 1 / fps, 1, 0, 0, 0, 0, 1);
    assert.ok(v.z > .15);
    for (let i = 0; i < fps / 5; i++) step(v, 1 / fps, 0, 0, 0, 0, 0, 1);
    assert.ok(v.z < 0);
    samples.push(v.z);
    step(v, 1, 0, 0, 0, 0, 0, 1);
    assert.ok(Math.abs(v.z) < .0001);
  }
  assert.ok(Math.max(...samples) - Math.min(...samples) < 1e-9);
});

test('lead twists the lobes, hats drive sheen, freeze holds and sleep releases', () => {
  const step = createPressure(), v = {};
  step(v, .5, 0, 0, 1, 0, 1, 1);
  assert.ok(Math.hypot(v.x, v.y) > .2 && v.w > .9);
  const held = { ...v };
  step(v, 0, 1, 1, 1, 1, 1, 1);
  assert.deepEqual(v, held);
  step(v, .1, 0, 0, 1, 0, 0, 1);
  assert.ok(v.w < .5 && v.x !== held.x);
  step(v, 3, 1, 1, 1, 1, 1, 0);
  assert.ok(Math.hypot(v.x, v.y, v.z, v.w) < .0001);
});

test('changing energy changes surface speed, never the distance already travelled', () => {
  const p = fresh();
  advanceSurface(p, 600, .2, .8, .4);
  const old = { ...p };
  advanceSurface(p, 0, .9, 2, .8);
  assert.deepEqual(p, old);
  advanceSurface(p, 1 / 60, .9, 2, .8);
  const young = fresh();
  advanceSurface(young, 1 / 60, .9, 2, .8);
  for (const k of Object.keys(p)) {
    assert.ok(young[k] > 0);
    assert.ok(Math.abs(p[k] - old[k] - young[k]) < 1e-10);
  }
});

test('turbulence, fire drift and swirl keep their timing across frame rates', () => {
  for (const fps of [24, 60, 144]) {
    const p = fresh();
    for (let i = 0; i < fps; i++) advanceSurface(p, 1 / fps, .5, 2, .5);
    assert.ok(Math.abs(p.x - 3.4) < 1e-10);
    assert.ok(Math.abs(p.y - 1) < 1e-10);
    assert.ok(Math.abs(p.z - .8) < 1e-10);
  }
});
