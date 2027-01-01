// node maquetas/duenos/armar.js <carpeta de salida> — la propuesta del menú de los dueños. Abre index.html, o #menu, #revision, #cuentas, #reportes, #conexiones, #gasto, #planes.
// Usa la Librería de verdad (libreria/src) y le hace aquí, sin tocarla, los cambios que tendría.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..'), out = process.argv[2]; if (!out) throw Error('Falta la carpeta de salida');
const build = require(path.join(root, 'libreria/node_modules/esbuild')).build;
const CHANGES = [
  ["import { Releases,", "import { Nine, Owners, OWN, FIND } from '../../maquetas/duenos/Duenos.jsx';\nimport { Releases,"],
  [/\n      \{M\.owner && <button type="button" aria-label="Revisión".*/, ''],
  [/\n      \{M\.owner && <button type="button" aria-label="Cuentas y permisos".*/, ''],
  ["['accounts', 'review'].includes(M.tab) && !M.owner", 'OWN.includes(M.tab) && !M.owner'],
  ["form ? closeSend() : app.leave()", "form ? closeSend() : OWN.includes(tab) ? M.go('recent') : app.leave()"],
  ["'Volver · Mis lanzamientos' : 'Volver · Estudio'", "'Volver · Mis lanzamientos' : OWN.includes(tab) ? 'Volver · Librería' : 'Volver · Estudio'"],
  ['<label className="l-find">', '{OWN.includes(tab) && !FIND.includes(tab) ? <span className="d-sep" /> : <label className="l-find">'],
  [/(<Ico n="cerrar" \/><\/button>\}<\/label>)(\n\s+\{cards)/, '$1}$2'],
  ["tab === 'review' || form ? null", "(OWN.includes(tab) || form) ? null"],
  [/(Traer música<\/Btn>\})<\/div>(\n\s+\{tab === 'youtube')/, '$1{M.owner && <Nine />}</div>$2'],
  ["tab === 'review' ? <Review />", "tab === 'review' ? <Review /> : OWN.includes(tab) ? <Owners tab={tab} />"]];
const patch = { name: 'duenos', setup(b) { b.onLoad({ filter: /libreria[\\/]src[\\/]Libreria\.jsx$/ }, (a) => { let s = fs.readFileSync(a.path, 'utf8'); for (const [from, to] of CHANGES) { const n = s.replace(from, to); if (n === s) throw Error('La Librería cambió; no encontré: ' + from); s = n; } return { contents: s, loader: 'jsx' }; }); } };
(async () => {
  fs.mkdirSync(path.join(out, 'docs'), { recursive: true }); const o = { bundle: true, charset: 'utf8', nodePaths: [path.join(root, 'libreria/node_modules')], logLevel: 'warning' };
  await build({ ...o, entryPoints: [path.join(__dirname, 'main.jsx')], jsx: 'automatic', target: 'es2022', define: { 'process.env.NODE_ENV': '"production"' }, plugins: [patch], outfile: path.join(out, 'duenos.js') });
  await build({ ...o, entryPoints: [path.join(__dirname, 'duenos.css')], target: ['chrome111', 'safari16'], outfile: path.join(out, 'duenos.css') });
  fs.copyFileSync(path.join(root, 'libreria/libreria.css'), path.join(out, 'libreria.css')); fs.copyFileSync(path.join(root, 'docs/Studio_936_logo.png'), path.join(out, 'docs/Studio_936_logo.png'));
  fs.writeFileSync(path.join(out, 'index.html'), '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>El menú de los dueños</title><meta name="claude:search" content="Maqueta interactiva del menú de administración de un estudio de música: un botón de nueve puntos en la Librería abre Revisión, Cuentas, Reportes, Conexiones, Gasto y Planes. Pantalla oscura con turquesa. Personas, canciones y cifras de ejemplo; no guarda nada."><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400..800&amp;display=swap"><link rel="stylesheet" href="libreria.css"><link rel="stylesheet" href="duenos.css"></head><body style="margin:0;background:#07090c"><div id="s936LibraryPanelOverlay" class="is-open"><div id="s936LibraryPanel"></div></div><script src="duenos.js"></script></body></html>');
})().catch((e) => { console.error(e.message); process.exit(1); });
