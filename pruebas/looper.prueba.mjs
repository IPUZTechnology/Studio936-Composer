// El Looper por dentro: que la vuelta dure siempre lo mismo, que lo tocado caiga donde se tocó y que la costura no suene.
import assert from 'node:assert';
import { PAD, guess, samples, lay, turn, peak, peaks, song, sections } from '../libreria/src/vueltas.mjs';
let n = 0; const test = (name, f) => { f(); n++; console.log('ok', name); }, R = 8000, pad = PAD * R;

test('una vuelta libre se vuelve compases naturales', () => { const g = guess(10.105); assert.equal(g.bars, 4); assert(Math.abs(g.bpm - 95) < .1); assert.equal(guess(2).bars, 1); assert.equal(guess(4.2).bars, 2); for (const s of [1.5, 1.7, 3, 6, 12, 25, 38]) { const b = guess(s).bpm; assert(b >= 60 && b <= 170, s + ' ' + b); } });
test('la vuelta es un número entero de muestras', () => assert(Number.isInteger(samples(4, 93.7, 44100))));
const at = (i, L) => { const x = new Float32Array(L + 2 * pad); x[pad + i] = 1; return x; };
test('un golpe queda donde se tocó', () => { const L = 16000, o = lay([{ x: at(5000, L), pos: 0 }], L, R); assert.equal(o[5000], 1); assert.equal(o.filter(Boolean).length, 1); });
test('si se entra a la mitad, da la vuelta y cae bien', () => { const L = 16000, o = lay([{ x: at(12000, L), pos: 9000 }], L, R); assert.equal(o[5000], 1); });
test('correr una capa la adelanta', () => { const L = 16000, o = lay([{ x: at(5000, L), pos: 0 }], L, R, () => .02); assert.equal(o[5000 - 160], 1); });
test('la costura no salta', () => { const L = 16000, x = new Float32Array(L + 2 * pad).map((_, i) => Math.sin(i * .013)), o = lay([{ x, pos: 3000 }], L, R); let top = 0; for (let i = 0; i < L; i++) top = Math.max(top, Math.abs(o[(i + 1) % L] - o[i])); assert(top < .03, top); });
test('varias capas se suman', () => { const L = 8000; assert.equal(lay([{ x: at(100 + 400, L) }, { x: at(500, L) }], L, R)[500], 2); });
const ramp = Float32Array.from({ length: 1000 }, (_, i) => i / 1000);
test('al revés, mitad y doble', () => { assert.equal(turn(ramp, 'reves')[0], ramp[999]); assert.deepEqual(turn(turn(ramp, 'reves'), 'reves'), ramp); const m = turn(ramp, 'media'); assert.equal(m.length, 2000); assert.equal(m[800], ramp[400]); const d = turn(ramp, 'doble'); assert.equal(d.length, 1000); assert(Math.abs(d[200] - .4) < 1e-6); assert(Math.abs(d[700] - .4) < 1e-6); assert.equal(turn(ramp, ''), ramp); });
test('los dibujos ven el golpe', () => { const x = new Float32Array(9000); x[4500] = .7; const p = peaks(x, 10); assert(Math.abs(p[5] - .7) < 1e-6 && p[0] === 0); assert(Math.abs(peak(x) - .7) < 1e-6); });
test('la canción repite cada escena y calla lo demás', () => {
  const bar = 1000, a = new Float32Array(2000).fill(.5), b = new Float32Array(4000).fill(.25), P = [{ name: 'Verso', bars: 4, on: ['a'] }, { name: 'Coro', bars: 4, on: ['a', 'b'] }, { name: 'Verso', bars: 2, on: ['a'] }], [x, y] = song(P, [{ id: 'a', x: a }, { id: 'b', x: b }], bar);
  assert.equal(x.x.length, 10000); assert(x.x.slice(0, 9700).every((v) => v === .5), 'a no se corta entre partes'); assert(x.x[9999] < .01); assert(y.x.slice(0, 4000).every((v) => !v)); assert.equal(y.x[6000], .25); assert(y.x[7999] < .01 && y.x[4000] === 0); assert(!y.x[8500]);
  const s = sections(P); assert.deepEqual(s.map((c) => [c.section, c.label, c.from, c.bars]), [['verse', 'Verso', 0, 4], ['chorus', 'Coro', 4, 4], ['lazo3', 'Verso 2', 8, 2]]); });
console.log(n + ' pruebas bien');
