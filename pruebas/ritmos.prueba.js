// node pruebas/ritmos.prueba.js
const assert = require('assert'), R = require('../js/ritmos.js'), ids = R.PIECES.map((p) => p[0]);
// Cada ritmo listo: piezas que existen, compases enteros, algo que marque el pulso y sin pasos sueltos por fuera.
R.GENRES.forEach((g) => { assert(g.variants.length >= 2, g.id); g.variants.forEach((v) => {
  const p = R.preset(g.id, v), say = g.id + ' ' + v; assert([1, 2, 4].includes(p.bars), say); assert.deepStrictEqual(R.clean(p), p, say); assert(R.count(p) >= 6, say);
  Object.keys(p.hits).forEach((k) => assert(ids.includes(k), say + ' ' + k)); assert.strictEqual(R.expand(p, 8).length, R.count(p) * 8 / p.bars, say);
}); });
// La bulería: doce tiempos en un compás, con los acentos en 12, 3, 6, 8 y 10.
{ const b = R.expand(R.preset('flamenco', 'Bulería'), 1).filter((h) => h.id === 'palmaSeca').map((h) => Math.round(h.at * 3 / 4 * 100) / 100); assert.deepStrictEqual(b, [0, 3, 6, 8, 10]); assert(R.expand({ ...R.preset('flamenco', 'Bulería'), fill: 1 }, 2).filter((h) => h.at >= 28).every((h) => /^cajon/.test(h.id))); }
// El flamenco, frase de cuatro compases: los redobles caen en medio del paso, el cierre se calla y nada se pierde al guardar.
{ const pulso = (v, bars, k) => R.expand(R.preset('flamenco', v), bars).map((h) => [h.id, Math.round(h.at * k * 10) / 10]), de = (l, id) => l.filter((h) => h[0] === id).map((h) => h[1]);
  ['Rumba', 'Tangos', 'Bulería'].forEach((v) => assert.strictEqual(R.preset('flamenco', v).bars, 4, v));
  const bu = pulso('Bulería', 4, .75), ta = pulso('Tangos', 4, 1), ru = pulso('Rumba', 4, 1), re = pulso('Remate', 2, .75);
  assert(de(bu, 'cajonSuave').includes(38.5) && de(re, 'cajonAgudo').includes(13.5)); [bu, re].forEach((l) => assert(Math.max(...l.map((h) => h[1])) < (l === bu ? 46.1 : 22.1)));
  assert([60, 60.5, 61, 61.5, 62].every((k) => l60(k))); function l60(k) { return ru.some((h) => /^cajon/.test(h[0]) && Math.abs(h[1] - k) < .11); }
  assert([0, 1, 2, 3].every((b) => !de(ta, 'cajonAgudo').includes(b * 16) && [4, 8, 12].every((s) => de(ta, 'cajonAgudo').includes(b * 16 + s)))); // los tangos callan el uno
  const fin = (v) => R.expand({ ...R.preset('flamenco', v), fill: 2 }, 4).filter((h) => h.at >= 56); assert(Math.max(...fin('Bulería').map((h) => h.at)) < 61.4 && fin('Rumba').every((h) => h.at <= 62 && /^cajon/.test(h.id)));
  assert(R.expand({ ...R.preset('peru', 'Festejo'), fill: 2 }, 1).some((h) => h.at >= 14)); }
