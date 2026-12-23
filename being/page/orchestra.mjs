// being/page/orchestra.mjs - every effect of ON always plays: each has a soft floor under it while there is music, raised by the
// instrument it belongs to. Pure. The floors are laid only while a frame is drawn (raise() before, lower() after), so what ON
// computes, restrains and remembers never sees them, and without them it is exactly the page as before.
export const PARTS = {   // uniform: [quiet, full, who plays it]
  uMorphA: [.05, .26, (q) => q.form], uSkinA: [.1, .3, (q) => q.pads], uCaA: [.05, .26, (q) => q.busy], uChaos: [.03, .24, (q) => q.tens], uSpikes: [.003, .02, (q) => q.hat], uGrain: [.02, .26, (q) => q.grit], uFrac: [.02, .14, (q) => q.snare],
  uIntr: [.02, .2, (q) => q.busy], uNuc: [.3, .85, (q) => q.lead], uTissueA: [.22, .6, (q) => q.busy], uCvA: [.08, .4, (q) => q.voice], uHalo: [.14, .6, (q) => q.pads], uFilm: [.08, .34, (q) => q.pads], uSparks: [.2, .6, (q) => q.hat], uRays: [.06, .7, (q) => q.voice],
  uCyA: [.004, .022, (q) => q.bass], uGlisten: [.1, .6, (q) => q.hat],
};
export const LIMBS = { lobes: 'uL', tendrils: 'uT', sats: 'uS', drops: 'uD', nuc: 'uNuc', tissue: 'uTissueA' };   // restraint's layers held back less: FLOOR.limbs under REST.g
export const roomFor = (s) => (s > .74 ? .74 + (s - .74) * .42 : s);   // its light needs room round it: a loud body still grows, by less, so its rings are seen

/** Distorted guitars: noisy and pitched at once, unbroken, and a wall through the middle of the ear (7..15 of its 28 bands stand
 *  near the loudest). Plucked strings, hats over a synth or a deep bass are noisy and pitched too, and are none of these. */
export const wallOf = (avg) => { let s = 0, top = 1e-6; for (let i = 0; i < 28; i++) top = Math.max(top, avg[i]); for (let i = 7; i < 16; i++) s += avg[i]; return s / 9 / top; };   // (avg: each band's own average over a few seconds; a single peak would hide the wall)
const ramp = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const heatOf = ({ noisiness = 0, tonality = 0, density = 0, wall = 0 }) => ramp(noisiness * tonality * density, .24, .44) * ramp(density, .7, .82) * ramp(wall, .66, .78);
/** How much of the noise is the music's own voice: over notes that come and go it is only their pluck or breath. */
export const raspOf = ({ noisiness = 0, tonality = 0, density = 0 }) => noisiness * (1 - .75 * tonality * (1 - ramp(density, .68, .84)));

/** How far the spikes stand: smooth music lies down, deep bass is heavy and holds them in, distorted guitars (heat) bristle. */
export const spikesOf = (v, { smooth = 0, deep = 0, heat = 0 }) => v * (1 - .8 * smooth) * (1 - .7 * deep * (1 - heat)) + .055 * heat;
export const sizeOf = (e = .55) => .66 + .62 * Math.max(.25, Math.min(.8, e));   // quiet music is a small being in a large dark, loud music fills it

/** How the music feels, as the metal's own light: warm (bass, soft highs, a glad mood) is gold, and red-orange when it is loud; cold is blue
 *  steel, and violet-white when loud; noise has no colour. Returns [r, g, b, how much]. */
export function gradeOf({ warm = .5, energy = .5, noise = 0, heat = 0 }) {
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), c = (x) => Math.max(0, Math.min(1, x)), e = c(energy * 1.6 - .5), w = c(warm);
  const cold = mix([.55, .92, 1.5], [.95, .9, 1.7], e), gold = mix([1.62, 1.12, .48], [1.85, .82, .3], e), silver = [1.12, 1.1, 1.06];
  const t = w < .5 ? mix(cold, silver, w * 2) : mix(silver, gold, w * 2 - 1), z = c(noise * 1.6 - .5);
  const y = mix(t, [1.6, .38, .13], .8 * c(heat));   // distortion heats it: overdriven guitars are iron at red heat
  return [...mix(y, [.88, .9, .94], z), Math.min(.88, .55 + .16 * Math.abs(w * 2 - 1) + .3 * z + .2 * c(heat))];
}
const DEPTH = { uSkinA: () => .03, uMorphA: (U) => U.uMorphD.value * 1.2, uCaA: (U) => U.uCaD.value * 1.2, uGrain: () => .013, uFrac: () => .05, uIntr: () => .011, uSpikes: () => 1, uChaos: () => .06 };   // how much relief each adds, as the page's own uDisp counts it

