// One set of accents for the shell, reflections and particles. drumHit already
// reconciles predictions with heard hits. Coalesce any arrivals in one frame.
const unit = x => Math.max(0, Math.min(1, x));
const follow = (x, target, dt, attack, release) =>
  x + (target - x) * -Math.expm1(-dt / (target > x ? attack : release));

export function createResonance() {
  const pending = { kick: 0, snare: 0, hat: 0 };
  const state = {
    kick: 0, snare: 0, hat: 0, bass: 0, flow: 0, phase: 0, pan: 0, rebound: 0,
    strikes: { kick: 0, snare: 0, hat: 0 },
    hit(type, strength) {
      if (Object.hasOwn(pending, type) && Number.isFinite(strength))
        pending[type] = Math.max(pending[type], unit(strength));
    },
    step(dt, sound, pan, gain, react) {
      // A falling edge is never a second hit. Keep the tail separate from
      // the one-frame impulse so fast rhythms don't become a constant spray.
      const gate = unit(gain) * unit((sound.level - .015) * 18);
      for (const key of ['kick', 'snare', 'hat']) {
        const tau = key === 'kick' ? .145 : key === 'snare' ? .105 : .055;
        const peak = pending[key] * gate;
        state.strikes[key] = peak;
        state[key] = Math.max(peak, state[key] * Math.exp(-dt * react / tau));
        pending[key] = 0;
      }
      state.rebound = follow(state.rebound, state.kick, dt, .075, .16);
      state.bass = follow(state.bass, gate * unit(sound.bass), dt, .045, .23);
      state.flow = follow(state.flow, gate * unit(.8 * sound.lead + .65 * sound.pads + .45 * sound.centroid), dt, .11, .5);
      state.pan = follow(state.pan, pan * gate, dt, .14, .14);
      state.phase = (state.phase + dt * (.23 + 1.9 * state.flow + state.bass + .9 * state.snare)) % (2 * Math.PI);
    },
  };
  return state;
}
