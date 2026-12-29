// node pruebas/karaoke.prueba.js — cuándo entra cada línea, qué palabra va y qué acorde lleva encima.
const { prepare, enter, moment, above } = require('../js/karaoke.js'), { tap, nameOf } = require('../js/practica.js'), assert = require('assert');
// una frase sin tiempos se reparte por palabras y no se pasa de su espacio
let L = prepare([{ at: 0, words: [{ at: 0, text: 'Quizás no pueda ser' }] }, { at: 8, words: [{ at: 8, text: 'can', join: true }, { at: 9.5, text: 'to' }] }], 40);
assert.deepStrictEqual(L[0].words.map((w) => w.text), ['Quizás', 'no', 'pueda', 'ser']); assert(L[0].end <= 8 && L[0].words.every((w, i, a) => w.end > w.at && (!i || w.at >= a[i - 1].at)));
assert.deepStrictEqual(L[1].words.map((w) => [w.at, w.text, w.join]), [[8, 'can', true], [9.5, 'to', false]]);
// la línea sube antes de cantarse, nunca encima de la palabra anterior
assert(enter(L, 1) < 8 && enter(L, 1) >= L[0].end - .25); assert.strictEqual(moment(L, 1).n, 0); assert.strictEqual(moment(L, 8).n, 1); assert.strictEqual(moment(L, 30).bare, true, 'sin letra mandan los acordes'); assert.strictEqual(moment([], 3).bare, true);
// cada acorde sobre su palabra
const up = above(L[1], 16, [{ at: 4, name: 'Am7' }, { at: 9.5, name: 'D7' }]); assert.deepStrictEqual(up.map((x) => x && x.name), ['Am7', 'D7']);
// la zona que se repite: partes seguidas
const K = ['a', 'b', 'c', 'd']; assert.deepStrictEqual(tap(K, [], 'b'), ['b']); assert.deepStrictEqual(tap(K, ['b'], 'd'), ['b', 'c', 'd']); assert.deepStrictEqual(tap(K, ['b', 'c', 'd'], 'b'), ['c', 'd']); assert.deepStrictEqual(tap(K, ['b', 'c', 'd'], 'd'), ['b', 'c']); assert.deepStrictEqual(tap(K, ['b'], 'b'), []); assert.deepStrictEqual(tap(K, ['b', 'c', 'd'], 'c'), ['c']);
// qué acorde se está tocando
[[[60, 64, 67], 'C'], [[57, 60, 64, 67], 'Am7'], [[64, 67, 72], 'C/E'], [[60, 64, 67, 70], 'C7'], [[62, 65, 69], 'Dm'], [[60, 67], 'C5'], [[60, 61, 62], '']].forEach(([m, n]) => assert.strictEqual(nameOf(m), n));
console.log('TODO BIEN');