/** Raise what is below its floor. g: REST.g (each layer's share), may(key, layer): the user's own switches. Returns what lower() needs. */
export function raise(U, g, floor, may = () => true, look = null) {
  const was = [], keep = (k) => { const v = U[k].value; was.push([k, Array.isArray(v) ? v.map((x) => x.w) : v]); }; let deeper = 0;
  for (const [name, k] of Object.entries(LIMBS)) {
    const share = g[name] ?? 1; if (!U[k] || !(share < floor.limbs) || share < .005 || !may(k, name)) continue;
    keep(k); const f = floor.limbs / share; if (Array.isArray(U[k].value)) U[k].value.forEach((x) => { x.w *= f; }); else U[k].value *= f;
  }
  for (const k in PARTS) {
    if (!U[k] || !(floor[k] > U[k].value) || !may(k)) continue;
    keep(k); if (DEPTH[k]) deeper += (floor[k] - U[k].value) * DEPTH[k](U); U[k].value = floor[k];
  }
  if (deeper > 0) { keep('uDisp'); U.uDisp.value = Math.max(U.uDisp.value, Math.min(.14, U.uDisp.value + deeper)); }   // the march's step follows the relief
  if (look && look.k > 0) { const lk = Math.min(1, look.k), mine = (k) => U[k] && may(k);   // (what is pinned from the dashboard or a lab stays as pinned)   // the feeling: the metal's colour, how smooth it is, how deep its relief
    if (U.uSmooth) { keep('uSmooth'); U.uSmooth.value = look.smooth * lk; }
    if (mine('uScale')) { keep('uScale'); U.uScale.value += (roomFor(U.uScale.value) * sizeOf(look.energy) * (1 - .18 * (look.tight || 0)) - U.uScale.value) * lk; }
    if (U.uBeamC) for (let i = 0; i < 2; i++) { const b = (look.beams || [])[i] || { x: 0, y: 0, v: 0, c: [0, 0, 0] }, v = b.v * lk; U.uBeamD.value[i].set(b.x * .92, b.y * .92, .39); U.uBeamC.value[i].set(b.c[0] * v, b.c[1] * v, b.c[2] * v); }   // (only the room reads them, and it is there only while the light is)
    if (U.uStudio) { keep('uStudio'); U.uStudio.value = lk; }   // a room for the metal to reflect
    if (U.uGrade) { was.push(['uGrade', U.uGrade.value.w]); const [r, gr, b, a] = look.grade; U.uGrade.value.set(r, gr, b, a * lk); }
    if (mine('uBoltC')) { const c = U.uBoltC.value, k = .7 * lk, [r, gr, b] = look.grade, m = Math.max(r, gr, b); was.push(['uBoltC', { r: c.r, g: c.g, b: c.b }]); c.r += (.45 + .55 * r / m - c.r) * k; c.g += (.45 + .55 * gr / m - c.g) * k; c.b += (.45 + .55 * b / m - c.b) * k; }   // lightning is white-hot, leaning to the same colour
    if (look.pump > .01 && mine('uGlow')) { keep('uGlow'); U.uGlow.value *= 1 - look.pump * lk; }   // the light breathes with a machine's kick
    const hot = Math.min(1, look.heat || 0) * lk;
    if (hot > .01 && mine('uLight')) { const c = U.uLight.value, [r, gr, b] = look.grade, m = Math.max(r, gr, b), p = Math.max(c.r, c.g, c.b), k = .8 * hot; was.push(['uLight', { r: c.r, g: c.g, b: c.b }]); c.r += (p * r / m - c.r) * k; c.g += (p * gr / m - c.g) * k; c.b += (p * b / m - c.b) * k; }   // red-hot metal glows its own colour
    if (hot > .01 && mine('uD')) { keep('uD'); U.uD.value.forEach((x) => { x.w *= 1 - .55 * hot; }); }   // and throws off scraps, not soft balls
    const calm = Math.min(1, look.calm || 0) * lk;
    if (calm > .01) {   // held, quiet music is one still form: the limbs draw back into it, so nothing sticks out like a horn or a handle
      const whole = (k) => { was.push([k, { whole: U[k].value.map((x) => [x.x, x.y, x.z, x.w]) }]); return U[k].value; };
      if (mine('uT') && U.uTB) { const T = whole('uT'), n = T.length / U.uTB.value.length; T.forEach((x, i) => { const o = T[i - i % n], q = 1 - .85 * calm; if (i % n) { x.x = o.x + (x.x - o.x) * q; x.y = o.y + (x.y - o.y) * q; x.z = o.z + (x.z - o.z) * q; } x.w *= 1 - .5 * calm; }); }
      if (mine('uL')) for (const x of whole('uL')) { const q = 1 - .22 * calm; x.x *= q; x.y *= q; x.z *= q; }
      if (mine('uS')) for (const x of whole('uS')) x.w *= 1 - .6 * calm;
    }
    const clean = Math.min(1, look.clean || 0) * lk;   // only notes, however short: nothing splashes and nothing cracks, those are a drum's
    if (clean > .01 && mine('uD')) { keep('uD'); U.uD.value.forEach((x) => { x.w *= 1 - .7 * clean; }); }
    if (clean > .01 && mine('uBoltC')) { const c = U.uBoltC.value, q = 1 - .9 * clean; was.push(['uBoltC', { r: c.r, g: c.g, b: c.b }]); c.r *= q; c.g *= q; c.b *= q; }
    for (const [k, much] of [['uMorphD', .85], ['uCaD', .85], ['uSkinA', .7]]) if (mine(k)) { keep(k); U[k].value *= 1 - much * look.smooth * lk; }
    if (mine('uSpikes')) { keep('uSpikes'); const v = U.uSpikes.value, to = v + (spikesOf(v, look) - v) * lk; U.uSpikes.value = to; if (to > v && U.uDisp) { keep('uDisp'); U.uDisp.value = Math.max(U.uDisp.value, Math.min(.14, U.uDisp.value + to - v)); } }
  }
  return was;
}
export function lower(U, was) {   // newest first: a layer raised twice returns to where it began
  while (was.length) { const [k, v] = was.pop(); if (k === 'uGrade') U[k].value.w = v; else if (k === 'uBoltC' || k === 'uLight') Object.assign(U[k].value, v); else if (v && v.whole) U[k].value.forEach((x, i) => { [x.x, x.y, x.z, x.w] = v.whole[i]; }); else if (Array.isArray(v)) U[k].value.forEach((x, i) => { x.w = v[i]; }); else U[k].value = v; }
}

