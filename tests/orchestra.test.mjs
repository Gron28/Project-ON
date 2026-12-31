import test from 'node:test';
import assert from 'node:assert/strict';
import { heatOf, raspOf, wallOf, PARTS, LIMBS, raise, lower, gradeOf, createStroke, sizeOf } from '../being/page/orchestra.mjs';

const make = () => {
  const U = { uMorphD: { value: .03 }, uCaD: { value: .03 }, uDisp: { value: .02 } };
  for (const k in PARTS) U[k] = { value: 0 };
  for (const k of ['uL', 'uT', 'uS', 'uD']) U[k] = { value: [{ w: .02 }, { w: 0 }, { w: .01 }] };
  U.uNuc.value = .1; U.uTissueA.value = .05; U.uChaos.value = 1.2;
  return U;
};
const read = (U) => JSON.stringify(U, (k, v) => v);
const G = () => Object.fromEntries(Object.keys(LIMBS).map((n) => [n, .2]));
const full = () => ({ limbs: .6, ...Object.fromEntries(Object.entries(PARTS).map(([k, p]) => [k, p[1]])) });
const none = () => Object.fromEntries(['limbs', ...Object.keys(PARTS)].map((k) => [k, 0]));

test('with the floors at 0 nothing is touched', () => {
  const U = make(), a = read(U); assert.equal(raise(U, G(), none()).length, 0); assert.equal(read(U), a);
});
test('raised for a frame, then exactly as it was', () => {
  const U = make(), a = read(U), was = raise(U, G(), full());
  assert.notEqual(read(U), a); lower(U, was); assert.equal(read(U), a); assert.equal(was.length, 0);
});
test('every effect reaches its floor, and what is already higher is left alone', () => {
  const U = make(), f = full(); raise(U, G(), f);
  for (const k in PARTS) assert.ok(U[k].value >= f[k], k);
  assert.equal(U.uChaos.value, 1.2);
});
test('restraint gives the limbs back up to the floor; an absent one stays absent', () => {
  const U = make(); raise(U, G(), full());
  assert.ok(Math.abs(U.uL.value[0].w - .02 * .6 / .2) < 1e-12); assert.equal(U.uL.value[1].w, 0);
  const V = make(); raise(V, { ...G(), lobes: .9 }, full()); assert.equal(V.uL.value[0].w, .02);
});
test('what a switch holds down stays down', () => {
  const U = make(); raise(U, G(), full(), (k, layer) => k !== 'uGlisten' && k !== 'uSpikes' && layer !== 'tendrils');
  assert.equal(U.uGlisten.value, 0); assert.equal(U.uSpikes.value, 0); assert.equal(U.uT.value[0].w, .02); assert.ok(U.uSparks.value > 0);
});
test('the march is told of the added relief, within the page\'s own limit', () => {
  const U = make(); raise(U, G(), full()); assert.ok(U.uDisp.value > .02 && U.uDisp.value <= .14);
  const V = make(); V.uDisp.value = .2; raise(V, G(), full()); assert.equal(V.uDisp.value, .2);
});
test('the feeling is laid with the floors and taken back with them', () => {
  const U = make(); U.uSmooth = { value: 0 }; U.uBoltC = { value: { r: .2, g: .5, b: 1 } }; const w = { x: 1, y: 1, z: 1, w: 0, set(x, y, z, a) { Object.assign(this, { x, y, z, w: a }); } }; U.uGrade = { value: w };
  const was = raise(U, G(), none(), undefined, { k: 1, smooth: 1, grade: gradeOf({ warm: .9 }) });
  assert.equal(U.uSmooth.value, 1); assert.ok(w.w > .3); assert.ok(U.uMorphD.value < .03); lower(U, was);
  assert.equal(U.uSmooth.value, 0); assert.equal(w.w, 0); assert.deepEqual(U.uBoltC.value, { r: .2, g: .5, b: 1 }); assert.equal(U.uMorphD.value, .03);
});
test('warm music is gold, cold is steel, loud warm is red, noise has no colour', () => {
  const warm = gradeOf({ warm: .9, energy: .3 }), hot = gradeOf({ warm: .9, energy: 1 }), cold = gradeOf({ warm: .1, energy: .3 }), noise = gradeOf({ warm: .1, energy: .8, noise: 1 });
  assert.ok(warm[0] > warm[2] * 1.5); assert.ok(cold[2] > cold[0] * 1.3); assert.ok(hot[1] < warm[1]); assert.ok(Math.max(...noise.slice(0, 3)) - Math.min(...noise.slice(0, 3)) < .1);
});
test('a drum becomes separate strokes, and off the felt beat they are undertones', () => {
  const run = (lock) => { const k = createStroke(), on = [], off = []; for (let i = 0; i < 480; i++) { const t = i / 60, since = t % .25, v = .8 * Math.exp(-since / .12), s = k.step(1 / 60, v, (t / .5) % 1, lock); if (since < .017 && t > 1) (Math.round(t / .25) % 2 ? off : on).push(s); } return [Math.min(...on), Math.max(...off)]; };
  const [a, b] = run(0); assert.ok(Math.abs(a - b) < .15, a + ' ' + b); const [c, d] = run(1); assert.ok(c > 2.5 * d, c + ' ' + d);
  const k = createStroke(); let dark = 1; for (let i = 0; i < 240; i++) dark = Math.min(dark, k.step(1 / 60, .8 * Math.exp(-((i / 60) % .5) / .3))); assert.ok(dark < .06, 'the gaps are dark: ' + dark);
});
test('distortion is red heat, and loud music is a bigger being', () => { const g = gradeOf({ warm: .3, energy: .8, heat: 1 }); assert.ok(g[0] > 2 * g[1] && g[1] > g[2]); assert.ok(sizeOf(.7) > sizeOf(.4) + .15); assert.ok(sizeOf(1) <= 1.2); });
test('what is pinned stays pinned, mixes never overshoot, and beams go out with the rays', () => {
  const vec = () => ({ v: [0, 0, 0], set(...v) { this.v = v; } }), U = make(); U.uStudio = { value: 0 }; U.uScale = { value: 1 }; U.uBeamD = { value: [vec(), vec()] }; U.uBeamC = { value: [vec(), vec()] };
  const look = { k: 1.41, smooth: .5, energy: .8, grade: gradeOf({}), beams: [{ x: 1, y: 0, v: 1, c: [1, 1, 1] }] };
  let was = raise(U, G(), none(), (k) => k !== 'uScale', look); assert.equal(U.uStudio.value, 1); assert.equal(U.uScale.value, 1); assert.deepEqual(U.uBeamC.value[0].v, [1, 1, 1]); lower(U, was);
  was = raise(U, G(), none(), undefined, { ...look, beams: [] }); assert.deepEqual(U.uBeamC.value[0].v, [0, 0, 0]); assert.ok(U.uScale.value < 1.1); lower(U, was); assert.equal(U.uScale.value, 1); assert.equal(U.uStudio.value, 0);
});
test('while drums play every felt beat strikes, even a kick buried in the bass; without drums none does', () => {
  const run = (drums, lock = 1) => { const k = createStroke(); let n = 0, p = 0; for (let i = 0; i < 480; i++) { const s = k.step(1 / 60, .1, (i / 60 / .5) % 1, lock, drums); if (s > p + .2) n++; p = s; } return n; };
  assert.ok(run(.8) >= 15 && run(.8) <= 16, String(run(.8))); assert.equal(run(0), 0); assert.equal(run(.8, .2), 0);
});
test('distorted guitars bristle more than deep drums, and the march step follows the taller spikes', async () => {
  const { spikesOf, raise, lower } = await import('../being/page/orchestra.mjs');
  assert.ok(spikesOf(.023, { heat: .95, deep: .37, smooth: .2 }) > 1.8 * spikesOf(.079, { heat: 0, deep: .76 }));
  assert.equal(spikesOf(.05, {}), .05);
  const U = { uSpikes: { value: .02 }, uDisp: { value: .05 } }, look = { k: 1, smooth: 0, deep: 0, heat: 1, energy: .5, grade: [1, 1, 1, .5] };
  const was = raise(U, {}, { limbs: 0 }, () => true, look); assert.ok(U.uSpikes.value > .07 && U.uDisp.value > .1); lower(U, was); assert.equal(U.uSpikes.value, .02); assert.equal(U.uDisp.value, .05);
  const pinned = raise(U, {}, { limbs: 0 }, (k) => k !== 'uSpikes', look); assert.equal(U.uSpikes.value, .02); lower(U, pinned);
});
test('guitar heat reddens the glow and shrinks the drops only while a frame is drawn', () => {
  const U = { uLight: { value: { r: 1, g: .9, b: .2 } }, uD: { value: [{ w: .3 }, { w: 0 }] } }, look = { k: 1, smooth: 0, deep: 0, heat: 1, energy: .5, grade: gradeOf({ heat: 1 }) };
  const was = raise(U, { drops: 1 }, { limbs: 0 }, () => true, look); assert.ok(U.uLight.value.g < .6 && U.uLight.value.r > .95 && U.uD.value[0].w < .15);
  lower(U, was); assert.deepEqual(U.uLight.value, { r: 1, g: .9, b: .2 }); assert.equal(U.uD.value[0].w, .3);
  const cool = raise(U, { drops: 1 }, { limbs: 0 }, () => true, { ...look, heat: 0 }); assert.equal(U.uLight.value.g, .9); assert.equal(U.uD.value[0].w, .3); lower(U, cool);
});
test('calm music draws the limbs in only while a frame is drawn', () => {
  const V = (x, y, z, w) => ({ x, y, z, w }), U = { uT: { value: [V(.3, 0, 0, .05), V(.6, 0, 0, .04), V(.9, .3, 0, .02)] }, uTB: { value: [V(0, 0, 0, 1)] }, uL: { value: [V(.4, 0, 0, .1)] }, uS: { value: [V(.8, 0, 0, .05)] } }, before = JSON.stringify(U);
  const look = { k: 1, smooth: 1, calm: 1, energy: .4, grade: [1, 1, 1, .5] }, was = raise(U, {}, { limbs: 0 }, () => true, look);
  assert.ok(U.uT.value[2].x < .42 && U.uL.value[0].x < .4 && U.uS.value[0].w < .03); assert.equal(U.uT.value[0].x, .3); lower(U, was); assert.equal(JSON.stringify(U), before);
  lower(U, raise(U, {}, { limbs: 0 }, () => true, { ...look, calm: 0 })); assert.equal(JSON.stringify(U), before);
});
test('machine music makes a smaller body, so its rings are seen', () => {
  const size = (tight) => { const U = { uScale: { value: 1 } }; raise(U, {}, { limbs: 0 }, () => true, { k: 1, smooth: 0, energy: .6, tight, grade: [1, 1, 1, .5] }); return U.uScale.value; };
  assert.ok(size(1) < .85 * size(0)); assert.equal(size(0), size(undefined));
});
test('music of only notes has no splashes and no lightning, and both come back after the frame', () => {
  const U = { uD: { value: [{ w: .3 }] }, uBoltC: { value: { r: 1, g: .8, b: .6 } } }, look = { k: 1, smooth: 0, clean: 1, energy: .5, grade: [1, 1, 1, .5] };
  const was = raise(U, {}, { limbs: 0 }, () => true, look); assert.ok(U.uD.value[0].w < .1 && U.uBoltC.value.r < .15); lower(U, was); assert.equal(U.uD.value[0].w, .3); assert.deepEqual(U.uBoltC.value, { r: 1, g: .8, b: .6 });
});
test('distorted guitars are a wall of sound: folk picking, disco, trap and a loud flute are not', () => {
  const prof = (mid, low) => Float32Array.from({ length: 28 }, (_, i) => i < 7 ? low : i < 16 ? mid : .5), heat = (n, t, d, mid, low) => heatOf({ noisiness: n, tonality: t, density: d, wall: wallOf(prof(mid, low)) });
  assert.ok(heat(.62, .97, .86, .88, .7) > .8, 'metal'); assert.ok(heat(.74, .94, .86, .82, .95) > .8, 'punk');
  assert.ok(heat(.65, .99, .66, .93, .4) < .05, 'folk'); assert.ok(heat(.71, .74, .89, .55, .99) < .05, 'disco'); assert.ok(heat(.56, .99, .9, .5, .99) < .05, 'trap'); assert.ok(heat(0, 1, .9, 1, .2) < .05, 'a flute');
  assert.equal(heatOf({}), 0); assert.ok(Number.isFinite(wallOf(new Float32Array(28))));
  assert.ok(raspOf({ noisiness: .65, tonality: .99, density: .66 }) < .2 && raspOf({ noisiness: .88, tonality: 0, density: .2 }) > .85 && raspOf({ noisiness: .62, tonality: .97, density: .86 }) > .6);
});
