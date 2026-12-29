// El oído: acordes desde los canales, melodía con sílabas y, sobre todo, que lo que la persona corrige no se toque.
const assert = require('assert'), A = require('../js/oido-acordes.js'), M = require('../js/oido-melodia.js'), O = require('../js/oido.js'), L = require('../js/letra.js');
let n = 0; const prueba = (t, f) => { f(); n++; console.log('BIEN ', t); };
const hz = (m) => 440 * 2 ** ((m - 69) / 12), bar = 2.4;
function play(notes, rate, total) { const x = new Float32Array(Math.ceil(total * rate)); notes.forEach(([m, a, b]) => { for (let i = Math.floor(a * rate); i < Math.min(x.length, b * rate); i++) { const t = i / rate - a, e = Math.min(1, t / .01) * Math.min(1, (b - a - t) / .03); for (let h = 1; h <= 6; h++) x[i] += .12 / h * e * Math.sin(2 * Math.PI * hz(m) * h * t); } }); return x; }

prueba('Oye una progresión con su bajo, un acorde por medio compás', () => {
  const want = [[[57, 60, 64], 45, 'Am'], [[53, 57, 60], 41, 'F'], [[55, 60, 64], 48, 'C'], [[55, 59, 62], 43, 'G']], har = [], low = []; for (let b = 0; b < 8; b++) { const [c, r] = want[b % 4]; c.forEach((m) => har.push([m, b * bar, (b + 1) * bar])); low.push([r, b * bar, (b + 1) * bar]); }
  const r = A.chords([{ x: play(har, A.RATE, 8 * bar), kind: 'armonia' }, { x: play(low, A.RATE, 8 * bar), kind: 'bajo' }], { lead: 0, bar, bars: 8 }); for (let b = 0; b < 8; b++) assert.equal(r.half[b * 2].name, want[b % 4][2], 'compás ' + (b + 1));
});
prueba('El silencio no inventa acordes', () => { const r = A.chords([{ x: new Float32Array(A.RATE * 10), kind: 'armonia' }], { lead: 0, bar, bars: 4 }); assert(!r || r.half.every((h) => !h)); });
prueba('Escribe la nota de cada sílaba', () => {
  const beat = bar / 4, sung = [[64, 0, 1], [67, 1, 2], [69, 2, 4], [67, 4, 5], [65, 5, 6], [64, 6, 8]].map(([m, a, b]) => [m, a * beat, b * beat - .04]), words = [{ t: 'Cami', a: 0, b: 2 * beat }, { t: 'sol', a: 2 * beat, b: 4 * beat }, { t: 'por', a: 4 * beat, b: 5 * beat }, { t: 'ella', a: 5 * beat, b: 8 * beat }].map((w) => ({ ...w, b: w.b - .05 }));
  const t = M.track(play(sung, 16000, 2 * bar + .5)), notes = M.write(M.level(M.sing(M.notes(t), t.pitch, t.step, words, L.split, 'es')), { lead: 0, bar, waltz: false }, M.snap({ pc: 0, minor: false }));
  assert.deepEqual(notes.map((q) => q.midi), [64, 67, 69, 67, 65, 64]); assert.deepEqual(notes.map((q) => q.syllable), ['Ca-', 'mi', 'sol', 'por', 'e-', 'lla']); assert.deepEqual(notes.map((q) => [q.bar, q.beat]), [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]]);
});
prueba('Las notas nunca se montan una sobre otra', () => { const l = M.write([{ a: 0, b: 1, p: 60, syllable: 'a' }, { a: .02, b: 2, p: 62, syllable: 'b' }, { a: .05, b: .5, p: 64, syllable: '' }], { lead: 0, bar, waltz: false }, Math.round); for (let i = 1; i < l.length; i++) assert(l[i].bar * 4 + l[i].beat >= l[i - 1].bar * 4 + l[i - 1].beat + l[i - 1].duration - 1e-6); });

const c = (name) => ({ name, sure: .8, others: ['X'] }), half = (...l) => l.flatMap((x) => [c(x), c(x)]), parts = [{ section: 'a', from: 0, bars: 4 }], cero = { beats: {}, rhythm: {}, voicings: {}, heard: {} };
const first = O.lay(half('Am', 'F', 'C', 'G'), parts, cero), copy = (x) => JSON.parse(JSON.stringify(x));
prueba('Pone un acorde por compás, y dos si cambia a la mitad', () => { assert.equal(first.put, 4); assert.equal(first.beats.a['0_0'], 'Am'); const r = O.lay([c('Am'), c('E'), ...half('F', 'C', 'G')], parts, cero); assert.equal(r.beats.a['0_2'], 'E'); assert.equal(r.rhythm.a['0_1'], 'hold'); assert.equal(r.rhythm.a['0_2'], 'hit'); });
prueba('Volver a oír no toca lo corregido, lo borrado, lo aceptado ni lo que tiene su mapa', () => {
  const now = copy({ beats: first.beats, rhythm: first.rhythm, voicings: {}, heard: first.heard }); now.beats.a['0_0'] = 'Am9'; delete now.beats.a['1_0']; now.heard.a['2_0'].ok = 1; now.voicings = { a: { '3_0': { guitar: { frets: [3] } } } };
  const r = O.lay(half('D', 'D', 'D', 'D'), parts, now); assert.equal(r.kept, 4); assert.equal(r.put, 0); assert.equal(r.beats.a['0_0'], 'Am9'); assert.equal(r.beats.a['1_0'], undefined); assert.equal(r.beats.a['2_0'], 'C'); assert.equal(r.beats.a['3_0'], 'G');
});
prueba('Un acorde agregado a mano en medio del compás protege ese compás', () => { const now = copy({ ...first, voicings: {} }); now.beats.a['1_2'] = 'E7'; now.rhythm.a['1_2'] = 'hit'; const r = O.lay(half('D', 'D', 'D', 'D'), parts, now); assert.equal(r.beats.a['1_0'], 'F'); assert.equal(r.beats.a['1_2'], 'E7'); assert.equal(r.beats.a['0_0'], 'D'); });
prueba('Los acordes de la estructura también son de la persona', () => { const r = O.lay(half('D', 'D', 'D', 'D'), parts, { ...cero, base: (s, b) => (b === 2 ? 'Cmaj7' : '') }); assert.equal(r.put, 3); assert(!r.beats.a['2_0']); });
prueba('Deja de ser sugerido al cambiarlo, aceptarlo o darle su mapa', () => { const h = { n: 'Am' }; assert(O.isLoose(h, 'Am', {})); assert(!O.isLoose(h, 'A', {})); assert(!O.isLoose({ ...h, ok: 1 }, 'Am', {})); assert(!O.isLoose(h, 'Am', { guitar: { frets: [] } })); assert(!O.isLoose(undefined, 'Am', {})); });
prueba('Cada nota queda en su parte y no se sale de ella', () => { const r = O.staff([{ bar: 3, beat: 3, duration: 4, midi: 60 }, { bar: 4, beat: 0, duration: 1, midi: 62 }], [{ key: 'a', from: 0, bars: 4 }, { key: 'b', from: 4, bars: 4 }]); assert.equal(r.a.notes[0].duration, 1); assert.equal(r.b.notes[0].bar, 0); });
console.log(n + ' pruebas BIEN');