/** A drum as separate strokes. The analyser's drum value fades slowly and would fill the dark that makes a beat a beat, so each rise becomes one
 *  short stroke; a slow heavy beat (long since the last) strikes wider than a fast light one. Once the beat is felt (phase 0..1, lock 0..1) the strokes
 *  that fall on it are the bright ones, and what falls between is an undertone; and while
 *  drums play (0..1) every felt beat strikes, heard or not (a kick is often buried in the bass, and a listener nods all the same). A machine's beat is strict (1); a break's
 *  hits between the beats are the point of it (0). step(dt, value 0..1) returns the stroke now, 0..1. */
export function createStroke() {
  let low = 0, age = 9, gap = 1, hit = 0, out = 0, was = 0, beatAge = 9;
  return { get age() { return age; }, step(dt, v, phase = 0, lock = 0, drums = 0, strict = 1) {
    age += dt; beatAge += dt; const beat = was > .6 && phase < .4 && lock > .4 && drums > .15 && beatAge > .2; was = phase; low = age < .1 ? v : Math.min(v, low + dt * .5);
    if (v - low > .16 && age > .13) { gap = Math.min(1.2, age); age = 0; low = v; const off = Math.abs(phase - Math.round(phase)); hit = (.7 + .3 * Math.min(1, v)) * (1 - (.3 + .5 * strict) * Math.min(1, lock * 1.4) * (1 - Math.exp(-((off / .13) ** 2)))); out = Math.max(out, hit); } else if (age > .025) out *= Math.exp(-dt / (.045 + .16 * Math.max(0, Math.min(1, (gap - .36) / .6))));
    if (beat) { gap = Math.min(1.2, beatAge); beatAge = 0; out = Math.max(out, .8 * Math.min(1, lock * 1.3) * Math.min(1, drums * 2)); age = Math.min(age, .02); }
    return out;
  } };
}
