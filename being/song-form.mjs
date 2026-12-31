// Three time scales: a repeatable arrangement of limbs, a changing posture
// from the phrase, and impulses that reach the renderer without posture lag.
const unit = x => Math.max(0, Math.min(1, x));
const rate = (dt, seconds) => -Math.expm1(-dt / seconds);
const turn = Math.PI * 2;
const fifths = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];

export function createSongForm() {
  const roots = new Float32Array(12), angles = new Float32Array(12);
  const reach = new Float32Array(12), radius = new Float32Array(12);
  const x = new Float32Array(12), y = new Float32Array(12), z = new Float32Array(12);
  let orientation = 0, tilt = 0, affinity = 0, phase = 0;
  let sustain = 0, orbiting = false, quiet = 0, density = 0;
  let anonymous = true, sampling = false, elapsed = 0, colour = 0, low = 0, harmony = 0;
  const f = {
    x, y, z, reach, radius, orbit: 0, strength: 0, hue: 0, weight: 0, lift: 0, spread: 0,
    kick: 0, snare: 0, hat: 0, rebound: 0, tone: 0, treble: 0,
    track(seed = null) {
      anonymous = sampling = seed == null;
      elapsed = colour = low = harmony = 0;
      // Stable even when the rest of the desktop creature has grown older.
      let s = seed >>> 0;
      const random = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
      const branches = 2 + Math.floor(random() * 4);
      orientation = turn * random();
      tilt = random() * 1.4 - .7;
      affinity = random();
      f.hue = random();
      for (let j = 0; j < 12; j++) {
        const a = turn * j / 12;
        angles[j] = a + orientation + .18 * Math.sin(branches * a + tilt);
        roots[j] = (.5 + .5 * Math.cos(branches * a + tilt)) ** 2;
      }
      sustain = quiet = density = phase = 0;
      orbiting = false;
    },
    step(dt, mix, ch, feel, hit, amount, orbitMode, controls) {
      const level = unit((feel.level - .025) * 5);
      quiet = level < .1 ? quiet + dt : 0;
      // With no media session, sample the opening once. A long rest
      // arms the next sample without re-rolling the body on every chord.
      if (anonymous && quiet > 2 && (!sampling || elapsed)) f.track();
      if (sampling && level > .3) {
        colour += dt * mix.centroid;
        low += dt * mix.bass;
        harmony += dt * ch.tonality;
        elapsed += dt;
        if (elapsed >= 1.6) {
          const code = Math.round(colour * 12 / elapsed) + 16 * Math.round(low * 12 / elapsed)
            + 256 * Math.round(harmony * 12 / elapsed);
          f.track(Math.imul(code, 2654435761));
          anonymous = true;
        }
      }
      const pulse = Math.max(hit.kick, hit.snare, hit.hat, feel.attack);
      density += (pulse - density) * rate(dt, .85);
      const k = rate(dt, .65);
      const bass = unit(.64 * ch.bassWeight * (controls?.mixBass ?? 1) + .36 * mix.bass);
      const air = unit(.57 * ch.brightness + .43 * mix.centroid);
      const singing = unit(.6 * mix.lead + .4 * mix.voice);
      f.weight += (bass * level - f.weight) * rate(dt, .29);
      f.lift += (singing * level - f.lift) * rate(dt, .13);
      f.treble += (air * level - f.treble) * rate(dt, .26);
      f.tone += (level * ch.tonality - f.tone) * k;
      f.strength += (level * amount - f.strength) * rate(dt, level > f.strength ? .33 : .5);
      f.spread += ((.28 * f.weight - .18 * f.lift + .18 * tilt) - f.spread) * k;
      f.kick = unit(Math.max(hit.kick, feel.thump * (controls?.mixKick ?? 1) * (controls?.react ?? 1))) * level * amount;
      f.snare = hit.snare * level * amount;
      f.hat = unit(Math.max(hit.hat, feel.edge * (controls?.mixHat ?? 1) * (controls?.react ?? 1))) * level * amount;
      f.rebound += (f.kick - f.rebound) * rate(dt, .108);
      phase += dt * level * (.19 + .54 * feel.drive + .52 * density);
      const slow = rate(dt, .33), rise = rate(dt, .053), fall = rate(dt, .24);
      for (let j = 0; j < 12; j++) {
        const a = angles[j], note = mix.notes[fifths[j]];
        const bend = a + .22 * Math.sin(phase + a * 2) + .24 * tilt * f.tone;
        const dx = Math.cos(bend) * (1 + f.spread);
        const dy = Math.sin(bend) * (1 - f.spread) + .53 * f.lift - .32 * f.weight;
        const dz = .48 * Math.sin(a * 3 + phase) + tilt * .5;
        const length = Math.hypot(dx, dy, dz);
        x[j] += (dx / length - x[j]) * slow;
        y[j] += (dy / length - y[j]) * slow;
        z[j] += (dz / length - z[j]) * slow;
        // Limbs retain their roots between notes. A new chord extends only
        // the corresponding pitch directions, even at constant loudness.
        const root = roots[j] * (.78 + .22 * Math.cos(phase * 1.6 + a));
        const target = level * (.135 * root + .22 * note) * (1 + .6 * f.lift + .45 * f.treble);
        reach[j] += (target - reach[j]) * (target > reach[j] ? rise : fall);
        radius[j] += (level * (.115 * root + .078 * note) * (1 + .5 * f.weight) - radius[j]) * rise;
      }

      // Only a long, airy sustained passage can dissolve into orbits.
      // Hysteresis keeps quiet gaps and individual attacks from flipping forms.
      const sustained = level > .36 && ch.tonality > .48 && mix.pads > .32 &&
        ch.roughness < .32 && ch.bassWeight < .55 &&
        (density < .17 || (ch.tonality > .85 && mix.pads > .75 && ch.roughness < .1 && density < .68));
      sustain = Math.max(0, Math.min(9, sustain + (sustained ? dt : -2 * dt)));
      if (sustain > 8 - 3 * affinity) orbiting = true;
      if (quiet > .45 || density > .72 || (density > .32 && ch.tonality < .75) || sustain < 2) orbiting = false;
      const target = orbitMode >= 1.5 || (orbitMode >= .5 && orbiting) ? 1 : 0;
      const speed = target ? .65 : 1.15;
      f.orbit = unit(f.orbit + Math.sign(target - f.orbit) * speed * dt);
    },
  };
  f.track();
  return f;
}
