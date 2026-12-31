// GLSL reads top to bottom: a uniform used before the line that declares it does not compile, and the body is simply not there
import test from 'node:test'; import assert from 'node:assert/strict';
import { bodyFragment } from '../being/page/shaders.mjs'; import { nearFragment, seekFragment } from '../being/page/body-seek.mjs'; import { directionFragment } from '../being/page/body-direction.mjs';
const body = bodyFragment({ EXT: { shader: { decl: '', screen: '', bubbles: '' } }, NOTES: 12, ND: 14, NT: 4, NS: 5, TP: 11 });
for (const [name, src] of Object.entries({ body, near: nearFragment(body), seek: seekFragment(body), direction: directionFragment(body) })) test(name + ': every uniform is declared once, before it is used', () => {
  const s = src.replace(/\/\/[^\n]*/g, (c) => ' '.repeat(c.length)).replace(/\/\*[\s\S]*?\*\//g, (c) => ' '.repeat(c.length)), at = new Map();
  for (const m of s.matchAll(/\buniform\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+([^;]+);/g)) for (const part of m[1].split(',')) { const id = part.trim().match(/^\w+/)[0]; assert.ok(!at.has(id), id + ' is declared twice'); at.set(id, m.index); }
  assert.ok(at.size > 60);
  for (const m of s.matchAll(/\bu[A-Z]\w*/g)) { assert.ok(at.has(m[0]), m[0] + ' is never declared'); assert.ok(m.index >= at.get(m[0]), m[0] + ' is used before it is declared'); }
});
