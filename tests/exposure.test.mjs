import test from 'node:test'; import assert from 'node:assert/strict';
import { AIM, LEAST, exposureFor, adapt, meanOf } from '../being/page/exposure.mjs';
const curve = (x) => 1 - Math.exp(-x * 1.22);
test('a dim or ordinary body is left as it is', () => { for (const m of [0, .1, .3, AIM]) assert.equal(exposureFor(m), 1); });
test('the brighter the body, the further it closes, and never past its limit', () => {
  let last = 1; for (const m of [.6, .7, .8, .9, .99, 1]) { const e = exposureFor(m); assert.ok(e < last || e === LEAST, String(m)); assert.ok(e >= LEAST); last = e; }
});
test('measured through its own exposure it settles, and does not hunt', () => {
  for (const light of [.3, 1, 1.6, 3]) { let e = 1; const seen = []; for (let i = 0; i < 400; i++) { e = adapt(e, exposureFor(curve(light * e), e), .05); if (i > 300) seen.push(e); }
    assert.ok(Math.max(...seen) - Math.min(...seen) < 1e-3, String(light)); }
});
test('a louder body stays brighter than a quieter one', () => { const out = (l) => curve(l * exposureFor(curve(l))); assert.ok(out(1.8) > out(1) && out(1) > out(.4)); });
test('a picture without a body says nothing', () => { const px = new Uint8Array(1024); assert.equal(meanOf(px), 0); assert.equal(exposureFor(meanOf(px)), 1); px.fill(200); assert.equal(meanOf(px), 1); });
