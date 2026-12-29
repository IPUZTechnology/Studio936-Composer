// node pruebas/oido-notas.prueba.js — leer las respuestas del modelo, limpiarlas y ponerlas en su compás.
const assert = require('assert'), { read, clean, place, RANGE, KEYS, FRAMES, STEP, RATE } = require('../js/oido-notas.js');
const n = 300, on = new Float32Array(n * KEYS), no = new Float32Array(n * KEYS), put = (f, midi, len, v = .9, s = .8) => { on[f * KEYS + midi - 21] = v; for (let i = 0; i < len; i++) no[(f + i) * KEYS + midi - 21] = s; };
put(10, 40, 60); put(10, 52, 20, .5, .4); put(40, 55, 60); put(200, 59, 40); on[70 * KEYS + 40 - 21] = .62; // eco de octava, y un ataque falso en una cuerda que sigue sonando
const l = read(on, no, RANGE.guitarra); assert.deepStrictEqual(l.map((x) => x.midi), [40, 55, 59]);
assert(Math.abs(l[0].a - 10 * 256 / RATE) < .001 && Math.abs(l[0].b - l[0].a - 60 * 256 / RATE) < .03); assert(Math.abs(l[2].a - (STEP + (200 - FRAMES) * 256) / RATE) < .001, 'el segundo pedazo no se corre');
assert.strictEqual(read(on, no, RANGE.bajo).length, 3); assert.strictEqual(clean([{ a: 0, b: 1, midi: 40, v: .8 }, { a: .08, b: 1, midi: 40, v: .8 }, { a: .5, b: 1, midi: 40, v: .8 }]).length, 2);
const p = place([{ a: 0, b: .5, midi: 60, v: 1 }, { a: 1.97, b: 2.5, midi: 62, v: 1 }, { a: 5.5, b: 6, midi: 64, v: 1 }], [{ key: 'x', at: 0, dur: 2 }, { key: 'y', at: 2, dur: 4 }], .5);
assert.deepStrictEqual(p.x.map((q) => [q.bar, q.beat]), [[0, 0]]); assert.deepStrictEqual(p.y.map((q) => [q.bar, q.beat]), [[0, 0], [1, 3]]);
console.log('TODO BIEN');
