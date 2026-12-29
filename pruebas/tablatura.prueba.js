// node pruebas/tablatura.prueba.js — cada nota en su cuerda y su traste.
const assert = require('assert'), { place } = require('../js/tablatura.js'), G = [64, 59, 55, 50, 45, 40], U = [69, 64, 60, 67], B = [43, 38, 33, 28];
const pcs = (open, p) => p.map((s) => (open[s.k] + s.f) % 12), same = (open, m) => assert.deepStrictEqual(pcs(open, place(m, open)), m.map((x) => x % 12));
const song = [69, 72, 76, 74, 74, 72, 71, 74, 67, 69, 72, 74];
[G, U, B].forEach((o) => { same(o, song); same(o, [40, 90, 61, 30]); });
// toda la melodía se mueve junta de octava: los saltos entre notas son los de la canción
const p = place(song, G), real = p.map((s) => G[s.k] + s.f); real.forEach((m, i) => assert.strictEqual(m - real[0], song[i] - song[0]));
assert(p.every((s) => s.f <= 7), 'queda en un lugar cómodo'); assert(p.slice(1).every((s, i) => !s.f || !p[i].f || Math.abs(s.f - p[i].f) <= 4), 'la mano casi no salta');
assert.deepStrictEqual(place([], G), []); assert(place(Array.from({ length: 2000 }, (_, i) => 60 + i % 13), G).every(Boolean));
console.log('TODO BIEN');
