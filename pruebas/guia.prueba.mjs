// node pruebas/guia.prueba.mjs — la guía está completa: los mismos temas y pasos en los dos idiomas, y cada paso con su foto y su botón medido.
import assert from 'node:assert'; import fs from 'node:fs'; import { GRUPOS, TEMAS, DUDAS } from '../guia/src/temas.mjs';
const root = new URL('..', import.meta.url), M = JSON.parse(fs.readFileSync(new URL('guia/src/marcas.json', root))), used = new Set(['sala']), ids = TEMAS.map((t) => t.id), main = fs.readFileSync(new URL('guia/src/main.jsx', root), 'utf8');
assert.equal(new Set(ids).size, ids.length); assert.deepEqual([...new Set(TEMAS.map((t) => t.g))], GRUPOS.map((g) => g[0]), 'cada grupo con sus temas, en orden');
for (const t of TEMAS) {
  used.add(t.foto); assert.ok(new RegExp('\\b' + t.abrir + ':').test(main), t.id + ': a dónde lleva «' + t.abrir + '»');
  for (const l of ['es', 'en']) { const c = t[l]; assert.ok(c.n && c.d && c.abre && c.busca, t.id + ' ' + l); assert.equal(c.pasos.length, t.ver.length, t.id + ' ' + l + ': un lugar por paso'); assert.equal(c.notas.length, 2, t.id + ' ' + l); for (const [n, d] of [...c.pasos, ...c.notas]) assert.ok(n && d && n.length < 48 && /[.?!”»)]$/.test(d), t.id + ' ' + l + ': ' + n); }
  for (const [f, k] of t.ver) { used.add(f); const b = M[f]?.[k]; assert.ok(b, t.id + ': falta medir ' + f + '.' + k); assert.ok(b[2] > 1 && b[3] > 1 && b[0] + b[2] <= 100.1 && b[1] + b[3] <= 100.1, f + '.' + k + ' se sale: ' + b); }
}
for (const d of DUDAS) assert.ok(ids.includes(d.ver) && d.es.length === 2 && d.en.length === 2);
const have = fs.readdirSync(new URL('guia/fotos', root)).map((f) => f.replace('.webp', '')); for (const f of used) assert.ok(have.includes(f), 'falta la foto ' + f); assert.deepEqual(have.filter((f) => !used.has(f) && !M[f]), [], 'fotos que nadie usa');
const words = JSON.stringify([TEMAS, DUDAS]); assert.ok(!/BotPenguin|Demucs|Claude|Anthropic|OpenAI|Moises/i.test(words), 'sin nombres de proveedores'); console.log('TODO BIEN');
