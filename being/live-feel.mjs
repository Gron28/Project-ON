// Visual response runs on the same sample cursor as the FFT. Short power
// windows can light a transient before there's enough evidence to name it.
// Never emit drum events here: one observed/predicted hit gets one animation.
const unit = x => Math.min(1, Math.max(0, x));
const signed = x => Math.min(1, Math.max(-1, x));
const rate = (dt, seconds) => -Math.expm1(-dt / seconds);

// Compare major/minor triads only where root AND fifth support the third.
// Chromatic clusters, lone notes and open fifths give no preference.
export function chordColour(notes) {
  let major = 0, minor = 0;
  for (let i = 0; i < 12; i++) {
    const fifth = Math.min(notes[i], notes[(i + 7) % 12]);
    major = Math.max(major, Math.min(fifth, notes[(i + 4) % 12]));
    minor = Math.max(minor, Math.min(fifth, notes[(i + 3) % 12]));
  }
  return (major - minor) / Math.max(.22, major, minor);
}

export function createLiveFeel(sr = 48000) {
  const block = Math.round(sr * .004), dt = block / sr;
  const bassK = rate(1 / sr, 1 / (2 * Math.PI * 165));
  const midK = rate(1 / sr, 1 / (2 * Math.PI * 2600));
  const fall = Math.exp(-dt / .052), refK = rate(dt, .085);
  const smooth = rate(dt, .054), release = rate(dt, .16), pace = rate(dt, .36);
  let cursor = 0, low = 0, mid = 0, mean = 0, ref = 0, previous = 0;
  let lock = 0, activity = 0, brightness = 0, weight = 0;
  // Retain recent pitch classes long enough to hear a broken chord.
  const chord = new Float32Array(12);
  let baseline = 0;
  const feel = {
    attack: 0, thump: 0, edge: 0, level: 0, drive: 0, warmth: 0, tension: 0,
    read(ring, mask, end) {
      // Don't replay a stale attack on a sync change or after a suspended tab.
      if (end < cursor || end - cursor > sr * .12) {
        cursor = Math.max(0, end - block);
        low = mid = mean = ref = previous = activity = brightness = weight = 0;
        feel.attack = feel.edge = feel.thump = feel.level = 0;
        chord.fill(0);
        lock = 3;
      }
      while (cursor + block <= end) {
        let sum = 0, bass = 0, high = 0;
        const stop = cursor + block;
        while (cursor < stop) {
          const x = ring[cursor++ & mask];
          low += bassK * (x - low);
          mid += midK * (x - mid);
          sum += x * x;
          bass += low * low;
          high += (x - mid) * (x - mid);
        }
        const rms = Math.sqrt(sum / block);
        const power = unit((rms - .0018) / (.027 + rms));
        const body = unit(bass / (sum + .0001));
        const air = unit(Math.sqrt(high / (sum + .0001)) * 1.6);
        // Compare to both a slow reference and the preceding block, to avoid
        // turning a crescendo or a held bass tone into a train of hits.
        const surge = unit((rms - 1.42 * ref) / (ref + .012))
          * unit((rms - 1.11 * previous) / (.45 * previous + .008));
        const hit = lock > 0 ? 0 : surge * unit(power * 1.5);
        if (hit > .2) lock = Math.round(.064 / dt);
        else if (lock > 0) lock--;
        feel.attack = Math.max(hit, feel.attack * fall);
        feel.thump = Math.max(hit * body, feel.thump * fall);
        feel.edge = Math.max(hit * air, feel.edge * fall);
        activity += pace * (Math.min(1, hit * 10) - activity);
        mean += smooth * (power - mean);
        brightness += smooth * (air * power - brightness);
        weight += smooth * (body * power - weight);
        feel.level += (power > feel.level ? .78 : release) * (power - feel.level);
        ref += refK * (rms - ref);
        previous = rms;
      }
    },
    step(seconds, sound, model, stale) {
      // Character and optional local mood inference add context, while the
      // current phrase remains audible in the motion even on a dense master.
      const active = stale ? 0 : unit(mean * 3);
      const tension = unit(.86 * brightness + .5 * sound.structure.tension + .28 * sound.character.roughness);
      const energy = unit(.27 * mean + .26 * weight + .37 * brightness + 4 * activity + .24 * sound.intensityAbs);
      const releaseNote = Math.exp(-seconds / .36);
      for (let i = 0; i < 12; i++) chord[i] = active > 0 ? Math.max(sound.notes[i], chord[i] * releaseNote) : 0;
      const hue = signed(.78 * chordColour(chord) + .65 * weight - .8 * brightness);
      // Keep contrast when the recording has a high, steady average level.
      baseline += rate(seconds, 1.25) * (active * energy - baseline);
      const contrast = unit(energy + .85 * baseline * (energy - baseline));
      const valid = model && Number.isFinite(model.arousal) && Number.isFinite(model.valence);
      const target = active * (valid ? .77 * contrast + .23 * unit(model.arousal) : contrast);
      feel.drive += rate(seconds, target > feel.drive ? .068 : .23) * (target - feel.drive);
      feel.tension += rate(seconds, .13) * (active * tension - feel.tension);
      feel.warmth += rate(seconds, .24) * (active * (valid ? .5 * hue + .5 * signed(model.valence) : hue) - feel.warmth);
      if (stale) feel.attack = feel.thump = feel.edge = feel.level = 0;
    },
  };
  return feel;
}
