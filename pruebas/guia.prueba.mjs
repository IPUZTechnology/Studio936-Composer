// node pruebas/guia.prueba.mjs — la guía está completa: los mismos temas y pasos en los dos idiomas, y cada paso con su foto y su botón medido.
import assert from 'node:assert'; import fs from 'node:fs'; import { GRUPOS, TEMAS, DUDAS } from '../guia/src/temas.mjs';
const root = new URL('..', import.meta.url), M = JSON.parse(fs.readFileSync(new URL('guia/src/marcas.json', root))), used = new Set(['sala']), ids = TEMAS.map((t) => t.id), main = fs.readFileSync(new URL('guia/src/main.jsx', root), 'utf8');
assert.equal(new Set(ids).size, ids.length); assert.deepEqual([...new Set(TEMAS.map((t) => t.g))], GRUPOS.map((g) => g[0]), 'cada grupo con sus temas, en orden');
for (const t of TEMAS) {
  used.add(t.foto); assert.ok(new RegExp('\\b' + t.abrir + ':').test(main), t.id + ': a dónde lleva «' + t.abrir + '»');
  for (const l of ['es', 'en']) { const c = t[l]; assert.ok(c.n && c.d && c.abre && c.busca, t.id + ' ' + l); assert.equal(c.pasos.length, t.ver.length, t.id + ' ' + l + ': un lugar por paso'); assert.equal(c.notas.length, 2, t.id + ' ' + l); for (const [n, d] of [...c.pasos, ...c.notas]) assert.ok(n && d && n.length < 48 && /[.?!”»)]$/.test(d), t.id + ' ' + l + ': ' + n); }
  for (const [f, k] of t.ver) { used.add(f); const b = M[f]?.[k]; assert.ok(b, t.id + ': falta medir ' + f + '.' + k); assert.ok(b[2] > 1 && b[3] > 1 && b[0] + b[2] <= 100.1 && b[1] + b[3] <= 100.1, f + '.' + k + ' se sale: ' + b); }
}
for (const d of DUDAS) assert.ok((ids.includes(d.ver) || d.ver === 'creditos') && d.es.length === 2 && d.en.length === 2);
const have = fs.readdirSync(new URL('guia/fotos', root)).map((f) => f.replace('.webp', '')); for (const f of used) assert.ok(have.includes(f), 'falta la foto ' + f); assert.deepEqual(have.filter((f) => !used.has(f) && !M[f]), [], 'fotos que nadie usa');
const words = JSON.stringify([TEMAS, DUDAS]); assert.ok(!/BotPenguin|Demucs|Claude|Anthropic|OpenAI|Moises/i.test(words), 'sin nombres de proveedores'); 
// La guía va al día con el estudio. Una aplicación nueva necesita su tema aquí; las que dicen '' son piezas de otra pantalla.
const TEMA = { acordes: 'componer', caja: 'caja', caliope: 'caliope', cantalo: 'cantalo', conectar: 'equipo', empezar: 'empezar', energia: 'energia', escoger: 'practica', guia: '', identidad: 'artista', karaoke: 'karaoke', legal: '', libreria: 'libreria', produccion: 'producir', registrar: 'registrar', sintetizador: 'sintetizador', loops: 'loops' };
const dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(new URL(d.name + '/package.json', root))).map((d) => d.name);
for (const d of dirs) { assert.ok(d in TEMA, `«${d}» es nueva y la guía no la explica: agrega su tema en guia/src/temas.mjs y anótala aquí`); assert.ok(!TEMA[d] || ids.includes(TEMA[d]), d + ': falta su tema'); }
// Cada «botón» que nombra la guía existe con ese mismo texto en el estudio. Lo de fuera (Safari) va aquí.
const DE_FUERA = ['Agregar a inicio'], code = [], lee = (u) => { for (const d of fs.readdirSync(u, { withFileTypes: true })) { const at = new URL(d.name + (d.isDirectory() ? '/' : ''), u); if (d.isDirectory()) { if (d.name !== 'node_modules') lee(at); } else if (/\.(m?js|jsx|html)$/.test(d.name) && d.name !== 'app.js') code.push(fs.readFileSync(at, 'utf8')); } };
code.push(fs.readFileSync(new URL('index.html', root), 'utf8')); lee(new URL('js/', root)); for (const d of dirs) if (d !== 'guia') lee(new URL(d + '/', root)); const texto = code.join('\n');
const sinBoton = [...new Set([...TEMAS, ...DUDAS].flatMap((t) => ['es', 'en'].flatMap((l) => [...JSON.stringify(t[l]).matchAll(/«([^»]+)»/g)].filter((m) => !DE_FUERA.includes(m[1]) && !texto.includes(m[1])).map((m) => (t.id || t.ver) + ': «' + m[1] + '»'))))];
assert.deepEqual(sinBoton, [], 'la guía nombra botones que ya no dicen eso'); 
// Créditos y licencias: lo que hay que nombrar dice lo mismo en la guía y en Exportar, y cada fuente de los CREDITOS.md tiene su ficha.
const { CREDITOS } = await import('../guia/src/creditos.mjs'), { default: X } = await import('../js/exportar.js'), pide = CREDITOS.find((g) => g.id === 'pide').l;
assert.deepEqual(pide.map((x) => x.copia).sort(), X.creditLines(['rock', 'cantalo', 'bateristas']).sort(), 'la línea para copiar es la misma en los dos lados');
for (const g of CREDITOS) for (const x of g.l) assert.ok(x.n && x.de && x.es && x.en && /^https:/.test(x.url) && x.lic[0] && /^https:/.test(x.lic[1]) && (g.id === 'pide') === !!x.copia, x.n);
const fichas = JSON.stringify(CREDITOS); for (const f of ['js/baterias/CREDITOS.md', 'js/guitarras/CREDITOS.md', 'cantalo/sonidos/CREDITOS.md']) for (const [, u] of fs.readFileSync(new URL(f, root), 'utf8').matchAll(/https:\/\/github\.com\/([\w-]+\/[\w.-]+\w)/g)) assert.ok(u.startsWith('freepats/') || fichas.includes(u), f + ': falta ' + u + ' en guia/src/creditos.mjs');
console.log('TODO BIEN');
