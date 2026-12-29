// node pruebas/tablatura.prueba.js — cada nota en su cuerda y su traste.
const assert = require('assert'), { place } = require('../js/tablatura.js'), G = [64, 59, 55, 50, 45, 40], U = [69, 64, 60, 67], B = [43, 38, 33, 28];
const pcs = (open, p) => p.map((s) => (open[s.k] + s.f) % 12), same = (open, m) => assert.deepStrictEqual(pcs(open, place(m, open)), m.map((x) => x % 12));
const song = [69, 72, 76, 74, 74, 72, 71, 74, 67, 69, 72, 74];
[G, U, B].forEach((o) => { same(o, song); same(o, [40, 90, 61, 30]); });
// toda la melodía se mueve junta de octava: los saltos entre notas son los de la canción
const p = place(song, G), real = p.map((s) => G[s.k] + s.f); real.forEach((m, i) => assert.strictEqual(m - real[0], song[i] - song[0]));
assert(p.every((s) => s.f <= 7), 'queda en un lugar cómodo'); assert(p.slice(1).every((s, i) => !s.f || !p[i].f || Math.abs(s.f - p[i].f) <= 4), 'la mano casi no salta');
assert.deepStrictEqual(place([], G), []); assert(place(Array.from({ length: 2000 }, (_, i) => 60 + i % 13), G).every(Boolean));
{ const { hands } = require('../js/tablatura.js'), name = (g, o = G) => hands(g, o).map((x) => o.map((_, k) => { const s = x.find((y) => y && y.k === k); return s ? s.f : 'x'; }).reverse().join(''));
  // un arpegio de Mi menor sale con las cuerdas al aire; los acordes, en su forma de siempre
  assert.deepStrictEqual(name([[40], [55], [59], [64], [59], [55]]), ['0xxxxx', 'xxx0xx', 'xxxx0x', 'xxxxx0', 'xxxx0x', 'xxx0xx']);
  assert.deepStrictEqual(name([[40, 47, 52, 55, 59, 64]]), ['022000']); assert.deepStrictEqual(name([[48, 52, 55, 60, 64]]), ['x32010']); assert.deepStrictEqual(name([[41, 48, 53, 57, 60, 65]]), ['133211']);
  assert.strictEqual(hands([[40, 41]], G)[0].filter(Boolean).length, 1); assert(hands([[20], [110]], G).every((x) => x[0])); assert.deepStrictEqual(hands([], G), []);
  const t = Date.now(); hands(Array.from({ length: 3000 }, (_, i) => [40 + i % 20, 55 + i % 13, 64 + i % 7]), G); assert(Date.now() - t < 4000, 'rápido'); }
console.log('TODO BIEN');
