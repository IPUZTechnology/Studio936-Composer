// Studio 936 instalado: guarda la aplicación en el equipo para que abra sin internet.
// Con internet siempre manda lo último publicado; lo guardado solo se usa si la red no responde. Nunca toca cuentas, nube ni IA.
const CAJA = 's936-app-v1', HERE = new URL('./', self.location).href;
const AFUERA = ['fonts.googleapis.com', 'fonts.gstatic.com', 'surikov.github.io'];
const FIJO = /\.(mp3|png|jpg|webp|svg|woff2)$/i;
// Una sola copia por archivo: el ?v= no cuenta, así las versiones viejas no se acumulan. (En Google Fonts la consulta sí importa.)
const llave = (u) => { const x = new URL(u); if (x.href.startsWith(HERE)) { x.search = ''; x.hash = ''; if (x.pathname.endsWith('/index.html')) x.pathname = x.pathname.slice(0, -10); } return x.href; };
const guardar = async (u, r) => { if (r && r.status === 200) { const c = await caches.open(CAJA); await c.put(llave(u), r.clone()); } return r; };
const guardado = async (u) => (await caches.open(CAJA)).match(llave(u));
// La copia guardada es una ayuda, nunca un requisito: si el depósito del equipo se traba o está lleno, el estudio abre igual con lo de internet.
// (1 ene 2027: esperar al depósito sin límite dejaba en blanco la aplicación instalada, con internet y todo.)
const limite = (p, ms, si) => new Promise((ok, no) => { const t = setTimeout(() => (si instanceof Error ? no(si) : ok(si)), ms); p.then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }); });
const buscar = (u) => limite(guardado(u), 2500).catch(() => undefined);
const TRABADO = new Error('el depósito no contesta'), poner = (u, r) => limite(guardar(u, r), 20000, TRABADO);
// Pide a la red y entrega de una vez; la copia se guarda por detrás.
const pedir = (e, u) => { const red = fetch(e.request); e.waitUntil(red.then((r) => guardar(u, r.clone())).catch(() => {})); return red; };

// El programa entero (aplicacion.json, la arma herramientas/sin-internet.js) y lo que piden las tres páginas. Devuelve cuántos archivos no llegaron.
async function base() {
  const todo = new Set([HERE + 'sonidos.json', HERE + 'aplicacion.json', HERE + 'manifest.webmanifest']); let malos = 0;
  const l = await fetch(HERE + 'aplicacion.json', { cache: 'no-cache' }); if (!l.ok) throw new Error('sin lista'); for (const f of await l.json()) todo.add(HERE + f);
  for (const p of [HERE, HERE + 'cantalo/', HERE + 'karaoke/']) {
    const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error('sin página'); const t = await r.clone().text(); await poner(p, r);
    for (const m of t.matchAll(/(?:src|href)="([^"#]+)"/g)) { const u = new URL(m[1].replace(/&amp;/g, '&'), p); if (u.href.startsWith(HERE) ? /\.\w+$/.test(u.pathname) : AFUERA.includes(u.hostname) && u.pathname.length > 1) todo.add(u.href); }
  }
  const traer = async (u) => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw 0; await poner(u, r); return r; }, fila = [...todo];
  const uno = async () => { while (fila.length) { const u = fila.shift(), mio = u.startsWith(HERE); try { const r = await traer(u);
    // Las letras de Google vienen en dos pasos: la hoja dice cuáles son. Solo las latinas.
    if (!mio && u.includes('fonts.googleapis.com')) for (const m of (await r.text()).matchAll(/\/\* (?:latin|music) \*\/[^}]*?url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)) if (!(await guardado(m[1]))) fila.push(m[1]);
  } catch (e) { if (mio) malos++; if (e === TRABADO) malos += fila.splice(0).length; } } };
  await Promise.all(Array.from({ length: 8 }, uno)); return malos;
}
// Si no alcanza a guardar todo, igual queda instalado: lo que falta se guarda la próxima vez.
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(base().catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(Promise.all([self.clients.claim(), limite((async () => { for (const k of await caches.keys()) if (k.startsWith('s936-app-') && k !== CAJA) await caches.delete(k); })(), 5000).catch(() => {})])));

// Ni la red ni la copia contestan: en vez de una pantalla en blanco, un aviso con salida.
const aviso = () => new Response(`<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Studio 9:36</title>
<style>html,body{height:100%;margin:0}body{display:flex;align-items:center;justify-content:center;background:#050505;color:#e8f4f2;font:500 17px/1.5 system-ui,sans-serif}main{display:flex;flex-direction:column;align-items:center;gap:16px;max-width:440px;padding:24px;text-align:center}h1{margin:0;font-size:24px}p{margin:0;color:#a9bcb8}button{display:flex;align-items:center;justify-content:center;min-height:48px;padding:0 28px;border:0;border-radius:12px;background:#26e8e0;color:#04211f;font:700 17px/1 system-ui,sans-serif}</style>
<main role="alert"><h1>El estudio no pudo abrir</h1><p>No llegó la respuesta de internet y en este equipo no hay una copia para abrir sin conexión.</p><p>Tus canciones no se borran. Revisa el internet y toca Actualizar.</p><button type="button" onclick="this.textContent='Actualizando…';location.reload()">Actualizar</button></main></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
// Las páginas que abrieron con la copia piden todo lo demás primero a la copia: así no se mezclan versiones ni se espera archivo por archivo.
const conCopia = new Set();

self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url), pagina = q.mode === 'navigate'; if (q.method !== 'GET' || q.headers.has('range')) return;
  if (!u.href.startsWith(HERE) && !AFUERA.includes(u.hostname)) return;
  // Sonidos, imágenes y letras: primero lo guardado, y se renueva por detrás.
  if (FIJO.test(u.pathname) || AFUERA.includes(u.hostname)) { const red = pedir(e, u); red.catch(() => {}); e.respondWith(buscar(u).then((hay) => hay || red)); return; }
  // La aplicación: lo último publicado; si la red falla o tarda demasiado, lo guardado.
  const red = pedir(e, u), copia = async () => { const hay = await buscar(u); if (hay && pagina && e.resultingClientId) conCopia.add(e.resultingClientId); return hay; }; red.catch(() => {});
  e.respondWith((async () => {
    if (!pagina && conCopia.has(e.clientId)) { const hay = await buscar(u); if (hay) return hay; }
    try { const r = await Promise.race([red, dormir(6000).then(copia)]); if (r && r.status < 400) return r; if (r) return (await copia()) || r; return await (pagina ? Promise.race([red, dormir(14000).then(aviso)]) : red); } catch (_) { return (await copia()) || (pagina ? aviso() : Response.error()); }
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
    const uno = async () => { while (i < falta.length) { const [u, n] = falta[i++]; try { const y = await fetch(u); if (!y.ok) throw 0; await poner(u, y); nuevos++; } catch (_) { malos++; } hechos += n; di({ hechos, total }); } };
    await Promise.all([uno(), uno(), uno(), uno()]); di({ listo: !malos, nuevos, malos });
  })());
});
