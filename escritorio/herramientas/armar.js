// npm run web — copia en web/ el mismo estudio que está publicado: nada se escribe dos veces. Qué se copia y qué se cambia: src/arreglos.js.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), raiz = path.join(__dirname, '../..'), web = path.join(__dirname, '../web'), { app, make } = require('../../herramientas/sin-internet.js'), A = require('../src/arreglos.js');
const baja = async (u) => { const r = await fetch(u, { headers: { 'user-agent': A.NAVEGADOR } }); if (!r.ok) throw new Error(r.status + ' ' + u); return Buffer.from(await r.arrayBuffer()); }, pone = (f, d) => { const a = path.join(web, f); fs.mkdirSync(path.dirname(a), { recursive: true }); fs.writeFileSync(a, d); };
(async () => {
  fs.rmSync(web, { recursive: true, force: true }); const lee = (f) => fs.readFileSync(path.join(raiz, f)), paginas = Object.fromEntries(A.PAGINAS.map((p) => [p, lee(p).toString('utf8')])), letras = {}, archivos = {};
  for (const u of new Set(Object.values(paginas).flatMap(A.letrasDe))) letras[u] = await A.bajaLetras(u, baja, (f, d) => pone('_letras/' + f, d));
  const todo = A.cuales(app(), make(), paginas, fs.readdirSync(path.join(raiz, 'img/entrada')).map((f) => 'img/entrada/' + f));
  for (const f of todo) { const d = lee(f); archivos[f] = A.huella(d); pone(f, A.cambia(f) ? A.arregla(f, d.toString('utf8'), letras) : d); }
  // De qué día es lo que va adentro: la aplicación solo cambia por algo más nuevo (src/novedades.js).
  // BORRADORES=commit,commit — para una de prueba: espera a que la página publicada los tenga todos.
  const espera = (process.env.BORRADORES || '').split(',').filter(Boolean); if (espera.some((x) => !/^[0-9a-f]{40}$/.test(x))) throw new Error('BORRADORES lleva commits completos');
  const git = (...a) => execFileSync('git', ['-C', raiz, ...a], { encoding: 'utf8' }).trim(); pone('_dentro.json', JSON.stringify({ commit: git('rev-parse', 'HEAD'), fecha: new Date(git('log', '-1', '--format=%cI')).toISOString(), archivos, letras, ...(espera.length ? { espera } : {}) }));
  const peso = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? peso(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0); console.log('web/: ' + todo.length + ' archivos, ' + (peso(web) / 1e6).toFixed(0) + ' MB');
})().catch((e) => { console.error(e.message); process.exit(1); });
