// node pruebas/mi-voz.prueba.js — grabar mi voz en la práctica: afinación, pedazos por parte y en qué canal queda.
const { away, verdict, runs, place, score, span } = require('../js/mi-voz.js'), assert = require('assert');
assert.strictEqual(away(72, 60), 0); assert.strictEqual(away(59, 60), -1); assert.strictEqual(away(48.3, 60).toFixed(1), '0.3');
assert.strictEqual(verdict(.3), 'Afinado'); assert.strictEqual(verdict(1), 'Un poco alto'); assert.strictEqual(verdict(-2), 'Muy bajo');
// ocho tiempos del verso desde el compás 3 y cinco del coro: el último compás va completo aunque se cante la mitad
const m = (key, bar, n) => Array.from({ length: n }, (_, i) => ({ key, bar: bar + Math.floor(i / 4), beat: i % 4 }));
assert.deepStrictEqual(runs([...m('v', 2, 8), ...m('c', 0, 5)]), [{ key: 'v', from: 2, at: 0, beats: 8, bars: 2 }, { key: 'c', from: 0, at: 8, beats: 5, bars: 2 }]);
assert.strictEqual(runs([...m('v', 0, 4), ...m('v', 0, 4)]).length, 2); assert.deepStrictEqual(runs([]), []);
// nunca encima de la voz que ya traía la canción
const l = (id, x) => ({ id, empty: false, mine: false, busy: false, ...x });
assert.deepStrictEqual(place([l('voz')]), { id: '', old: '' }); assert.deepStrictEqual(place([]), { id: '', old: '' }); assert.deepStrictEqual(place([l('voz', { empty: true })]), { id: 'voz', old: '' });
assert.deepStrictEqual(place([l('voz'), l('voz2', { mine: true })]), { id: 'voz2', old: '' }); assert.deepStrictEqual(place([l('voz', { mine: true, busy: true })]), { id: '', old: 'voz' });
assert.strictEqual(score(new Map([['a', { in: 9, out: 3 }]])), 75); assert.strictEqual(score(new Map()), null);
assert.strictEqual(span(['Verso 1', 'Verso 1', 'Coro']), 'Verso 1 a Coro'); assert.strictEqual(span(['Coro']), 'Coro');
console.log('TODO BIEN');
