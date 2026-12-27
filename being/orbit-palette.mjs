import { ELEMENT_ID, MATERIAL_LIGHT, PLANET_ID, SECTOR_ID } from './materials.mjs';
import { SECTORS } from './cosmos/tables.mjs';

// Fire, water, air and earth in each material. Shared by the shell, forms
// and echoes. Entries 17–28 cycle through fire, earth, air and water.
export const ESSENCE = [[0, .6, .2, .2], [0, .4, .6, 0], [0, .5, 0, .5], [.3, 0, 0, .7], [0, .5, .5, 0], [.5, 0, .5, 0],
  [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1],
  [0, .2, 0, .8], [.4, 0, .6, 0], [.8, 0, 0, .2], [.7, 0, .3, 0], [0, .5, 0, .5], [0, .5, .5, 0], [0, .8, .2, 0],
  ...Array.from({ length: 12 }, (_, i) => [[1, 0, 0, 0], [0, 0, 0, 1], [0, 0, 1, 0], [0, 1, 0, 0]][i % 4]),
  [0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [1, 0, 0, 0], [.5, 0, .5, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];

// Follow the existing stone order from C through B. Each sign couples a
// pitch class to its element and to the same ruler used by the metal shader.
const rulers = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
export const signs = SECTORS.map(({ element }, i) => ({
  stone: SECTOR_ID[i], element: ELEMENT_ID[element], metal: PLANET_ID[rulers[i]],
}));
const unit = x => Math.min(1, Math.max(0, x));
const rate = (dt, tau) => -Math.expm1(-dt / tau);
const mix = (a, b, k) => a + (b - a) * k;

export function createOrbitPalette() {
  const elements = new Float32Array([0, .6, .2, .2]);
  const metals = new Float32Array(7), notes = new Float32Array(12);
  const ground = new Float32Array(4), orbit = new Float32Array(7);
  const alloy = new Float32Array(3), mineral = new Float32Array(3);
  const state = {
    elements, metals, notes, alloy, mineral,
    phase: 0, amount: 0, lift: 0, twist: 0, contact: 0,
    step(dt, aff, shown, pitch, feel, strength) {
      const k = rate(dt, .44), rise = rate(dt, .08), release = rate(dt, .69);
      state.amount = mix(state.amount, unit(strength), rate(dt, .24));
      ground.fill(0);
      orbit.fill(0);
      // Project the visible mixture onto all four elements, including gems.
      for (let i = 0; i < shown.length; i++) {
        if (shown[i] <= 0) continue;
        for (let j = 0; j < 4; j++) ground[j] += shown[i] * ESSENCE[i][j];
      }
      for (let j = 0; j < 4; j++) ground[j] += .55 * aff[6 + j] ** 2;
      for (let j = 0; j < 7; j++) orbit[j] = aff[10 + j] ** 2 + shown[10 + j];
      // Let a chord dissolve over the next notes. Sounded stones and sky
      // affinities can both tint a cell even outside the four shader slots.
      for (let i = 0; i < 12; i++) {
        const { stone, element, metal } = signs[i];
        const target = unit(.78 * pitch[i] + .47 * aff[stone] + shown[stone]);
        notes[i] = mix(notes[i], target, target > notes[i] ? rise : release);
        const w = notes[i] ** 2;
        ground[element - 6] += .72 * w;
        orbit[metal - 10] += .95 * w;
        const pull = state.amount * w;
        aff[element] += .18 * pull;
        aff[metal] += .24 * pull;
        aff[stone] += .14 * pull;
      }
      const drive = feel.drive, heat = feel.tension;
      ground[0] += .84 * drive * heat;
      ground[1] += .46 * (1 - drive);
      ground[2] += .42 * heat * (1 - drive);
      ground[3] += .46 * drive * (1 - heat);
      orbit[2] += drive * heat;
      orbit[3] += drive * Math.max(0, feel.warmth);
      orbit[6] += (1 - drive) * (1 - heat);
      let total = 0;
      for (let i = 0; i < 4; i++) total += ground[i];
      let squares = 0;
      for (let i = 0; i < 4; i++) {
        elements[i] = mix(elements[i], ground[i] / total, k);
        squares += elements[i] ** 2;
      }
      total = 0;
      for (let i = 0; i < 7; i++) total += orbit[i];
      for (let i = 0; i < 7; i++) metals[i] = mix(metals[i], orbit[i] / Math.max(.001, total), k);
      // Keep mineral and metal colours separate so they can interleave
      // spatially. Squared weights preserve saturated colours in a chord.
      tint(elements, 6, mineral);
      tint(metals, 10, alloy);
      const [fire, water, air, earth] = elements;
      const [saturn, jupiter, mars, sun, venus, mercury, moon] = metals;
      state.contact = unit((1 - squares) * 1.333333);
      state.lift = air + jupiter + .5 * sun - earth - saturn;
      state.twist = fire + mercury + mars - water - venus - moon;
      // Integrate velocity. A change of ruler never resets the flow.
      state.phase += dt * state.amount * (.38 + drive + .65 * mercury + .42 * fire + .28 * feel.attack);
      return state;
    },
  };
  return state;
}

function tint(weights, offset, rgb) {
  rgb.fill(0);
  let total = 0;
  for (let i = 0; i < weights.length; i++) {
    const w = weights[i] ** 2;
    total += w;
    for (let c = 0; c < 3; c++) rgb[c] += w * MATERIAL_LIGHT[offset + i][c];
  }
  // Restore chroma after averaging. Keep the brightest channel unchanged.
  const peak = Math.max(...rgb);
  for (let c = 0; c < 3; c++) rgb[c] = rgb[c] ** 2 / Math.max(.000001, total * peak);
}

// A sky update can replace the hour, rising sign and Sun together. Fade the
// influence and its RGB separately so joining/leaving never passes through black.
export function createSkyBlend() {
  const channel = () => ({ rgb: new Float32Array(3), w: 0 });
  const light = channel(), metal = channel(), mem = channel(), nuc = channel(), cyto = channel();
  const mat = new Float32Array(ESSENCE.length);
  function fade(out, rgb, weight, k) {
    if (rgb) {
      const a = out.w < .0001 ? 1 : k;
      for (let i = 0; i < 3; i++) out.rgb[i] = mix(out.rgb[i], rgb[i], a);
    }
    out.w = mix(out.w, weight ?? 0, k);
    if (!rgb && out.w < .0001) out.w = 0;
  }
  return {
    light, metal, mem, nuc, cyto, mat,
    step(dt, sky) {
      const k = rate(dt, 1.55), stains = sky?.stains;
      fade(light, sky?.light?.rgb, sky?.light?.w, k);
      fade(metal, sky?.metal?.rgb, sky?.metal?.w, k);
      fade(mem, stains?.mem, stains?.w, k);
      fade(nuc, stains?.nuc, stains?.w, k);
      fade(cyto, stains?.cyto, stains?.w, k);
      for (let i = 0; i < mat.length; i++) mat[i] = mix(mat[i], sky?.mat?.[i] ?? 0, k);
    },
  };
}
