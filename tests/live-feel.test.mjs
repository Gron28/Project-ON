import test from 'node:test';
import assert from 'node:assert/strict';
import { createLiveFeel, chordColour } from '../being/live-feel.mjs';
import { createAnalyzer } from '../being/analysis.mjs';
import { TAP_FRAMES, WORKLET } from '../being/page/input.mjs';
import vm from 'node:vm';

const tone = (freq, n, level = .25) =>
  Float32Array.from({ length: n }, (_, i) => level * Math.sin(i * 2 * Math.PI * freq / 48000));

function instrument() {
  const monitor = createLiveFeel();
  const an = createAnalyzer({ monitor, suppressKickSpill: true });
  return { an, monitor };
}

test('first audible block reaches the response at the selected sync cursor, before an FFT', () => {
  const { an, monitor } = instrument();
  an.push(tone(70, 1024));
  an.analyseUpTo(191);
  assert.equal(monitor.attack, 0);
  an.analyseUpTo(192);
  assert.ok(monitor.attack > .9 && monitor.thump > .4);
  assert.equal(an.state.level, 0);
  assert.deepEqual(an.drain(), []);
  an.analyseUpTo(192);
  assert.equal(monitor.attack, 1);
});

test('attack envelopes are independent of capture packet size and reject a sustained tone', () => {
  const buffer = tone(60, 48000);
  function run(size) {
    const { an, monitor } = instrument();
    for (let i = 0; i < buffer.length; i += size) {
      an.push(buffer.subarray(i, i + size));
      an.analyseUpTo(an.total);
    }
    return monitor;
  }
  const fine = run(128), coarse = run(960);
  assert.equal(fine.level, coarse.level);
  assert.equal(fine.attack, coarse.attack);
  assert.ok(fine.attack < .01);
});

test('dark and bright attacks excite different surfaces', () => {
  const { an, monitor } = instrument();
  an.push(tone(7300, 192));
  an.analyseUpTo(192);
  assert.ok(monitor.edge > .8 && monitor.thump < .02);
  an.push(new Float32Array(9600));
  an.analyseUpTo(an.total);
  assert.equal(monitor.attack, 0);
  an.analyseUpTo(0);
  assert.equal(monitor.level, 0);
});

test('thirds affect warmth only with harmonic support', () => {
  const chord = (...ns) => chordColour(Array.from({ length: 12 }, (_, i) => Number(ns.includes(i))));
  assert.equal(chord(0, 4, 7), 1);
  assert.equal(chord(0, 3, 7), -1);
  assert.equal(chord(0, 7), 0);
  assert.equal(chord(0, 4), 0);
  assert.equal(chord(0, 3, 4, 7), 0);
});

test('the current phrase changes drive with or without the local mood model and releases on disconnect', () => {
  function play(freq, model) {
    const { an, monitor } = instrument();
    const pcm = tone(freq, 48000);
    for (let i = 0; i < pcm.length; i += 480) {
      an.push(pcm.subarray(i, i + 480));
      an.analyseUpTo(an.total);
      monitor.step(.01, an.state, model, false);
    }
    return { an, monitor };
  }
  const slow = play(420).monitor;
  const { an, monitor } = play(7400);
  assert.ok(monitor.tension > slow.tension + .25);
  assert.ok(monitor.drive > slow.drive + .12);
  assert.ok(play(420, { arousal: .7, valence: .9 }).monitor.warmth > slow.warmth + .2);
  for (let i = 0; i < 120; i++) monitor.step(1 / 60, an.state, null, true);
  assert.ok(monitor.drive < .001 && monitor.attack === 0 && monitor.level === 0);
});

test('capture worklet sends complete stereo packets without losing samples at a boundary', () => {
  const packets = [];
  let Tap;
  vm.runInNewContext(WORKLET, {
    AudioWorkletProcessor: class { port = { postMessage: b => packets.push(b.slice()) }; },
    registerProcessor: (_, cls) => { Tap = cls; },
  });
  const tap = new Tap();
  const left = Float32Array.from({ length: TAP_FRAMES * 2 }, (_, i) => i);
  for (let i = 0; i < left.length; i += 111) tap.process([[left.subarray(i, i + 111)]]);
  assert.equal(packets.length, 2);
  assert.deepEqual(packets.flatMap(p => Array.from(p)), Array.from(left).flatMap(i => [i, i]));
});

test('at 60 Hz the first response beats the previous capture and FFT path on irregularly phased kicks', () => {
  // Sample-to-frame simulation. Includes packetization, excludes device and display latency.
  const samples = new Float32Array(48000 * 9);
  const marks = [];
  for (let j = 1; j <= 16; j++) {
    const start = 2048 + j * 23737;
    marks.push(start);
    for (let i = 0; i < 9000; i++) {
      const t = i / 48000;
      samples[start + i] = .6 * Math.sin(2 * Math.PI * (50 * t + 2.7 * (1 - Math.exp(-45 * t)))) * Math.exp(-24 * t);
    }
  }
  function measure(packet, fast) {
    const { an, monitor } = instrument();
    const delays = [];
    for (let now = 800; now <= samples.length; now += 800) {
      const end = now - now % packet;
      an.push(samples.subarray(an.total, end));
      an.analyseUpTo(end);
      const drum = an.drain().some(e => e.type === 'kick');
      const start = marks[delays.length];
      if (now >= start && (fast ? monitor.attack > .2 : drum)) delays.push((now - start) / 48);
    }
    assert.equal(delays.length, marks.length);
    return delays.reduce((a, b) => a + b, 0) / delays.length;
  }
  const before = measure(1024, false);
  const after = measure(TAP_FRAMES, true);
  assert.ok(after < 16.67 && after < before, `mean time to first response: ${before} -> ${after} ms`);
});
