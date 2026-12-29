// node pruebas/karaoke-daw.prueba.js — abrir un karaoke en el DAW: el pulso, las partes y los canales.
const assert = require('assert'); require('../js/karaoke-daw.js'); const K = globalThis.Studio936KaraokeDaw;
const t = (n, f) => { try { f(); console.log('BIEN ', n); } catch (e) { console.log('FALLA', n, e.message); process.exitCode = 1; } };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - .5;
// Una batería sencilla: bombo en el uno, caja, y platillo en las corcheas. per: tiempos por compás.
function drums(bpm, per, dur, off) {
  const R = 11025, x = new Float32Array(dur * R), b = 60 / bpm;
  for (let k = 0, s = off; s < dur - 1; s += b / 2, k++) { const beat = k / 2, j = Math.floor((s + rnd() * .01) * R), whole = k % 2 === 0, kick = whole && (per === 4 ? [0, 2].includes(beat % 4) : beat % per === 0), snare = whole && (per === 4 ? beat % 2 === 1 : beat % per !== 0); for (let i = 0; i < 1500; i++) { const e = Math.exp(-i / 300); x[j + i] += .08 * rnd() * Math.exp(-i / 80) + (kick ? (beat % 4 === 0 || per !== 4 ? .8 : .5) * Math.sin(2 * Math.PI * 60 * i / R) * e : 0) + (snare ? .4 * rnd() * e : 0); } }
  return x;
}
const find = (x, hint) => K.pulse(K.onsets(x), K.onsets(x, true), hint);
t('afina el tempo que trae el archivo y encuentra el uno', () => { for (const [bpm, hint] of [[120.3, 120], [88.4, 88], [88.4, 0], [142.56, 143]]) { const p = find(drums(bpm, 4, 150, .37), hint); assert(Math.abs(p.bpm - bpm) < .03, bpm + ' → ' + p.bpm); const phase = ((p.one - .37) / (240 / bpm) % 1 + 1.5) % 1 - .5; assert(Math.abs(phase) < .03, 'uno ' + phase); } });
t('una canción de a tres queda con compases que duran un número exacto de los suyos', () => { for (const [bpm, hint] of [[104.7, 105], [142.5, 143], [75, 75]]) { const p = find(drums(bpm, 3, 150, .37), hint), n = (240 / p.bpm) / (180 / bpm); assert(p.waltz); assert(Math.abs(n - Math.round(n)) < .003, String(n)); assert(p.bpm >= 60 && p.bpm <= 160); } });
t('sin golpes no inventa nada raro', () => { const p = find(new Float32Array(11025 * 30), 100); assert(p.bpm === 100 && Number.isFinite(p.one)); assert(find(new Float32Array(11025 * 30), 0) === null); });

const line = (a, b, text) => { const w = text.split(' '), d = (b - a) / w.length; return { words: w.map((t, i) => ({ t, a: a + i * d, b: a + (i + 1) * d })) }; };
t('las partes cubren todo, no parten una frase y guardan la letra', () => {
  const lines = Array.from({ length: 30 }, (_, i) => line(17 + i * 6, 17 + i * 6 + 4.6, 'frase número ' + i)), bars = 110, p = K.parts(lines, bars, 2, .5);
  assert.equal(p.reduce((n, x) => n + x.bars, 0), bars); assert(p.every((x, i) => x.from === (i ? p[i - 1].from + p[i - 1].bars : 0) && x.bars > 0 && x.bars <= 16)); assert.equal(new Set(p.map((x) => x.section)).size, p.length);
  assert.equal(p[0].label, 'Intro'); assert.equal(p[p.length - 1].label, 'Final'); assert.equal(p.map((x) => x.text).filter(Boolean).join('\n').split('\n').length, 30);
  p.slice(1).forEach((x) => { const s = x.from * 2 - .5; assert(!lines.some((l) => l.words[0].a < s - .3 && l.words[2].b > s + .6), 'parte una frase en ' + s); });
});
t('sin letra también sale por partes', () => { const p = K.parts([], 37, 2, 0); assert.deepEqual(p.map((x) => x.label), ['Parte 1', 'Parte 2', 'Parte 3']); assert.equal(p.reduce((n, x) => n + x.bars, 0), 37); });
t('cada instrumento tiene su canal, y los repetidos no se pisan', () => { const l = K.lanes(['voz', 'coros', 'ritmica', 'lider', 'bajo', 'bateria', 'otros', 'chelo', 'cuerdas']); assert.equal(new Set(l.map((x) => x.id)).size, 9); assert.deepEqual(l.slice(1, 4), [{ id: 'voz2', name: 'Coros' }, { id: 'guitarra', name: 'Guitarra rítmica' }, { id: 'guitarra2', name: 'Guitarra líder' }]); });
t('los pedazos van seguidos en el mismo audio y se saltan lo callado', () => {
  const list = K.parts([], 40, 2, .5), k = K.takes(list, {}, { id: 'bajo', name: 'Bajo' }, 'karaoke_x_1', 79, 2, .5, (a) => a !== 31.5, 1); assert.deepEqual(k.map(([s]) => s), ['parte1', 'parte3']);
  const c = k.map(([, x]) => x.clips[0]); assert.equal(c[0].startSec, 0); assert.equal(c[0].bar, .25); assert.equal(c[0].endSec, 31.5); assert.equal(c[1].startSec, 63.5); assert.equal(c[1].endSec, 79); assert(k.every(([, x]) => x.audio === 'karaoke_x_1' && x.id !== x.audio));
});
