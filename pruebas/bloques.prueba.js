// Bloques: node pruebas/bloques.prueba.js
const { rows, trim } = require('../js/bloques.js'), assert = require('assert');
assert.deepEqual(rows([{ at: 2, len: 2 }, { at: 0, len: 2 }]).length, 1, 'dos tomas seguidas van en la misma fila');
assert.deepEqual(rows([{ at: 0, len: 3 }, { at: 2, len: 2 }, { at: 3, len: 1 }]).map((r) => r.length), [2, 1], 'las que se montan van en otra fila');
const x = Float32Array.from({ length: 10 }, (_, i) => i + 1), chunks = [{ t: 1, x }, { t: 2, x }];
assert.deepEqual([...trim(chunks, 10, 1.5, 1)], [6, 7, 8, 9, 10, 1, 2, 3, 4, 5], 'recorta justo donde empieza el bloque');
assert.deepEqual([...trim(chunks, 10, .8, .5)], [0, 0, 1, 2, 3], 'si el micrófono llegó tarde, queda silencio al comienzo');
console.log('TODO BIEN');
