import test from 'node:test';
import assert from 'node:assert/strict';
import { createSongForm } from '../being/song-form.mjs';

function passage(seed) {
  const form = createSongForm();
  form.track(seed);
  const mix = { bass: .2, centroid: .6, lead: .4, voice: 0, pads: .9, notes: new Float32Array(12) };
  const ch = { bassWeight: .2, brightness: .6, tonality: .94, roughness: .05 };
  const feel = { level: .5, attack: 0, thump: 0, edge: 0, drive: .3 };
  const hits = { kick: 0, snare: 0, hat: 0 };
  const advance = (frames, mode = 1, controls) => {
    for (let i = 0; i < frames; i++) form.step(1/60, mix, ch, feel, hits, 1, mode, controls);
  };
  return { form, mix, ch, feel, hits, advance };
}

test('track identity is repeatable and pitch extends only its own limb at constant level', () => {
  const a = passage(137), b = passage(137), c = passage(138);
  for (const p of [a,b,c]) p.advance(120);
  assert.deepEqual(a.form.x, b.form.x);
  assert.notDeepEqual(a.form.x, c.form.x);
  a.mix.notes[7] = 1;
  a.advance(3); b.advance(3);
  for (let j = 0; j < 12; j++) {
    const delta = a.form.reach[j] - b.form.reach[j];
    if (j === 1) assert.ok(delta > .1);
    else assert.equal(delta, 0);
  }
});

test('anonymous inputs acquire a stable opening fingerprint until a long gap', () => {
  const a = passage(), b = passage();
  b.mix.bass = .85;
  a.advance(110); b.advance(110);
  assert.notEqual(a.form.hue, b.form.hue);
  a.mix.bass = b.mix.bass;
  a.advance(180);
  assert.notEqual(a.form.hue, b.form.hue);
  a.feel.level = 0;
  a.advance(180);
  assert.ok(a.form.strength < .01);
  a.feel.level = .5;
  a.advance(120);
  assert.equal(a.form.hue, b.form.hue);
});

test('the first frame separates transients and respects muted fast paths', () => {
  const a = passage(42);
  a.feel.thump = .9;
  a.advance(1);
  assert.equal(a.form.kick, .9);
  assert.equal(a.form.hat, 0);
  a.feel.edge = 1;
  a.hits.snare = .75;
  a.advance(1, 1, {mixKick:0, mixHat:0});
  assert.equal(a.form.kick, 0);
  assert.equal(a.form.hat, 0);
  assert.equal(a.form.snare, .75);
});

test('orbits require a sustained passage, release on drums and allow manual selection', () => {
  const a = passage(77);
  a.hits.snare = .42;
  a.advance(260);
  assert.equal(a.form.orbit, 0);
  a.advance(360);
  assert.equal(a.form.orbit, 1);
  a.ch.tonality = .4;
  a.hits.kick = 1;
  a.advance(5);
  assert.ok(a.form.orbit < 1 && a.form.orbit > 0);
  a.advance(80);
  assert.equal(a.form.orbit, 0);
  a.advance(120, 2);
  assert.equal(a.form.orbit, 1);
  a.advance(90, 0);
  assert.equal(a.form.orbit, 0);
});
