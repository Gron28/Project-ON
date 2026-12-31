// the direction layers (being/page/body-direction.mjs) are cut from the body's own map(): they must keep following it
import test from 'node:test'; import assert from 'node:assert/strict';
import { bodyFragment } from '../being/page/shaders.mjs'; import { directionLayers, withDirection, directionFragment, faceSize } from '../being/page/body-direction.mjs';
const src = bodyFragment({ EXT: { shader: { decl: '', screen: '', bubbles: '' } }, NOTES: 12, ND: 14, NT: 4, NS: 5, TP: 11 });
const fn = (name) => src.slice(src.indexOf('float ' + name + '( vec3 p ) {'), src.indexOf(name === 'map' ? 'uniform highp samplerCube uDir' : '#ifdef DIR_CUBE'));
const LAYERS = ['shDisp(', 'hitWaves(', 'uCyA *', 'uRegP[', 'morphRelief(', 'jRelief(', 'skinHeight(', 'caSoft('];
test('mapD() is map() with every direction layer read from the cube, and nothing else changed', () => {
  const a = fn('map'), b = fn('mapD'); for (const l of LAYERS) { assert.ok(a.includes(l), l); assert.ok(!b.includes(l), l); }
  const { block, song } = directionLayers(a), i = a.indexOf(block), j = b.indexOf(song);
  assert.equal(b.slice(0, j).replace('mapD', 'map'), a.slice(0, i)); assert.ok(b.endsWith(a.slice(i + block.length).trimEnd() + '\n  ') || b.includes(a.slice(i + block.length).trimEnd()));
  assert.equal(b.split('textureLod( uDir').length, 2);
});
test('the cube holds each layer once, unfaded, and never reads itself', () => {
  const s = directionFragment(src), main = s.slice(s.indexOf('  void main() {')); for (const l of LAYERS) assert.equal(main.split(l).length, 2, l);
  assert.ok(main.includes('float d = 0.;')); assert.ok(!main.includes('( uDir,')); assert.ok(!main.includes('uSongTex'));
});
test('the slope the light shows comes from the layers themselves', () => {
  const n = src.slice(src.indexOf('vec3 normalAt'), src.indexOf('vec3 normalAt') + 700); assert.ok(n.includes('map( p + e')); assert.ok(!n.includes('mapD'));
});
test('a layer that fades otherwise is refused, not drawn wrong', () => {
  assert.throws(() => directionLayers(fn('map').replace('hitWaves( normalize( p ) ).x * smoothstep( .25', 'hitWaves( normalize( p ) ).x * smoothstep( .2')), /body-direction/);
  assert.throws(() => withDirection('void main() {}'), /body-direction/);
});
test('the cube follows the size the body is drawn at', () => { assert.equal(faceSize(640), 192); assert.equal(faceSize(100), 96); assert.equal(faceSize(4000), 256); });
