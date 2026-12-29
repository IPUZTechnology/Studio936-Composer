// node pruebas/practica.prueba.js — lo que se muestra para tocar y cantar, sin navegador.
const { score, lineAt, chordAt } = require('../js/practica.js'), assert = require('assert');
const bars = (instance, section, names) => names.flatMap((c, bar) => [0, 1, 2, 3].map((beat) => ({ instance, section, bar, beat, chord: Array.isArray(c) ? c[beat < 2 ? 0 : 1] : c })));
const none = () => [], noLyric = () => ({}), noText = () => '';
let s = score(bars('v', 'v', ['Am7', ['D7', 'G7'], 'G7']), none, noLyric, noText);
assert.deepStrictEqual(s.chords.map((c) => [c.at, c.name, c.bar, c.beat]), [[0, 'Am7', 0, 0], [4, 'D7', 1, 0], [6, 'G7', 1, 2]]);
assert.strictEqual(chordAt(s.chords, 5), 1); assert.strictEqual(chordAt(s.chords, 11), 2);
// sílabas unidas y en su tiempo exacto
const notes = [{ bar: 0, beat: 0, syllable: 'can-' }, { bar: 0, beat: 1.5, syllable: 'to' }, { bar: 2, beat: 0, syllable: 'hoy' }];
s = score(bars('v', 'v', ['C', 'C', 'F']), () => notes, noLyric, noText);
assert.deepStrictEqual(s.lines.map((l) => l.words.map((w) => [w.at, w.text, !!w.join])), [[[0, 'can', true], [1.5, 'to', false]], [[8, 'hoy', false]]]);
assert.strictEqual(lineAt(s.lines, 6), 0); assert.strictEqual(lineAt(s.lines, 7), 1, 'la línea nueva entra un tiempo antes');
// una parte repetida dos veces canta dos veces, en su lugar
s = score([...bars('c', 'c', ['C']), ...bars('c', 'c', ['C'])], () => [{ bar: 0, beat: 2, syllable: 'la' }], noLyric, noText);
assert.deepStrictEqual(s.lines.map((l) => l.at), [2, 6]);
// Coro y Coro 2: la letra de cada uno
s = score([...bars('c', 'c', ['C']), ...bars('c2', 'c', ['C'])], (k) => [{ bar: 0, beat: 0, syllable: k }], noLyric, noText);
assert.deepStrictEqual(s.lines.map((l) => l.words[0].text), ['c', 'c2']);
// letra por tiempos, y letra suelta repartida en la parte
s = score(bars('v', 'v', ['C']), none, () => ({ beats: ['sol', '', 'mar', ''], text: 'sol mar' }), noText); assert.deepStrictEqual(s.lines[0].words.map((w) => [w.at, w.text]), [[0, 'sol'], [2, 'mar']]);
s = score(bars('v', 'v', ['C', 'C', 'F', 'F']), none, noLyric, () => 'uno\n\ndos'); assert.deepStrictEqual(s.lines.map((l) => [l.at, l.words[0].text]), [[0, 'uno'], [8, 'dos']]);
// una frase que sigue en el compás 3 se ve entera, y la que empieza después va en otro renglón
s = score(bars('v', 'v', ['F', 'F', 'C', 'C']), () => [{ bar: 0, beat: 1, syllable: 'uno', s: 0 }, { bar: 1, beat: 2, syllable: 'lu-', s: 1 }, { bar: 2, beat: 0, syllable: 'gar', s: 2 }], noLyric, noText, () => [0, 1, 1]); assert.deepStrictEqual(s.lines.map((l) => [l.at, l.words.map((w) => w.text).join('')]), [[1, 'uno'], [6, 'lugar']]);
assert.deepStrictEqual(score([], none, noLyric, noText), { steps: [], chords: [], lines: [] });
console.log('TODO BIEN');
// la nota que se canta: en su tiempo, con su largo y en el tono de la práctica; si la parte se repite, suena las dos veces
{ const { tune } = require('../js/practica.js'), st = [...bars('c', 'c', ['C', 'F']), ...bars('c', 'c', ['C', 'F'])]; assert.deepStrictEqual(tune(st, () => [{ bar: 1, beat: 1.5, duration: 2, midi: 60 }], 2), [{ at: 5.5, end: 7.5, midi: 62 }, { at: 13.5, end: 15.5, midi: 62 }]); }
// el mismo acorde con otra inversión es otro mapa
assert.deepStrictEqual(score(bars('v', 'v', ['Am7', 'Am7', 'Am7']).map((x) => ({ ...x, look: x.bar === 1 ? 'inv' : '' })), none, noLyric, noText).chords.map((c) => c.at), [0, 4, 8]);
