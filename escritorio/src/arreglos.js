// Qué archivos del estudio lleva la aplicación y qué se les cambia para vivir adentro. Lo usan armar.js (al empacar) y novedades.js (al actualizar): una sola cuenta.
const path = require('path').posix, { createHash } = require('crypto');
const PAGINAS = ['index.html', 'cantalo/index.html', 'karaoke/index.html'], MOTOR = 'js/webaudiofont-engine.js', AFUERA = 'https://surikov.github.io/';
const NAVEGADOR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
// La misma huella que usa git para cada archivo: así se compara con lo publicado sin bajarlo.
const huella = (d) => createHash('sha1').update('blob ' + d.length + '\0').update(d).digest('hex');
// «programa» y «pesado» son aplicacion.json y sonidos.json; «paginas», el texto de PAGINAS; «hay», todos los nombres del repositorio.
function cuales(programa, pesado, paginas, hay) {
  const todo = new Set([...programa, ...pesado.map((x) => x[0]), 'manifest.webmanifest', ...PAGINAS]); for (const f of hay) if (f.startsWith('img/entrada/')) todo.add(f);
  for (const p of PAGINAS) for (const m of paginas[p].matchAll(/(?:src|href)="((?!https?:|data:|#|mailto:)[^"?#]+\.\w+)/g)) todo.add(path.normalize(path.join(path.dirname(p), m[1])));
  return [...todo].sort();
}
// Las letras de Google quedan adentro, para que se vea igual sin internet.
const LETRAS = /https:\/\/fonts\.googleapis\.com\/css2[^"]+/g, letrasDe = (t) => [...new Set(t.match(LETRAS) || [])];
async function bajaLetras(url, baja, guarda) {
  const k = createHash('sha1').update(url).digest('hex').slice(0, 10); let n = 0, css = (await baja(url.replace(/&amp;/g, '&'))).toString('utf8'); css = css.split(/(?=\/\* [\w-]+ \*\/)/).filter((b) => /^\/\* (latin|latin-ext|music) \*\//.test(b)).join('');
  if (!css) throw new Error('No llegaron las letras'); for (const u of new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)]+/g))) { const f = k + '-' + ++n + '.woff2'; await guarda(f, await baja(u)); css = css.replaceAll(u, f); } await guarda(k + '.css', Buffer.from(css)); return k + '.css';
}
const cambia = (f) => f === MOTOR || PAGINAS.includes(f);
function arregla(f, t, letras) {
  // El programa pide a otra página unos pocos instrumentos: pasan por principal.js, que los guarda en el equipo.
  if (f === MOTOR) { if (!t.includes(AFUERA)) throw new Error('Cambió de dónde vienen los instrumentos de afuera'); return t.replaceAll(AFUERA, '/_afuera/'); }
  for (const u of letrasDe(t)) { if (!letras[u]) throw new Error('Faltan letras en ' + f); t = t.replaceAll(u, '/_letras/' + letras[u]); }
  t = t.replace(/<link rel="preconnect"[^>]*>\s*/g, '').replace('<head>', '<head><script src="/_escritorio/entradas.js"></script>'); if (f === 'index.html') t = t.replace('</body>', '<script src="/_escritorio/disco.js"></script><script src="/_escritorio/carpeta.js"></script></body>');
  if (/fonts\.g(oogleapis|static)/.test(t) || !t.includes('_escritorio/entradas.js') || (f === 'index.html' && !t.includes('_escritorio/carpeta.js'))) throw new Error('No quedó lista ' + f); return t;
}
module.exports = { PAGINAS, MOTOR, AFUERA, NAVEGADOR, huella, cuales, letrasDe, bajaLetras, cambia, arregla };
