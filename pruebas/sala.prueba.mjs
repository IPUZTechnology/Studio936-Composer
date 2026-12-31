// node pruebas/sala.prueba.mjs — la copia de una canción se guarda entera, y la sala dice en qué va.
import assert from 'assert'; import { pack, stateOf, unpack } from '../produccion/src/sala.js';
const n = 200000, x = new Float32Array(n); for (let i = 50000; i < 90000; i++) x[i] = 1.4 * Math.sin(i * .05); for (let i = 170000; i < n; i++) x[i] = -.3 * Math.cos(i * .01);
const p = pack(x), y = unpack(p); assert.strictEqual(y.length, n); let d = 0; for (let i = 0; i < n; i++) d = Math.max(d, Math.abs(x[i] - y[i])); assert(d < 2e-7, 'suena igual ' + d);
assert(p.parts.reduce((a, q) => a + q[1].length, 0) < n * 3 * .6, 'los silencios no pesan'); assert.deepStrictEqual(unpack(pack(new Float32Array(10))), new Float32Array(10));
const s = (o, rel) => stateOf({ n: 3, st: {}, ...o }, rel); assert.strictEqual(s({ fresh: true }).need, '3 canales. Todavía no la has abierto.'); assert.strictEqual(s({ st: { step: 'mezclar' }, todo: ['Voz'] }).need, 'Por arreglar: Voz.'); assert.strictEqual(s({ st: { step: 'masterizar' } }).at, 1);
assert(s({ st: { step: 'entregar', oks: {} } }).warn); assert(!s({ st: { step: 'entregar', oks: { entregar: { at: 1 } } } }).warn); assert.strictEqual(s({}, { state: 'aprobada' }).at, 4); assert.strictEqual(s({}, { state: 'arreglar' }).at, 0); assert.strictEqual(s({}, { state: 'borrador' }).at, 0); console.log('TODO BIEN');
