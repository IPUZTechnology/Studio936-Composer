// Cántalo en el Looper: lo cantado cae a tiempo, en su altura y con el acorde que toca.
import assert from 'node:assert'; import { createRequire } from 'node:module';
import { shape, lift, keyOf, wrap, pad, noteName } from '../libreria/src/canta.mjs';
const D = createRequire(import.meta.url)('../cantalo/detector.js'); let n = 0; const test = (name, f) => { f(); n++; console.log('ok', name); };
const bpm = 120, beat = .5, sec = 8, N = (start, pitch, dur = .4, vel = .8) => ({ start, dur, pitch, vel }), base = { sec, pos: 0, bpm, fit: 'justo', up: 0 }, C = { root: 0, minor: false };
const sung = [N(.03, 48.1), N(.49, 50.2), N(1.05, 52), N(1.46, 53.1), N(2.02, 55)];
test('exacto cae en la rejilla y afinado', () => { const o = shape(D, sung, { ...base, key: C }); assert.deepEqual(o.map((q) => q.midi), [48, 50, 52, 53, 55]); o.forEach((q, i) => assert(Math.abs(q.at - i * beat) < .001, q.at)); });
test('como lo canté no mueve el tiempo; suave queda en medio', () => { const a = shape(D, sung, { ...base, fit: 'aire' }), s = shape(D, sung, { ...base, fit: 'suave' }); a.forEach((q, i) => assert(Math.abs(q.at - sung[i].start) < .001)); assert(Math.abs(s[2].at - 1) < .035 && Math.abs(s[2].at - 1) > .001); });
test('si se entra a la mitad, da la vuelta', () => { const o = shape(D, [N(.01, 60), N(4.01, 62), N(4.5, 64)], { ...base, pos: 4 }); assert.deepEqual(o.map((q) => [Math.round(q.at * 100) / 100, q.midi]), [[0, 62], [.5, 64], [4, 60]]); });
test('la octava se acomoda al instrumento', () => { const v = [N(0, 60), N(1, 62), N(2, 64)]; assert.equal(lift(v, 'bajo'), -24); assert.equal(lift(v, 'vientos', 'trumpet'), 0); assert.equal(lift(v, 'vientos', 'acordeon'), 12); assert.equal(lift([], 'bajo'), 0); });
test('el acorde es el de la canción, el de ese compás', () => { const chords = [[[9, 0, 4]], [[2, 5, 9], [7, 11, 2]]], o = shape(D, [N(0, 60), N(2, 62), N(3, 62)], { ...base, full: true, chords, key: C }), pc = (a, b) => [...new Set(o.filter((q) => q.at >= a && q.at < b).map((q) => q.midi % 12))].sort((x, y) => x - y); assert.deepEqual(pc(0, 1), [0, 4, 9]); assert.deepEqual(pc(2, 2.9), [2, 5, 9]); assert.deepEqual(pc(3, 4), [2, 7, 11]); });
test('sin canción, la nota manda el acorde y queda en la tonalidad', () => { const pc = shape(D, [N(0, 57)], { ...base, full: true, key: C }).map((q) => q.midi % 12).sort((a, b) => a - b); assert.deepEqual(pc, [0, 4, 9]); });
test('la tonalidad sale de los acordes', () => { const k = keyOf(D, [[[7, 11, 2]], [[0, 4, 7]], [[2, 6, 9]], [[7, 11, 2]]], []); assert.equal(k.root, 7); assert(!k.minor); assert.equal(keyOf(D, [], [N(0, 60)]), null); });
test('la batería conserva sus piezas y no repite golpes', () => { const o = shape(D, [N(.01, 36), N(.5, 42), N(1, 38), N(1.02, 38)], { ...base, drums: true }); assert.deepEqual(o.map((q) => q.midi), [36, 42, 38]); });
test('lo que se sale de la vuelta no entra', () => assert.equal(shape(D, [N(-.2, 60), N(7.95, 60)], base).length, 0));
test('la cola da la vuelta y los bordes también', () => { const x = wrap(Float32Array.from([1, 2, 3, 4, 5]), 4); assert.deepEqual([...x], [6, 2, 3, 4]); assert.deepEqual([...pad(x, 1)], [4, 6, 2, 3, 4, 6]); assert.equal(noteName(69), 'La'); });
console.log(n + ' pruebas bien');
