// node pruebas/caja.prueba.mjs — la cabeza de la Caja de ritmos.
import assert from 'node:assert'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import * as C from '../caja/src/patron.mjs';
const R = createRequire(import.meta.url)('../js/ritmos.js'), J = (o) => JSON.parse(JSON.stringify(o)), map = JSON.parse(fs.readFileSync(new URL('../js/baterias/cajas.json', import.meta.url)));
// Las ocho cajas tienen sus 14 sonidos y su archivo.
C.BOXES.forEach(([id]) => { assert.strictEqual(Object.keys(map[id]).length, 14, id); for (let i = 0; i < 16; i++) assert.strictEqual(!!map[id][i], C.factory(i), id + i); assert(fs.existsSync(new URL('../js/baterias/caja-' + id + '.mp3', import.meta.url))); });
// Todos los ritmos del estante existen, pasan a los pads y no pierden el bombo.
let n = 0; C.SHELF.forEach(([, l]) => Object.keys(l).forEach((g) => { const G = R.GENRES.find((x) => x.id === g); assert(G, g); G.variants.forEach((v) => { const p = R.preset(g, v), d = C.fromBeat(C.blank(), p, '', C.boxFor(g)); n++; assert(C.expand(d, p.bars).length > 2, g + v); C.expand(d, p.bars).forEach((h) => assert(map[C.boxFor(g)][h.pad])); assert.deepStrictEqual(C.clean(d), J(d), g + v); const kicks = C.expand(d, p.bars).filter((h) => h.pad === 0).length; assert(kicks >= Object.keys(p.hits.kick || {}).length, g + v); if (p.swing !== 'recto') Object.entries(p.hits).slice(0, 1).forEach(([id, l]) => { const s = Math.min(...Object.keys(l)), late = p.swing === 'swing' ? (s % 2 ? .28 : 0) : [0, 1 / 3, 2 / 3, 1 / 3][s % 4]; assert(C.expand(d, 1).some((h) => Math.abs(h.at - s - late) < .01), g + v + id); }); }); }));
// Un paso: uno o varios golpes, más fuerte, y vacío otra vez.
let d = C.setStep(C.blank(), 4, 3, .8, 3); assert.deepStrictEqual(C.golpes(d.pats.A[4], 3).map((x) => x[0]), [36, 40, 44]); assert.strictEqual(C.golpes(C.louder(d, 4, 3, .5).pats.A[4], 3)[2][1], .5); assert.deepStrictEqual(C.setStep(d, 4, 3, 0).pats.A, {});
// Encadenar: A A B, repetido hasta llenar la parte. Un pad en silencio o sin sonido no suena.
d = C.blank(); C.write(d, 'A', 0, 0, 1); C.write(d, 'B', 2, 0, 1); d.order = ['A', 'A', 'B']; assert.deepStrictEqual(C.expand(d, 7).map((h) => h.pad), [0, 0, 2, 0, 0, 2, 0]); d.pads[0].mute = true; assert.deepStrictEqual(C.expand(d, 3).map((h) => h.pad), [2]); C.write(d, 'B', 12, 0, 1); assert.strictEqual(C.expand(d, 3).length, 1);
// El vaivén nunca cambia el orden de los golpes ni se sale del compás; lo tocado cae en el paso que se oye.
for (const sw of [0, .3, .667, 1]) { let was = -1; for (let t = 0; t < C.TICKS; t++) { const at = t / C.STEP + C.late(sw, t); assert(at > was && at < 16, sw + ' ' + t); was = at; } for (let s = 0; s < 16; s++) assert.strictEqual(C.nearest(sw, (s + C.late(sw, s * C.STEP)) * C.STEP + 1.5), s * C.STEP); }
assert.strictEqual(C.nearest(0, 191), 192); assert.strictEqual(Object.keys(C.write(C.blank(), 'A', 0, 192, 1).pats.A[0])[0], '0');
// Cambiar de caja respeta lo propio y las perillas. Basura guardada no rompe nada.
d = C.blank(); d.pads[12].s = { own: 'x1', name: 'Mi voz' }; d.pads[0].tone = -3; const e = C.swapBox(d, 'lofi'); assert.deepStrictEqual(e.pads[12].s, d.pads[12].s); assert.deepStrictEqual(e.pads[0].s, ['lofi', 0]); assert.strictEqual(e.pads[0].tone, -3); assert.strictEqual(e.pads[13].s, null);
for (const x of [null, 3, {}, { box: 'x', pads: [null, { s: ['../x', 1], tone: NaN, vol: 9 }], pats: { A: { 99: { 0: 1 }, 1: { 500: 1, 3: -1, 4: 'a', 5: 1 } } }, order: ['A', 'Z'] }]) { const c = C.clean(x); assert.deepStrictEqual(C.clean(c), J(c)); assert(c.pads.every((p) => p.vol <= 1)); }
assert.deepStrictEqual(R.clean(C.toBeat(C.fromBeat(C.blank(), R.preset('trap', 'Normal')))).bars, 2);
// Recortar y pegarse al golpe.
const x = new Float32Array(44100); for (let i = 20000; i < 24000; i++) x[i] = Math.sin(i / 5) * Math.exp(-(i - 20000) / 900); const [a, b] = C.trim(x, 44100); assert(a > 19700 && a <= 20001 && b > 22000 && b < 26000); assert.strictEqual(C.trim(new Float32Array(99), 44100), null); assert(Math.abs(C.snap(x, 44100, 21500) - 20000) < 120); assert.strictEqual(C.snap(x, 44100, 5000), 5000);
console.log('caja de ritmos: todo bien (' + n + ' ritmos)');
