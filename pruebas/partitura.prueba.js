// node pruebas/partitura.prueba.js — del tiempo tocado a la figura escrita.
const assert = require('assert'), { rhythm, stepOf } = require('../js/partitura.js'), G = (l) => l.map(([bar, beat, ...midis]) => ({ bar, beat, midis }));
const v = (l) => rhythm(G(l)).map((g) => [g.beat, g.value, g.three]);
assert.deepStrictEqual(v([[0, .02, 60], [0, .97, 62], [0, 2.03, 64]]), [[0, 1, false], [1, 1, false], [2, 2, false]]);
assert.deepStrictEqual(v([[0, 0, 60], [0, .52, 62], [0, .98, 64], [0, 1.74, 65], [0, 2, 67]]).map((x) => x[1]), [.5, .5, .75, .25, 2]);
// un arpegio en tresillos de negra: seis por compás
{ const r = rhythm(G([0, .68, 1.32, 2.01, 2.66, 3.35].map((b) => [0, b, 60]))); assert(r.every((g) => g.three && g.value === 1)); assert.strictEqual(r.length, 6); }
// lo que cae casi en el compás siguiente es de ese; dos golpes en el mismo lugar se juntan
{ const r = rhythm(G([[0, 3.97, 60], [1, .05, 64], [1, 2, 60]])); assert.deepStrictEqual(r[0].midis, [60, 64]); assert.deepStrictEqual(r[0].ids, [0, 1]); assert.strictEqual(r[0].bar, 1); }
assert.deepStrictEqual([64, 43, 60].map(stepOf), [30, 18, 28]); assert.deepStrictEqual(rhythm([]), []);
console.log('TODO BIEN');
