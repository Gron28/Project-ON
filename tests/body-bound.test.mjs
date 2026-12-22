// the body's bound (being/page/body-bound.mjs) never cuts the body: a port of map()'s parts stays clear of the hit distance outside it
import test from 'node:test'; import assert from 'node:assert/strict';
import { bodyBound } from '../being/page/body-bound.mjs';
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, R = (a, b) => a + (b - a) * rnd();
const V = (x, y, z, w = 0) => ({ x, y, z, w }), dir = () => { for (;;) { const v = [R(-1, 1), R(-1, 1), R(-1, 1)], l = Math.hypot(...v); if (l > .1 && l < 1) return v.map((x) => x / l); } };
const at = (lo, hi, wl, wh, on = .6) => { const n = dir(), l = R(lo, hi); return V(n[0] * l, n[1] * l, n[2] * l, rnd() < on ? R(wl, wh) : 0); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const seg = (p, a, b) => { const d = [b.x - a.x, b.y - a.y, b.z - a.z], q = [p[0] - a.x, p[1] - a.y, p[2] - a.z], h = Math.min(1, Math.max(0, (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / Math.max(1e-9, d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return Math.hypot(...q.map((x, i) => x - d[i] * h)) - (a.w + (b.w - a.w) * h); };
function body() {
  const T = [], TB = []; for (let i = 0; i < 4; i++) { const n = dir(), on = rnd() < .5; for (let j = 0; j < 11; j++) { const l = .2 + j * R(.02, .06); T.push(V(n[0] * l + R(-.03, .03), n[1] * l, n[2] * l, on ? .05 * (1 - j / 12) : 0)); } TB.push(V(n[0] * .45, n[1] * .45, n[2] * .45, .7)); }
  const o = { uRise: 0, uEther: 0, uShellR: R(.25, .5), uProp: 0, uThick: R(.02, .1), uVar: R(0, .05), uK: R(.05, .5), uFrac: rnd() < .5 ? R(.06, 1) : 0, uWob: 1, uWide: R(-.1, .25), uWRA: 0,
    uPressure: V(R(-.1, .1), R(-.1, .1), R(-.05, .05)), uL: Array.from({ length: 12 }, () => at(.2, .6, .05, .16)), uD: Array.from({ length: 14 }, () => at(.3, .8, .01, .06, .4)), uS: Array.from({ length: 5 }, () => at(.4, .7, .02, .06, .4)),
    uT: T, uTB: TB, uWR: [V(0, 1, 0, .6), V(0, 1, 0, .7)], uSerA: [0, 0, 0], uSerB: [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)] };
  return Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }]));
}
function map(U, w) {   // the smallest map() can be at w: every part, the wobble and the displacement at their worst
  const v = (k) => U[k].value, p = [w[0] / (1 + v('uWide')), w[1], w[2]], r = Math.hypot(...p), P = v('uPressure'), x = p[0] / r, y = p[1] / r;
  const wave = x * (x * x - 3 * y * y) * P.x + y * (3 * x * x - y * y) * P.y + (x * x - y * y) * P.z, to = (c) => Math.hypot(p[0] - c.x, p[1] - c.y, p[2] - c.z), K = v('uK');
  let d = Math.abs(r - v('uShellR') * (1 + wave)) - v('uThick') - 2 * v('uVar');
  for (const c of v('uL')) if (c.w > .001) d = smin(d, to(c) - c.w, K);
  for (const c of v('uD')) if (c.w > .001) { let q = to(c) - c.w; const f = Math.min(1, v('uFrac')); if (v('uFrac') > .05) q += ((Math.abs(p[0] - c.x) + Math.abs(p[1] - c.y) + Math.abs(p[2] - c.z) - c.w * 1.5) * .577 - q) * f; d = smin(d, q, K * .8); }
  for (const c of v('uS')) if (c.w > .001) d = smin(d, to(c) - c.w, K * .7);
  for (let i = 0; i < 4; i++) if (v('uT')[11 * i + 1].w > .002) { let e = 1e9; for (let j = 0; j < 10; j++) e = Math.min(e, seg(p, v('uT')[11 * i + j], v('uT')[11 * i + j + 1])); d = smin(d, e, Math.min(K * .9, .09)); }
  return d - .016 - .12;
}
test('nothing of the body can be hit outside its bound', () => {
  let tight = 0; for (let n = 0; n < 300; n++) { const U = body(), B = bodyBound(U); if (B < 1.45) tight++;
    for (let i = 0; i < 200; i++) { const q = dir(), l = B * (1 + .3 * rnd() * rnd()); if (B >= 1.45) break; const m = map(U, q.map((x) => x * l)); assert.ok(m > .0016, `body ${n}: ${m} at ${l}, bound ${B}`); } }
  assert.ok(tight > 100, `only ${tight} of 300 bodies got a bound inside the march's sphere`);
});
test('a bare shell gets a close bound, and unbounded parts the whole sphere', () => {
  const U = body(); for (const k of ['uL', 'uD', 'uS', 'uT']) for (const c of U[k].value) c.w = 0; U.uWide.value = 0; U.uPressure.value = V(0, 0, 0);
  const e = U.uShellR.value + U.uThick.value + 2 * U.uVar.value; assert.ok(Math.abs(bodyBound(U) - e - .14) < .002); U.uRise.value = .5; assert.equal(bodyBound(U), 1.45);
});
