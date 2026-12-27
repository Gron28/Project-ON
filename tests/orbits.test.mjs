import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createOrbits } from '../being/page/orbits.mjs';
import tune from '../being/tune.cjs';

function setup() {
  const knobs = Object.fromEntries(tune.TUNE.flatMap(([, rows]) => rows.map(row => [row[0], row[5]])));
  const U = {
    uRes: { value: new THREE.Vector2(320, 240) },
    uFeel: { value: new THREE.Vector4(.6, .3, .5, 0) },
    uAccent: { value: new THREE.Vector4() }, uBrew: { value: new THREE.Vector4() },
    uKick: { value: 0 }, uHide: { value: 0 }, uAwake: { value: 1 }
  };
  const targets = [], passes = [];
  const renderer = {
    extensions: { has: () => true },
    setRenderTarget: target => targets.push(target),
    render: scene => passes.push(scene)
  };
  const orbits = createOrbits(THREE, renderer, new THREE.OrthographicCamera(), U);
  const mix = { bass: .4, lead: .2, pads: .5 };
  const update = (dt = .02, visible = true) => {
    orbits.step(dt, knobs, mix, { sparks: visible, rings: visible });
    orbits.draw();
  };
  return { U, targets, passes, knobs, update, mix };
}

test('an attack reaches the next draw while the orbit changes continuously', () => {
  const { U, knobs, passes, update, mix } = setup();
  assert.equal(knobs.orbit, 1);
  update();
  const { motion, music } = passes[0].children[0].material.uniforms;
  const previous = motion.value.clone();
  U.uAccent.value.set(.9, .6, .7, .4);
  mix.lead = 1;
  update();
  assert.equal(music.value.x, .9);
  assert.equal(music.value.y, .4);
  assert.equal(music.value.z, .6);
  assert.equal(music.value.w, .7);
  assert.ok(motion.value.z > previous.z && motion.value.z - previous.z < .05);
  assert.ok(motion.value.x > previous.x);
  const held = motion.value.clone();
  update(0);
  assert.deepEqual(motion.value, held);
});

test('the light field is reused on resize and optional layers switch independently of the body', () => {
  const { U, targets, passes, update } = setup();
  update();
  assert.equal(targets[0].width, 320);
  assert.equal(targets[1], null);
  const [sheet, rings, stars] = passes[0].children;
  assert.ok(sheet.visible && rings.visible && stars.visible);
  U.uRes.value.set(480, 360);
  update(.016, false);
  assert.equal(targets[2], targets[0]);
  assert.equal(targets[2].height, 360);
  assert.equal(targets[3], null);
  assert.equal(passes[0], passes[2]);
  assert.ok(sheet.visible && !rings.visible && !stars.visible);
});
