// Studio 936 instalado: guarda la aplicación en el equipo para que abra sin internet.
// Con internet siempre manda lo último publicado; lo guardado solo se usa si la red no responde. Nunca toca cuentas, nube ni IA.
const CAJA = 's936-app-v1', HERE = new URL('./', self.location).href;
const AFUERA = ['fonts.googleapis.com', 'fonts.gstatic.com', 'surikov.github.io'];
const FIJO = /\.(mp3|png|jpg|webp|svg|woff2)$/i;
// Una sola copia por archivo: el ?v= no cuenta, así las versiones viejas no se acumulan. (En Google Fonts la consulta sí importa.)
const llave = (u) => { const x = new URL(u); if (x.href.startsWith(HERE)) { x.search = ''; x.hash = ''; if (x.pathname.endsWith('/index.html')) x.pathname = x.pathname.slice(0, -10); } return x.href; };
const guardar = async (u, r) => { if (r && r.status === 200) { const c = await caches.open(CAJA); await c.put(llave(u), r.clone()); } return r; };
const guardado = async (u) => (await caches.open(CAJA)).match(llave(u));

// El programa entero (aplicacion.json, la arma herramientas/sin-internet.js) y lo que piden las tres páginas. Devuelve cuántos archivos no llegaron.
async function base() {
  const todo = new Set([HERE + 'sonidos.json', HERE + 'aplicacion.json', HERE + 'manifest.webmanifest']); let malos = 0;
  const l = await fetch(HERE + 'aplicacion.json', { cache: 'no-cache' }); if (!l.ok) throw new Error('sin lista'); for (const f of await l.json()) todo.add(HERE + f);
  for (const p of [HERE, HERE + 'cantalo/', HERE + 'karaoke/']) {
    const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error('sin página'); const t = await r.clone().text(); await guardar(p, r);
    for (const m of t.matchAll(/(?:src|href)="([^"#]+)"/g)) { const u = new URL(m[1].replace(/&amp;/g, '&'), p); if (u.href.startsWith(HERE) ? /\.\w+$/.test(u.pathname) : AFUERA.includes(u.hostname) && u.pathname.length > 1) todo.add(u.href); }
  }
  const traer = async (u) => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw 0; await guardar(u, r); return r; }, fila = [...todo];
  const uno = async () => { while (fila.length) { const u = fila.shift(), mio = u.startsWith(HERE); try { const r = await traer(u);
    // Las letras de Google vienen en dos pasos: la hoja dice cuáles son. Solo las latinas.
    if (!mio && u.includes('fonts.googleapis.com')) for (const m of (await r.text()).matchAll(/\/\* (?:latin|music) \*\/[^}]*?url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)) if (!(await guardado(m[1]))) fila.push(m[1]);
  } catch (_) { if (mio) malos++; } } };
  await Promise.all(Array.from({ length: 8 }, uno)); return malos;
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

// Deja todo listo para trabajar sin internet y va contando por peso. Lo pide la aplicación instalada (js/instalar.js).
// Primero pone al día el programa completo: así lo guardado es siempre de una misma versión.
self.addEventListener('message', (e) => {
  if (!e.data || e.data.s936 !== 'guardar') return; const di = (m) => e.source && e.source.postMessage({ s936: 'guardado', ...m });
  e.waitUntil((async () => {
    let malos = await base().catch(() => 1);
    const r = await fetch(HERE + 'sonidos.json', { cache: 'no-cache' }).catch(() => guardado(HERE + 'sonidos.json')); if (!r) return; const l = (await r.json()).map(([u, n]) => [HERE + u, n]).concat((e.data.extra || []).filter((u) => AFUERA.includes(new URL(u).hostname)).map((u) => [u, 3e5])), falta = [];
    for (const x of l) if (!(await guardado(x[0]))) falta.push(x); let i = 0, hechos = 0, nuevos = 0; const total = falta.reduce((a, x) => a + x[1], 0); if (!total) { di({ listo: !malos, nuevos: 0, malos }); return; }
    const uno = async () => { while (i < falta.length) { const [u, n] = falta[i++]; try { const y = await fetch(u); if (!y.ok) throw 0; await guardar(u, y); nuevos++; } catch (_) { malos++; } hechos += n; di({ hechos, total }); } };
    await Promise.all([uno(), uno(), uno(), uno()]); di({ listo: !malos, nuevos, malos });
  })());
});
