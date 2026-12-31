// A short ordered phrase of 100 ms ear spectra, not a vote by section
// label. Only the current song lives here. No PCM or GPU resources.
const BANDS = 28, WINDOW = 32, HISTORY = 3600, GAP = 54;
const clamp = x => Math.max(0, Math.min(1, x));

export function createReprise() {
  const bank = new Float32Array(HISTORY * BANDS), pictures = new Array(HISTORY);
  const valid = new Uint8Array(HISTORY);
  let samples, quiet, hits, confidence, offset, mix, run, target, lastMatch, unheard;
  function reset() {
    valid.fill(0); pictures.fill(null);
    samples = quiet = hits = confidence = offset = mix = run = lastMatch = unheard = 0;
    target = null;
  }
  reset();
  function distance(a, b) {
    let d = 0;
    a = a % HISTORY * BANDS; b = b % HISTORY * BANDS;
    for (let i = 0; i < BANDS; i++) {
      const x = bank[a + i] - bank[b + i];
      d += x * x;
    }
    return d;
  }
  function match(t) {
    // Contrast relative to this phrase, not absolute loudness. Reject
    // flat spectra and short cyclic beats before searching the history.
    let contrast = 0;
    for (let i = 0; i < 16; i++) contrast += distance(t-i, t-i-13);
    contrast /= 16;
    if (contrast < .002) return 0;
    for (let lag = 3; lag <= 10; lag++) {
      let diff = 0;
      for (let i = 0; i < 20; i++) diff += distance(t-i, t-i-lag);
      if (diff < 20 * contrast * .09) return 0;
    }
    // A bar-long ostinato can have a rich spectrum and still be the same
    // uninterrupted groove. Require almost exact repetition across three
    // cycles, so a melodic variation over the same drum track survives.
    for (let lag = 11; lag <= 20 && 3 * lag <= run; lag++) {
      const tolerance = 2 * lag * contrast * .003;
      let diff = 0;
      for (let i = 0; i < 2 * lag && diff < tolerance; i++) diff += distance(t-i, t-i-lag);
      if (diff < tolerance) return 0;
    }
    let best = 0, limit = WINDOW * Math.min(.061, contrast * .34);
    const end = Math.min(HISTORY - WINDOW, t - WINDOW + 1);
    for (let lag = GAP; lag <= end; lag++) {
      if (!valid[(t-lag) % HISTORY]) continue;
      let error = 0;
      // Interleave time samples for fast rejection of unrelated phrases.
      // A tie (especially zero) is only valid after checking the entire window.
      for (let j = 0; j < WINDOW && error <= limit; j++) {
        const i = (j * 11) % WINDOW;
        error += distance(t-i, t-lag-i);
      }
      if (error <= limit && (!best || error < limit || lag === offset)) {
        best = lag;
        limit = error;
      }
    }
    return best;
  }
  function hear(frame, picture) {
    unheard = 0;
    const t = samples++, index = t % HISTORY, start = index * BANDS;
    let sum = 0;
    for (let i = 0; i < BANDS; i++) sum += frame.amp[i] ** 2;
    if (!(frame.level > .008 && sum > 1e-8)) {
      // A brief rest is part of a rhythm. Keep its time slot but don't
      // let silence alone confirm a match or repeat the previous spectrum.
      bank.fill(0, start, start + BANDS);
      if (++quiet > 3 || !run) {
        valid[index] = 0; pictures[index] = null;
        run = confidence = offset = 0;
        if (quiet >= 60) reset();
        return;
      }
    } else {
      quiet = 0;
      const gain = 1 / Math.sqrt(sum);
      for (let i = 0; i < BANDS; i++) bank[start+i] = frame.amp[i] * gain;
    }
    pictures[index] = picture;
    valid[index] = ++run >= WINDOW ? 1 : 0;
    if (!valid[index] || t < GAP + WINDOW - 1) return;
    if (!quiet && t - lastMatch >= 2) {
      const lag = match(t);
      if (!lag) { confidence = clamp(confidence - .38); lastMatch = t; }
      else {
        const aligned = Math.abs(lag - offset) <= 1 && t - lastMatch <= 4;
        confidence = aligned ? clamp(confidence + .32) : .25;
        offset = lag;
        lastMatch = t;
        if (confidence >= .8) hits++;
      }
    }
    if (confidence >= .8) target = pictures[(t-offset) % HISTORY] ?? target;
  }
  function step(dt) {
    // The ear stops publishing during self-song or an input interruption.
    // Keep completed memories but never stitch the two sides into a phrase.
    unheard += dt;
    if (unheard > .45) run = confidence = offset = 0;
    const goal = target && confidence >= .8 ? .93 : 0;
    mix += (goal - mix) * -Math.expm1(-dt / (goal ? .32 : .24));
    if (!goal && mix < .001) { mix = 0; target = null; }
    return mix;
  }
  return { reset, hear, step, get target() { return target; }, get mix() { return mix; },
    status: () => ({ samples, confidence, offset, hits, mix }) };
}
