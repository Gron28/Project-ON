// being/page/body-bound.mjs - a sphere (world units, round the nucleus) outside which the body shader's map() cannot reach its
// hit distance, from the uniforms that place each part; 1.45 (the march's own sphere) when a part is unbounded (rise, ether).
// Pure. At radius r a part reaching out to e is at least r - e away, and the shader's smin never falls when its inputs grow,
// so the same chain of smins over r - e, in map()'s order, is a floor under map(); the bound is the radius where that floor
// clears the wobble (.016 uWob), the displacement's clamp (.12) and the hit distance.
const len = (v) => Math.hypot(v.x, v.y, v.z);
const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };   // shaders.mjs smin
export function bodyBound(U) {
  const v = (k) => U[k].value, OUT = 1.45;
  if (v('uRise') > .001 || v('uEther') > .01) return OUT;
  const R = v('uShellR'), prop = v('uProp') > .5;
  let pr = 0;
  if (prop) { const a = v('uPWa'), b = v('uPWb'), aro = Math.abs(v('uAro')), bp = Math.abs(v('uBeatPulse')), kick = Math.abs(v('uKick')), echo = Math.abs(v('uEcho'));
    pr = R * (Math.abs(a.x) * .55 * (.05 + .12 * aro + .06 * bp) + Math.abs(a.y) * .035 * aro * aro + Math.abs(a.z) * (.145 + .003 + .007 * aro + .028 * echo) + Math.abs(a.w) * .23 + Math.abs(b.z) * (.03 + .05 * aro + .16 * kick)); }
  const wave = U.uPressure?.value;
  const bulge = wave ? R * (Math.hypot(wave.x, wave.y) + Math.abs(wave.z)) : 0;
  const shell = R + bulge + pr + v('uThick') + 2 * Math.abs(v('uVar')), scale = prop ? .6 : 1, K = v('uK'), parts = [];   // [reach, k, slope]
  const shard = v('uFrac') > .05;   // drops turning into faceted shards: a flatter, longer distance
  for (const c of v('uL')) if (c.w > .001) parts.push([len(c) + c.w, K, 1]);
  for (const c of v('uD')) if (c.w > .001) parts.push(shard ? [len(c) + c.w * 1.5, K * .8, .577] : [len(c) + c.w, K * .8, 1]);
  for (const c of v('uS')) if (c.w > .001) parts.push([len(c) + c.w, K * .7, 1]);
  const T = v('uT'), TB = v('uTB'), TP = T.length / TB.length;
  TB.forEach((_, i) => { if (T[TP * i + 1].w > .002) { let e = 0; for (let j = 0; j < TP; j++) e = Math.max(e, len(T[TP * i + j]) + T[TP * i + j].w); parts.push([e, Math.min(K * .9, .09), 1]); } });   // capsules between the points reach no further than the points
  if (v('uWRA') > .01) { let e = 0; for (const r of v('uWR')) { if (Math.abs(len(r) - 1) > .01) return OUT; e = Math.max(e, Math.abs(r.w) + 2 * .042 * v('uWRA')); } parts.push([e, .07, .5]); }
  const SA = v('uSerA'), SB = v('uSerB'), ser = []; SA.forEach((a, s) => { if (a > .01) ser.push(Math.min(Math.sqrt(2.2), len(SB[s]) + SB[s].w + .2)); });
  if (ser.length) parts.push([Math.max(...ser), .06, 1]);
  const margin = .016 * Math.abs(v('uWob')) + .12 + .004;
  const floor = (r) => { let d = (r - shell) * scale; for (const [e, k, sl] of parts) d = smin(d, (r - e) * sl, k); return d - margin; };
  let lo = shell, hi = OUT; if (!(floor(hi) > 0)) return OUT;
  for (let i = 0; i < 14; i++) { const r = (lo + hi) / 2; if (floor(r) > 0) hi = r; else lo = r; }
  const Rb = hi * (1 + Math.max(0, v('uWide')));
  return Number.isFinite(Rb) ? Math.min(OUT, Rb) : OUT;
}
