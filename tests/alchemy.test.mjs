import assert from 'node:assert/strict';
import test from 'node:test';
import { createOrbitPalette, createSkyBlend, ESSENCE, signs } from '../being/orbit-palette.mjs';
import { createMaterials, N, PLANET_ID, ELEMENT_ID } from '../being/materials.mjs';

const weights = () => new Float32Array(N);
const feel = { drive: .6, tension: .5, warmth: .2, attack: .2 };
const sum = xs => xs.reduce((a, b) => a + b, 0);

test('the twelve pitches have consistent stone, element and ruler assignments', () => {
  assert.equal(ESSENCE.length, N);
  assert.deepEqual(signs.map(s => s.stone), Array.from({ length: 12 }, (_, i) => i + 17));
  assert.equal(new Set(signs.map(s => s.metal)).size, 7);
  for (const { stone, element } of signs) assert.equal(ESSENCE[stone][element - 6], 1);
  assert.equal(signs[0].metal, PLANET_ID.Mars);
  assert.equal(signs[3].element, ELEMENT_ID.Water);
  assert.equal(signs[3].metal, PLANET_ID.Moon);
});

test('two notes lend each other colour, then fade without resetting the phase', () => {
  const a = createOrbitPalette(), notes = new Float32Array(12), shown = weights();
  const aff = weights();
  notes[0] = 1;
  for (let i = 0; i < 45; i++) a.step(1/60, aff.fill(0), shown, notes, feel, 1);
  assert.ok(aff[6] > .05 && aff[12] > .05 && aff[17] > .05);
  const phase = a.phase, before = a.twist;
  notes[0] = 0;
  notes[3] = 1;
  a.step(1/60, aff.fill(0), shown, notes, feel, 1);
  assert.ok(a.phase > phase && a.phase < phase + .05);
  assert.ok(Math.abs(a.twist - before) < .08);
  for (let i = 0; i < 18; i++) a.step(1/60, aff.fill(0), shown, notes, feel, 1);
  assert.ok(a.notes[0] > .4 && a.notes[3] > .65);
  assert.ok(aff[7] > .05 && aff[16] > .05 && aff[20] > .05);
  assert.ok(Math.abs(sum(a.elements) - 1) < .001);
  for (const x of [...a.mineral, ...a.alloy]) assert.ok(x >= 0 && x <= 1);
  for (let i = 0; i < 180; i++) a.step(1/60, aff.fill(0), shown, notes, feel, 0);
  assert.ok(a.amount < .001 && sum(aff) < .001);
});

test('changing sky targets blends through both colours and fades back to unaltered light', () => {
  const sky = createSkyBlend();
  const a = { light: { rgb: [0, 0, 1], w: .85 }, mat: weights() };
  a.mat[16] = .6;
  sky.step(10, a);
  const b = { light: { rgb: [1, 0, 0], w: .85 }, mat: weights() };
  b.mat[12] = .6;
  sky.step(1, b);
  assert.ok(sky.light.rgb[0] > .4 && sky.light.rgb[2] > .4);
  assert.ok(sky.mat[12] > .22 && sky.mat[16] > .22);
  sky.step(.1, null);
  assert.ok(sky.light.w > .7);
  sky.step(20, null);
  assert.equal(sky.light.w, 0);
  assert.ok(sum(sky.mat) < .0001);
});

test('a full four-way palette change never flashes back to the home material', () => {
  const m = createMaterials(() => .5);
  const aff = weights();
  for (let n = 0; n < 1800; n++) {
    const base = n < 900 ? 6 : 12;
    aff.fill(0).fill(1, base, base + 4);
    m.step(1/60, aff, { blend: 1 });
    if (n > 900) {
      assert.ok(m.shown[0] < .01);
      assert.ok(sum(m.shown) > .1);
      assert.ok(m.shown.filter(x => x > .0025).length <= 4);
    }
  }
  assert.ok(m.shown[12] > .15 && m.shown[15] > .15);
});
