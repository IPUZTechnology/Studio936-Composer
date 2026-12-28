// node pruebas/pedales.prueba.js
const assert = require('assert'), P = require('../js/pedales.js');
assert.deepStrictEqual(['voz', 'voz3', 'guitarra', 'piano', 'bateria', 'guia', 'chart', undefined].map(P.boardOf), ['voz', 'voz', 'guitarra', 'otro', 'otro', null, null, null]);
// Lo guardado con basura queda completo y dentro de sus límites.
const c = P.clean('guitarra', { preset: 'Nada', pedals: { eco: { on: 'sí', k: [9, NaN] }, reverb: { on: true, k: [-3, .4] }, otro: { on: true } } });
assert.strictEqual(c.preset, 'Nada'); assert.strictEqual(P.clean('voz', { preset: 7 }).preset, ''); assert.strictEqual(c.pedals.eco.on, false); assert.strictEqual(c.pedals.eco.k[0], 1); assert.strictEqual(c.pedals.eco.k.length, 3); assert.deepStrictEqual(c.pedals.reverb, { on: true, k: [0, .4] }); assert.ok(!c.pedals.otro);
for (const x of [null, 5, [], 'a']) assert.ok(!P.active(P.clean('voz', x)));
// Los sonidos listos traen todas las perillas en su sitio, y guardar y volver a leer no los cambia.
for (const [b, B] of Object.entries(P.BOARDS)) for (const n of Object.keys(B.presets)) { const fx = P.preset(b, n); assert.ok(P.active(fx), n); assert.deepStrictEqual(P.clean(b, JSON.parse(JSON.stringify(fx))), fx, n); B.pedals.forEach((p) => assert.strictEqual(fx.pedals[p].k.length, P.PEDALS[p].knobs.length)); }
// El eco cae a tiempo: corchea con puntillo a 120 = 0,375 s.
assert.ok(Math.abs(P.ecoTime(3 / 5, 120) - .375) < 1e-9); assert.strictEqual(P.ecoBack(1), 0); assert.ok(Math.abs(P.ecoBack(5) ** 4 - .1) < 1e-9); assert.ok(P.ecoBack(8) < 1);
assert.strictEqual(P.tail('voz', null, 100), 0); assert.ok(P.tail('guitarra', P.preset('guitarra', 'Cañón'), 95) > 6);
console.log('pedales: todo bien');
