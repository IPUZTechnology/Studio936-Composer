// El reporte de la distribuidora: columnas, meses y dinero, sin adivinar lo que no se sabe. node pruebas/reporte.prueba.mjs
import assert from 'node:assert/strict';
import { table, guess, month, decimal, build } from '../libreria/src/reporte.mjs';
const t = table('\uFEFFISRC;Store;Sale Month;Quantity;Net Revenue (USD)\r\nxx-aa1-27-00001;"Spotify; Premium";2026-12;1.200;0,004\r\nXXAA12700001;Spotify; Premium;2026-12;1;1\r\n');
assert.equal(t[1][1], 'Spotify; Premium'); assert.deepEqual(table('a,b\n"uno ""dos""","x\ny"\n'), [['a', 'b'], ['uno "dos"', 'x\ny']]);
assert.deepEqual(guess(t[0]), { code: 0, store: 1, month: 2, plays: 3, money: 4 }); assert.deepEqual(guess(['A', 'B']), { code: -1, store: -1, month: -1, plays: -1, money: -1 });
for (const [v, m] of [['2026-12', '2026-12'], ['2026-12-31', '2026-12'], ['20261201', '2026-12'], ['202612', '2026-12'], ['12/2026', '2026-12'], ['Dec 2026', '2026-12'], ['diciembre 2026', '2026-12'], ['Ago-2026', '2026-08'], ['31/12/2026', '2026-12'], ['12/31/2026', '2026-12'], ['05/12/2026', ''], ['2026-13', ''], ['', ''], ['2026-12-01T00:00:00Z', '2026-12']]) assert.equal(month(v), m, v);
for (const [l, d] of [[['0.004', '12.50'], '.'], [['0,004'], ','], [['1,234.50'], '.'], [['1.234,50'], ','], [['1,234', '12.50'], '.'], [['12,5', '1.234'], ','], [['5'], '.'], [['1,234,567'], '.']]) assert.equal(decimal(l), d, l);
const col = { code: 0, store: 1, month: 2, plays: 3, money: 4 }, b = build([['xx-aa1-27-00001', 'Spotify', '2026-12', '1,200', '$1,234.50'], ['XXAA12700001', 'Spotify', 'Dec 2026', '300', '(0.5)'], ['', 'Total', '', '', '1234'], ['Z', 'Deezer', '2026-12', '', '4e-3'], ['Z', 'Deezer', '2026-12', '1', '-0.001']], col);
assert.deepEqual(b, { rows: [['XXAA12700001', 'Spotify', '2026-12', 1500, 1234000000], ['Z', 'Deezer', '2026-12', 1, 3000]], total: 1234003000, bad: 0, skip: 1 });
assert.equal(build([['A', 'Spotify', 'quién sabe', '1', '1']], col).bad, 2); assert.equal(build([['A', 'Spotify', '2026-12', '1', 'N/A']], col).bad, 2);
console.log('reporte: bien');
