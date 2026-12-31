// Integrate speed over the visual clock, not wall time: freezes hold the pattern
// and a tempo change only affects the next step, even hours into a session.
export function advanceSurface(phase, elapsed, chaos, speed, arousal) {
  phase.x += elapsed * (.4 + 2.6 * chaos) * speed;
  phase.y += elapsed * (.6 + .8 * arousal);
  phase.z += elapsed * (.5 + .6 * arousal);
}

// One pressure field for the whole shell. The first two coefficients are
// cos(3a), sin(3a) scaled by midrange energy; z is the bass quadrupole.
export function createPressure() {
  let turn = 0, mid = 0, squeeze = 0, velocity = 0, sheen = 0;
  return function step(out, dt, kick, bass, lead, pads, hat, awake) {
    if (!(dt > 0)) return;
    const drive = Math.min(1, Math.max(0, awake));
    const target = drive * Math.min(1, .85 * kick + .32 * bass);
    // Damped spring solved for a held target, so a dropped frame can't
    // inject energy. The return stroke follows ~150 ms after the hit.
    const c = Math.cos(20 * dt), s = Math.sin(20 * dt), decay = Math.exp(-10 * dt);
    const delta = squeeze - target;
    squeeze = target + decay * (delta * c + (velocity + 10 * delta) * s / 20);
    velocity = decay * (velocity * c - (10 * velocity + 500 * delta) * s / 20);
    mid += (drive * Math.min(1, lead + .65 * pads) - mid) * -Math.expm1(-dt * 5);
    sheen += (drive * hat - sheen) * -Math.expm1(-dt * (hat > sheen ? 38 : 8));
    turn += dt * (.54 + 2.4 * mid + 1.6 * squeeze);
    const radius = .09 * drive + .16 * mid;
    out.x = radius * Math.cos(turn);
    out.y = radius * Math.sin(turn);
    out.z = .23 * Math.max(-.45, Math.min(1, squeeze));
    out.w = Math.min(1, sheen);
  };
}
