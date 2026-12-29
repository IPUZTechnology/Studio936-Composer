// node pruebas/repetir.prueba.js — qué compases se repiten, sin navegador.
const R = require('../js/repetir.js'), assert = require('assert'), eq = assert.deepStrictEqual;
const L = [{ key: 'v', label: 'Verso 1', bars: 8 }, { key: 'c', label: 'Coro', bars: 4 }, { key: 'v2', label: 'Verso 2', bars: 4 }], m = (a, i, z, j) => ({ a: { key: a, bar: i }, z: { key: z, bar: j } });
eq(R.between(L, 1, 2), m('v', 1, 'v', 2)); eq(R.between(L, 9, 6), m('v', 6, 'c', 1)); eq(R.between(L, 14, 99), m('v2', 2, 'v2', 3));
eq(R.range(L, m('v', 6, 'c', 1)), [6, 10]); eq(R.spans(L, m('v', 6, 'v2', 0)).map((s) => [s.key, s.from, s.bars]), [['v', 6, 2], ['c', 0, 4], ['v2', 0, 1]]);
// al revés se endereza; una parte que se acortó recorta la marca; una que ya no está la quita
eq(R.fix(L, m('c', 1, 'v', 6)), m('v', 6, 'c', 1)); eq(R.fix(L, m('c', 2, 'c', 9)), m('c', 2, 'c', 3)); eq(R.fix(L, m('x', 0, 'c', 1)), null); eq(R.fix(L, null), null); eq(R.spans(L, null), []);
eq(R.sections(L, ['v', 'c']), m('v', 0, 'c', 3)); eq(R.sections(L, []), null); assert(R.whole(L, m('v', 0, 'c', 3))); assert(!R.whole(L, m('v', 0, 'c', 2)));
eq([m('v', 1, 'v', 2), m('v', 4, 'v', 4), m('v', 1, 'v', 4), m('v', 0, 'v', 7), m('v', 0, 'c', 3), m('v', 7, 'c', 1)].map((x) => R.label(L, x)), ['Verso 1 · compases 2 y 3', 'Verso 1 · compás 5', 'Verso 1 · compases 2 a 5', 'Verso 1', 'Verso 1 a Coro', 'Verso 1 compás 8 a Coro compás 2']);
// las capas de una sección entera siguen llamándose igual que antes
eq(R.names(R.spans(L, m('v', 0, 'c', 1))), ['v', 'c@0+2']);
const steps = [0, 1, 2, 3].flatMap((bar) => [0, 1, 2, 3].map((beat) => ({ instance: 'v', bar, beat }))), P = R.spans(L, m('v', 1, 'v', 2));
const c = R.crop({ steps, chords: [{ at: 0, name: 'Am', bar: 0, beat: 0 }, { at: 6, name: 'D', bar: 1, beat: 2 }, { at: 12, name: 'G', bar: 3, beat: 0 }], lines: [{ at: 0, words: [{ at: 0, text: 'uno' }, { at: 5.5, text: 'dos' }] }, { at: 12, words: [{ at: 12, text: 'tres' }] }] }, P);
eq(c.steps.length, 8); eq(c.chords, [{ at: 0, name: 'Am', bar: 1, beat: 0 }, { at: 2, name: 'D', bar: 1, beat: 2 }]); eq(c.lines, [{ at: 1.5, words: [{ at: 1.5, text: 'dos' }] }]);
// un renglón suelto, sin tiempos, se ve aunque haya empezado antes
eq(R.crop({ steps, chords: [], lines: [{ at: 0, words: [{ at: 0, text: 'todo el renglón' }] }, { at: 12, words: [{ at: 12, text: 'otro renglón' }] }] }, P).lines, [{ at: 0, words: [{ at: 0, text: 'todo el renglón' }] }]);
console.log('TODO BIEN');
