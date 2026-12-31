// the search pass (being/page/body-seek.mjs) is cut from the body's own shader: it must keep following it
import test from 'node:test'; import assert from 'node:assert/strict';
import { bodyFragment } from '../being/page/shaders.mjs'; import { seekFragment, nearFragment, TILE, FINE } from '../being/page/body-seek.mjs';
const src = bodyFragment({ EXT: { shader: { decl: '', screen: '', bubbles: '' } }, NOTES: 12, ND: 14, NT: 4, NS: 5, TP: 11 });
test('the search pass keeps every part of the body and drops its surface layers', () => {
  const s = seekFragment(src), map = s.slice(s.indexOf('float map( vec3 p )'), s.indexOf('vec3 normalAt'));
  for (const part of ['shellTh( p )', 'uL[ i ]', 'uD[ i ]', 'uS[ i ]', 'uT[', 'wRings( p )', 'serpentD( p )', 'uWob']) assert.ok(map.includes(part), part);
  for (const layer of ['hitWaves', 'skinHeight', 'morphRelief(', 'riseBody', 'uTB[ i ].xyz']) assert.ok(!map.includes(layer), layer);
  assert.equal(s.split('void main()').length, 2);
});
test('the body reads the search pass at its own tile size, and both keep the same clearance', () => {
  assert.ok(src.includes('ivec2( gl_FragCoord.xy / uPreOn ), 0 )')); 
  const m = src.match(/clamp\( disp, mix\( - \.12, - ([.\d]+) \* clamp\( thickness, 0\., ([.\d]+) \), uStudio \), \.12 \)/); assert.ok(m); assert.ok(m[1] * m[2] <= .12 + 1e-9);   // relief never reaches further than .12 either way
});
test('the second pass walks through the whole body, surface and all, at the body\'s own step', () => {
  const s = nearFragment(src), body = src.slice(0, src.indexOf('  void main() {'));
  assert.ok(s.startsWith(body)); assert.equal(s.split('void main()').length, 2); assert.equal(TILE % FINE, 0);
  const step = 'clamp( .8 - .36 * min( uChaos, 1.15 ) - uDisp * 3., .3, .8 )'; assert.ok(src.slice(body.length).includes(step)); assert.ok(s.slice(body.length).includes(step));
});
test('a body shader it does not understand is refused, not drawn wrong', () => assert.throws(() => seekFragment(src.replace('if ( d < .45 ) {', 'if ( d < .5 ) {')), /body-seek/));