const p = R.preset('rock', 'Normal');
// El redoble solo cambia el final de la parte, y el platillo solo el comienzo.
const f = { ...p, fill: 2, crash: true }, a = R.expand(p, 4), b = R.expand(f, 4), cut = (l) => l.filter((h) => h.at > 0 && h.at < 56);
assert.deepStrictEqual(cut(a), cut(b)); assert(b.some((h) => h.id === 'crash' && h.at === 0)); assert(b.some((h) => h.id === 'tomLow' && h.at >= 60)); assert(!a.some((h) => h.id === 'tomLow'));
assert(R.expand({ ...R.preset('salsa', 'Suave'), fill: 1 }, 2).filter((h) => h.at >= 28).every((h) => ['bongo', 'conga', 'tumba'].includes(h.id)));
assert(R.expand({ ...R.preset('salsa', 'Normal'), fill: 1 }, 2).filter((h) => h.at >= 28).every((h) => h.id === 'timbal'));
assert(['salsa', 'cumbia', 'bolero'].every((g) => R.GENRES.find((x) => x.id === g).variants.every((v) => ['kick', 'snare'].every((id) => !R.preset(g, v).hits[id])))); // sin batería de rock
// Alargar repite, acortar deja el comienzo.
const two = R.resize(p, 2); assert.strictEqual(R.count(two), R.count(p) * 2); assert.deepStrictEqual(R.resize(two, 1).hits, p.hits);
// El vaivén: a tresillo, la segunda corchea cae a dos tercios del pulso.
assert(Math.abs(R.expand(R.preset('blues', 'Normal'), 1).find((h) => h.at > 2 && h.at < 3).at - 8 / 3) < 1e-9); assert.strictEqual(R.nearest(R.preset('blues', 'Normal'), 2.6), 2); assert.strictEqual(R.nearest(p, 15.7), 0);
// La boca entra encima y no borra; lo que pasa de cuatro compases se avisa.
let r = R.pour(p, [{ beat: 0, midi: 36, vel: .9 }, { beat: 1.02, midi: 38, vel: 5 }, { beat: 3.5, midi: 46 }, { beat: 1, midi: 99 }]); assert.strictEqual(r.pattern.bars, 1); assert.strictEqual(r.pattern.hits.hatOpen[14], .8); assert.strictEqual(r.pattern.hits.snare[4], 1); assert.strictEqual(r.pattern.hits.hatClosed[2], p.hits.hatClosed[2]); assert(!p.hits.hatOpen);
r = R.pour(R.blank(), [{ beat: 0, midi: 36 }, { beat: 9, midi: 38 }, { beat: 17, midi: 38 }]); assert.strictEqual(r.pattern.bars, 4); assert.strictEqual(r.left, 1); assert.strictEqual(r.added, 2);
r = R.pour(R.blank({ bars: 2 }), [{ beat: 0, midi: 36 }]); assert.deepStrictEqual(Object.keys(r.pattern.hits.kick), ['0', '16']);
// Basura guardada no rompe nada.
const c = R.clean({ bars: 7, kit: 'x', fill: 9, hits: { kick: { 0: NaN, 3: 4, 90: 1, a: 1 }, nada: { 0: 1 } } }); assert.deepStrictEqual(c.hits, { kick: { 3: 1 } }); assert.strictEqual(c.bars, 1);
assert.strictEqual(R.genreFor('worship'), 'ballad'); assert.strictEqual(R.genreFor('raro'), 'pop');
// Un solo libro: en salsa, cumbia y bolero, el ritmo del panel es golpe por golpe el de la banda, en el verso y en el coro.
{ const O = require('../js/orquesta.js'), same = (g, v, section, bars) => { const p = R.preset(g, v); assert.strictEqual(p.bars, bars, g + ' ' + v); for (let s = 0; s < bars * 16; s++) assert.deepStrictEqual(R.at(p, s, bars).map((h) => [h.id, h.vel]).sort(), O.percAt(g, section, Math.floor(s / 16), s % 16).sort(), g + ' ' + v + ' ' + s); };
  same('cumbia', 'Normal', 'verse1', 4); same('cumbia', 'Revuelo', 'chorus', 4); same('salsa', 'Normal', 'verse1', 1); same('salsa', 'Montuno', 'chorus', 1); same('bolero', 'Normal', 'verse1', 1); }
console.log('ritmos: todo bien (' + R.GENRES.reduce((n, g) => n + g.variants.length, 0) + ' ritmos)');
