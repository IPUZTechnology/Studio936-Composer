// node pruebas/registrar.prueba.mjs — «Registrar la canción»: la partitura bien escrita, el PDF entero, los datos que faltan y los papeles.
import assert from 'node:assert'; import fs from 'node:fs';
import * as P from '../registrar/src/partitura.mjs'; import { pdf } from '../registrar/src/pdf.mjs'; import { raras } from '../registrar/src/letras.mjs';
import { archivo, arranca, campos, falta, guarda, hojas, iguales } from '../registrar/src/datos.mjs';
const c4 = { id: '4/4', n: 4, pulso: 1 }, c3 = { id: '3/4', n: 3, pulso: 1 }, c6 = { id: '6/8', n: 3, pulso: 1.5 }, n = (midi, bar, beat, duration, syllable = '') => ({ midi, bar, beat, duration, syllable });
// Cada compás suma lo que dura, con silencios y ligaduras.
for (const c of [c4, c3, c6]) for (const notes of [[], [n(60, 0, 0, 1)], [n(60, 0, .5, 1), n(62, 0, 2.5, 2)], [n(60, 0, 0, 1 / 3), n(62, 0, 1 / 3, 1 / 3), n(64, 0, 2 / 3, 1 / 3)], [n(61, 0, 1.75, .25)], [n(60, 0, 0, c.n * 2)]]) { const out = P.escribeParte(notes, 2, c, 0); assert.equal(out.length, 2); out.forEach((b) => assert.equal(b.reduce((s, f) => s + f.d, 0), c.n * P.T, JSON.stringify([c.id, notes]))); }
const larga = P.escribeParte([n(60, 0, 2, 4)], 2, c4, 0); assert.ok(larga[0].at(-1).liga, 'la nota que pasa de compás va ligada'); assert.ok(larga[1].at(-1).rest); assert.ok(P.escribeParte([], 1, c4, 0)[0][0].rest);
// La armadura y los nombres de las notas.
assert.deepEqual([[0], [7], [2, 1], [5], [10], [4]].map(([root, m]) => P.firma({ root, minor: !!m, flats: [5, 10, 2].includes(root) })), [0, 1, -1, -1, -2, 4]);
assert.equal(P.nombreClave({ root: 2, minor: true }), 'Re menor');

const nota = [0, 1, 2, 3].map((b) => n(60 + b, b, 0, 2, 'la')), song = { title: 'Niña del río', author: 'Ana Ejemplo', style: 'Bolero', year: 2027, key: { root: 2, minor: true, flats: true }, compas: c4, parts: [{ label: 'Verso', bars: 4, notes: nota, chords: [[{ t: 'Dm7', at: 0 }], [], [{ t: 'Em7b5', at: 0 }, { t: 'A7', at: 24 }], []] }], words: [{ label: 'Verso', lines: ['Agua que canta (¿dónde?)', 'niña del río'] }] };
let d = arranca(null, song); assert.deepEqual(d.autores, [{ n: 'Ana Ejemplo', l: true, m: true, p: 100 }]); assert.match(falta(d, song), /publicó/); d = { ...d, salio: 'Inédita' }; assert.match(falta(d, song), /IA/); d.ia = 'parte'; assert.match(falta(d, song), /Cuenta/); d.iaQue = 'Los acordes del verso'; assert.equal(falta(d, song), '');
assert.match(falta(d, { ...song, parts: [{ ...song.parts[0], notes: [] }] }), /melodía/); assert.match(falta({ ...d, anio: '2999' }, song), /año/); assert.match(falta(d, { ...song, title: '' }), /nombre/); assert.ok(raras('月').length && /latinas/.test(falta(d, { ...song, title: 'Luna 月' })));
const dos = { ...d, autores: [{ n: 'Ana Ejemplo', l: true, m: false, p: 50 }, { n: 'Luis Muestra', l: false, m: true, p: 50 }] }; assert.equal(falta(dos, song), ''); assert.match(falta({ ...dos, autores: [{ ...dos.autores[0], p: 60 }, dos.autores[1]] }, song), /100/); assert.match(falta({ ...dos, autores: [dos.autores[1], dos.autores[1]] }, song), /letra/);
for (let k = 1; k <= 12; k++) assert.equal(iguales(Array.from({ length: k }, () => ({}))).reduce((s, a) => s + a.p, 0), 100);
assert.equal(archivo('Niña del río: ¡ya!', 'PDF'), 'NINA DEL RIO YA.PDF'); assert.equal(archivo('¿?', 'PDF'), 'CANCION.PDF');
// Se guarda con la canción y vuelve igual. Ni cédula ni certificado.
const s = guarda({ ...dos, numero: '10-1-1', fecha: '2027-01-01' }); assert.deepEqual(arranca(JSON.parse(JSON.stringify(s)), song).autores, dos.autores); assert.ok(!/cedula|cédula|certificado/i.test(JSON.stringify(s))); assert.equal(arranca({ autores: 'x', anio: {}, numero: null }, song).autores.length, 1);
// Los papeles.
const h1 = hojas(d, song), h2 = hojas(dos, song); assert.deepEqual(Object.keys(h1), ['obra', 'datos']); assert.deepEqual(Object.keys(h2), ['obra', 'datos', 'acuerdo', 'permiso']);
const lee = (h) => h.pages.flat().filter((o) => o.k === 'texto' || o.t).map((o) => o.t).join(' '); assert.match(lee(h2.obra), /Niña del río.*Letra: Ana Ejemplo.*Música: Luis Muestra.*Agua que canta/s); assert.match(lee(h2.acuerdo), /50 %/); assert.match(lee(h2.datos), /Los acordes del verso/); assert.ok(campos(dos, song).some(([a, b]) => a === 'Clase de obra' && b === 'En colaboración'));
// El PDF: cada objeto está donde dice la tabla, y ninguna hoja se sale.
for (const h of Object.values(h2)) { const b = Buffer.from(pdf(h.pages, { title: h.title, author: 'Ana' })), t = b.toString('latin1'); assert.ok(t.startsWith('%PDF-')); assert.ok(t.trimEnd().endsWith('%%EOF')); const at = +t.match(/startxref\s+(\d+)/)[1]; assert.equal(t.slice(at, at + 4), 'xref'); [...t.slice(at).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => assert.ok(t.slice(+m[1]).startsWith(i + 1 + ' 0 obj'))); h.pages.flat().forEach((o) => { if (o.x != null) assert.ok(o.x >= 0 && o.x <= 612 && o.y >= 0 && o.y <= 792, JSON.stringify(o)); }); }
// La puerta.
const idx = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), ex = fs.readFileSync(new URL('../js/exportar.js', import.meta.url), 'utf8'), lib = fs.readFileSync(new URL('../js/suite-pro-library.js', import.meta.url), 'utf8'); assert.match(idx, /js\/registrar\.js\?v=/); assert.match(ex, /Studio936Registrar/); assert.match(lib, /registro\.numero = ''/, 'la copia de una canción no lleva el número del registro');
console.log('registrar: bien');
