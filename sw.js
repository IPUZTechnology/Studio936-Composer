// Studio 936 instalado: guarda la aplicación en el equipo para que abra sin internet.
// Con internet siempre manda lo último publicado; lo guardado solo se usa si la red no responde. Nunca toca cuentas, nube ni IA.
const CAJA = 's936-app-v1', HERE = new URL('./', self.location).href;
const AFUERA = ['fonts.googleapis.com', 'fonts.gstatic.com', 'surikov.github.io'];
const FIJO = /\.(mp3|png|jpg|webp|svg|woff2)$/i;
// Una sola copia por archivo: el ?v= no cuenta, así las versiones viejas no se acumulan. (En Google Fonts la consulta sí importa.)
const llave = (u) => { const x = new URL(u); if (x.href.startsWith(HERE)) { x.search = ''; x.hash = ''; if (x.pathname.endsWith('/index.html')) x.pathname = x.pathname.slice(0, -10); } return x.href; };
const guardar = async (u, r) => { if (r && r.status === 200) { const c = await caches.open(CAJA); await c.put(llave(u), r.clone()); } return r; };
const guardado = async (u) => (await caches.open(CAJA)).match(llave(u));

// Lo que piden las tres páginas se lee de ellas mismas: no hay una lista aparte que se quede vieja.
async function base() {
  const todo = new Set([HERE, HERE + 'cantalo/', HERE + 'karaoke/', HERE + 'karaoke/motor-worklet.js', HERE + 'libreria/consola-worklet.js', HERE + 'js/oido-trabajo.js', HERE + 'js/afinar-trabajo.js', HERE + 'js/afinar-cuentas.js', HERE + 'js/limpiar-cuentas.js', HERE + 'js/master-trabajo.js', HERE + 'js/preparar-trabajo.js', HERE + 'js/preparar-cuentas.js', HERE + 'js/editar-cuentas.js', HERE + 'caliope/app.js', HERE + 'caliope/caliope.css', HERE + 'caliope/caliope.webp', HERE + 'caliope/caliope-cara.webp', HERE + 'caliope/bodoni-moda-italic.woff2', HERE + 'identidad/letras/anton.woff2', HERE + 'identidad/letras/bodoni-moda.woff2', HERE + 'identidad/letras/mr-dafoe.woff2', HERE + 'identidad/letras/new-rocker.woff2', HERE + 'identidad/letras/unbounded.woff2', HERE + 'js/master-cuentas.js', HERE + 'produccion/app.js', HERE + 'produccion/produccion.css', HERE + 'caja/app.js', HERE + 'caja/caja.css', HERE + 'js/oido-notas-trabajo.js', HERE + 'vendor/basic-pitch/nmp.onnx', HERE + 'vendor/ort/ort.webgpu.min.mjs', HERE + 'vendor/ort/ort-wasm-simd-threaded.asyncify.mjs', HERE + 'js/oido-acordes.js', HERE + 'img/entrada/logo.png', HERE + 'img/entrada/inicio.jpg', HERE + 'img/entrada/fin.jpg', HERE + 'sonidos.json', HERE + 'manifest.webmanifest']);
  for (const p of [HERE, HERE + 'cantalo/', HERE + 'karaoke/']) {
    const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error('sin página'); const t = await r.clone().text(); await guardar(p, r);
    for (const m of t.matchAll(/(?:src|href)="([^"#]+)"/g)) { const u = new URL(m[1].replace(/&amp;/g, '&'), p); if (u.href.startsWith(HERE) ? /\.\w+$/.test(u.pathname) : AFUERA.includes(u.hostname) && u.pathname.length > 1) todo.add(u.href); }
  }
  await Promise.all([...todo].map((u) => fetch(u, { cache: 'no-cache' }).then((r) => guardar(u, r)).catch(() => {})));
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(base()); });
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('s936-app-') && k !== CAJA) await caches.delete(k); await self.clients.claim(); })()));

self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || q.headers.has('range')) return;
  if (!u.href.startsWith(HERE) && !AFUERA.includes(u.hostname)) return;
  // Sonidos, imágenes y letras: primero lo guardado, y se renueva por detrás.
  if (FIJO.test(u.pathname) || AFUERA.includes(u.hostname)) {
    e.respondWith(guardado(u).then((hay) => { const red = fetch(q).then((r) => guardar(u, r)); if (hay) { e.waitUntil(red.catch(() => {})); return hay; } return red; })); return;
  }
  // La aplicación: lo último publicado; si la red falla o tarda demasiado, lo guardado.
  e.respondWith((async () => {
    const red = fetch(q).then((r) => guardar(u, r)); red.catch(() => {}); e.waitUntil(red.catch(() => {}));
    const lento = new Promise((ok) => setTimeout(ok, 6000)).then(() => guardado(u));
    try { return (await Promise.race([red, lento])) || (await red); } catch (_) { return (await guardado(u)) || Response.error(); }
  })());
});

// Baja todos los sonidos y va contando. Lo pide la aplicación instalada (js/instalar.js).
self.addEventListener('message', (e) => {
  if (!e.data || e.data.s936 !== 'guardar') return; const di = (m) => e.source && e.source.postMessage({ s936: 'guardado', ...m });
  e.waitUntil((async () => {
    const r = await fetch(HERE + 'sonidos.json', { cache: 'no-cache' }).catch(() => guardado(HERE + 'sonidos.json')); if (!r) return; const l = (await r.json()).map(([u, n]) => [HERE + u, n]).concat((e.data.extra || []).filter((u) => AFUERA.includes(new URL(u).hostname)).map((u) => [u, 0])), falta = [];
    for (const x of l) if (!(await guardado(x[0]))) falta.push(x); let i = 0, hechos = 0, malos = 0; const total = falta.length; if (!total) { di({ listo: true, nuevos: 0 }); return; }
    const uno = async () => { while (i < falta.length) { const [u] = falta[i++]; try { const y = await fetch(u); if (!y.ok) throw 0; await guardar(u, y); } catch (_) { malos++; } hechos++; di({ hechos, total }); } };
    await Promise.all([uno(), uno(), uno(), uno()]); di({ listo: !malos, nuevos: total - malos, malos });
  })());
});
