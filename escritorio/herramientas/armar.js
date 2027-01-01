// npm run web — copia en web/ el mismo estudio que está publicado: nada se escribe dos veces.
// Las letras de Google quedan adentro, para que la aplicación se vea igual desde la primera vez aunque no haya internet.
const fs = require('fs'), path = require('path'), raiz = path.join(__dirname, '../..'), web = path.join(__dirname, '../web'), { app, make } = require('../../herramientas/sin-internet.js');
const NAVEGADOR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const PAGINAS = ['index.html', 'cantalo/index.html', 'karaoke/index.html'], copia = (f) => { const a = path.join(web, f); fs.mkdirSync(path.dirname(a), { recursive: true }); fs.copyFileSync(path.join(raiz, f), a); };
const bajar = async (u) => { const r = await fetch(u, { headers: { 'user-agent': NAVEGADOR } }); if (!r.ok) throw new Error(r.status + ' ' + u); return r; };
// El programa pide a otra página unos pocos instrumentos: aquí pasan por principal.js, que los guarda en el equipo.
const AFUERA = 'https://surikov.github.io/';
(async () => {
  fs.rmSync(web, { recursive: true, force: true }); fs.mkdirSync(path.join(web, '_letras'), { recursive: true }); const todo = new Set([...app(), ...make().map((x) => x[0]), 'manifest.webmanifest']);
  for (const f of fs.readdirSync(path.join(raiz, 'img/entrada'))) todo.add('img/entrada/' + f);
  let n = 0; const letras = new Map();
  for (const p of PAGINAS) {
    let t = fs.readFileSync(path.join(raiz, p), 'utf8'); for (const m of t.matchAll(/(?:src|href)="((?!https?:|data:|#|mailto:)[^"?#]+\.\w+)/g)) todo.add(path.posix.normalize(path.posix.join(path.posix.dirname(p), m[1])));
    for (const m of [...t.matchAll(/https:\/\/fonts\.googleapis\.com\/css2[^"]+/g)]) {
      if (!letras.has(m[0])) {
        let css = await (await bajar(m[0].replace(/&amp;/g, '&'))).text(); css = css.split(/(?=\/\* [\w-]+ \*\/)/).filter((b) => /^\/\* (latin|latin-ext|music) \*\//.test(b)).join('');
        for (const u of new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)]+/g))) { const f = ++n + '.woff2'; fs.writeFileSync(path.join(web, '_letras', f), Buffer.from(await (await bajar(u)).arrayBuffer())); css = css.replaceAll(u, f); }
        const f = '_letras/' + (letras.size + 1) + '.css'; fs.writeFileSync(path.join(web, f), css); letras.set(m[0], f);
      }
      t = t.replaceAll(m[0], '/' + letras.get(m[0]));
    }
    t = t.replace(/<link rel="preconnect"[^>]*>\s*/g, '').replace('<head>', '<head><script src="/_escritorio/entradas.js"></script>'); if (p === 'index.html') t = t.replace('</body>', '<script src="/_escritorio/disco.js"></script><script src="/_escritorio/carpeta.js"></script></body>');
    if (/fonts\.g(oogleapis|static)/.test(t) || !t.includes('_escritorio/entradas.js')) throw new Error('No quedó lista ' + p); const a = path.join(web, p); fs.mkdirSync(path.dirname(a), { recursive: true }); fs.writeFileSync(a, t); todo.delete(p);
  }
  for (const f of todo) copia(f);
  const motor = path.join(web, 'js/webaudiofont-engine.js'), t = fs.readFileSync(motor, 'utf8'); if (!t.includes(AFUERA)) throw new Error('Cambió de dónde vienen los instrumentos de afuera'); fs.writeFileSync(motor, t.replaceAll(AFUERA, '/_afuera/'));
  const peso = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? peso(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0); console.log('web/: ' + todo.size + ' archivos, ' + n + ' letras, ' + (peso(web) / 1e6).toFixed(0) + ' MB');
})().catch((e) => { console.error(e.message); process.exit(1); });
