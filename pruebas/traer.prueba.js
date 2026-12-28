// node pruebas/traer.prueba.js
const assert = require('assert'), { parseMidi, guess, soundOf, spread, melody } = require('../js/traer.js');
const vlq = (n) => { const o = [n & 127]; while (n >>= 7) o.unshift(n & 127 | 128); return o; }, str = (s) => [...Buffer.from(s, 'utf8')], u32 = (n) => [n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255];
const trk = (ev) => { const d = ev.flatMap(([dt, ...b]) => [...vlq(dt), ...b]).concat(0, 255, 47, 0); return [...str('MTrk'), ...u32(d.length), ...d]; }, mid = (f, ...t) => new Uint8Array([...str('MThd'), ...u32(6), 0, f, 0, t.length, 1, 224, ...t.flat()]);
const name = (s) => [0, 255, 3, str(s).length, ...str(s)];

let m = parseMidi(mid(1, trk([name('Canción'), [0, 255, 0x51, 3, 7, 161, 32], [0, 255, 0x58, 4, 4, 2, 24, 8]]), trk([name('Bajo'), [0, 0xc1, 33], [0, 0x91, 40, 100], [480, 40, 0], [0, 43, 127], [240, 0x81, 43, 0]])));
assert.equal(m.bpm, 120); assert.deepEqual(m.meter, [4, 4]); assert.equal(m.tracks.length, 1);
assert.deepEqual(m.tracks[0].notes.map((n) => [n.at, n.dur, n.midi]), [[0, 1, 40], [1, .5, 43]]); assert.equal(m.tracks[0].notes[1].vel, 1); assert.equal(m.tracks[0].program, 33);
// Una sola pista con varios canales se separa; el 10 es batería.
m = parseMidi(mid(0, trk([[0, 0x90, 60, 90], [0, 0x99, 36, 90], [480, 0x80, 60, 0], [0, 0x89, 36, 0]]))); assert.deepEqual(m.tracks.map((t) => t.drums), [false, true]);
// El pedal alarga hasta que se suelta; repetir la tecla corta la anterior.
m = parseMidi(mid(1, trk([[0, 0xb0, 64, 127], [0, 0x90, 60, 90], [240, 60, 0], [240, 60, 90], [240, 60, 0], [720, 0xb0, 64, 0]]))); assert.deepEqual(m.tracks[0].notes.map((n) => [n.at, n.dur]), [[0, 1], [1, 2]]);
// Mensajes de sistema en medio, y una nota que nunca se suelta.
m = parseMidi(mid(1, trk([[0, 0xf0, 3, 1, 2, 0xf7], [0, 0x90, 64, 80], [960, 0xb0, 7, 100]]))); assert.equal(m.tracks[0].notes[0].dur, 2);
assert.throws(() => parseMidi(new Uint8Array(40)), /no-midi/);

assert.equal(guess('Bass_01'), 'bajo'); assert.equal(guess('Lead Vox'), 'voz'); assert.equal(guess('Batería'), 'bateria'); assert.equal(guess('Guitarra-electrica'), 'guitarra'); assert.equal(guess('algo'), 'otro'); assert.equal(guess('', { program: 65 }), 'saxo');
assert.equal(soundOf('guitarra', { program: 0 }), 'guitar'); assert.equal(soundOf('guitarra', { program: 27 }), 'guitarElectric'); assert.equal(soundOf('bateria', { program: 0, drums: true }), 'bateria');

const parts = [{ key: 'a', bars: 4 }, { key: 'b', bars: 8 }, { key: 'c', bars: 2 }];
assert.deepEqual(spread(parts, 'a', 2, 5.5), [{ key: 'a', from: 2, bars: 2, at: 0 }, { key: 'b', from: 0, bars: 3.5, at: 2 }]);
assert.equal(spread(parts, 'b', 0, 99).reduce((s, p) => s + p.bars, 0), 10); assert.deepEqual(spread(parts, 'x', 0, 4), []);

let grid = 0; const q = (l, g) => { grid = g; return l; };
assert.deepEqual(melody([{ at: 0, dur: 1, midi: 40 }, { at: 1.02, dur: 1, midi: 43 }], 8, q).map((n) => n.midi), [52, 55]); assert.equal(grid, .5); melody([{ at: .25, dur: 1, midi: 60 }], 8, q); assert.equal(grid, .25);
console.log('TODO BIEN');
