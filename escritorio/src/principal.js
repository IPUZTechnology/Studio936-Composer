// Studio 9:36 para Windows y Mac: el mismo estudio de la página, adentro de una ventana propia.
// Lo que agrega: abre sin internet, todas las entradas de la tarjeta (sonido.js) y una copia de cada canción en una carpeta.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, session, shell, systemPreferences, utilityProcess, MessageChannelMain } = require('electron'), fs = require('fs'), fsp = fs.promises, path = require('path'), { Readable } = require('stream'), { guardar } = require('./carpeta-disco.js'), { spawn } = require('child_process'), { novedades } = require('./novedades.js');
const WEB = path.join(__dirname, '../web'), MIO = 'app://estudio', PAGINA = 'https://ipuztechnology.github.io', API = 'https://studio936-escenario-api.ripuz.workers.dev', AFUERA = 'https://surikov.github.io/';
const TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', mp3: 'audio/mpeg', mp4: 'video/mp4', webm: 'video/webm', woff2: 'font/woff2', wasm: 'application/wasm' };
let ventana = null, sonido = null, porAbrir = null, lista = false;
if (process.env.STUDIO936_DATOS) app.setPath('userData', process.env.STUDIO936_DATOS);
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// ── El estudio ── Sale de web/, nunca de internet. Los videos se piden por pedazos.
const adentro = (base, f) => { const r = path.join(base, f); return r === base || r.startsWith(base + path.sep) ? r : null; };
async function archivo(f, pide, nombre = f) {
  let s; try { s = await fsp.stat(f); } catch (_) { return new Response('', { status: 404 }); } if (!s.isFile()) return new Response('', { status: 404 });
  const h = { 'content-type': TIPOS[path.extname(nombre).slice(1).toLowerCase()] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-cache' }, m = /^bytes=(\d*)-(\d*)$/.exec(pide?.headers.get('range') || '');
  let a = 0, b = s.size - 1; if (m && (m[1] || m[2])) { if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, s.size - +m[2]); if (a > b) return new Response('', { status: 416, headers: { 'content-range': 'bytes */' + s.size } }); h['content-range'] = `bytes ${a}-${b}/${s.size}`; }
  h['content-length'] = String(b - a + 1); return new Response(s.size ? Readable.toWeb(fs.createReadStream(f, { start: a, end: b })) : '', { status: h['content-range'] ? 206 : 200, headers: h });
}
const arreglado = async (r, n) => { try { return new Response(n.arreglar(await fsp.readFile(n.f, 'utf8')), { headers: { 'content-type': TIPOS[path.extname(r).slice(1)], 'cache-control': 'no-cache' } }); } catch (e) { console.error(e.message); return new Response('', { status: 500 }); } };
// Banjo, piano eléctrico y órgano vienen de otra página: se traen una vez y quedan en el equipo.
async function deAfuera(ruta) {
  const f = adentro(path.join(app.getPath('userData'), 'afuera'), ruta); if (!f || !/^[\w./-]+\.js$/.test(ruta)) return new Response('', { status: 404 });
  if (!fs.existsSync(f)) { try { const r = await net.fetch(AFUERA + ruta); if (!r.ok) throw 0; const d = Buffer.from(await r.arrayBuffer()); await fsp.mkdir(path.dirname(f), { recursive: true }); await fsp.writeFile(f + '.parte', d); await fsp.rename(f + '.parte', f); } catch (_) { return new Response('', { status: 503 }); } }
  return archivo(f);
}
function atender(q) {
  const u = new URL(q.url); if (u.host !== 'estudio') return new Response('', { status: 404 }); let r; try { r = decodeURIComponent(u.pathname).slice(1); } catch (_) { return new Response('', { status: 400 }); }
  if (r.startsWith('_afuera/')) return deAfuera(r.slice(8)); if (r.startsWith('_escritorio/')) { const f = { 'entradas.js': 1, 'carpeta.js': 1, 'reloj-worklet.js': 1 }[r.slice(12)]; return f ? archivo(path.join(__dirname, 'pagina', r.slice(12)), q) : new Response('', { status: 404 }); }
  if (!r || r.endsWith('/')) r += 'index.html'; const n = nuevo?.donde(r); if (n) return n.arreglar ? arreglado(r, n) : archivo(n.f, q, r);
  const f = adentro(WEB, r); return f && !r.startsWith('_dentro') ? archivo(f, q) : new Response('', { status: 404 });
}
// El servidor solo conoce la dirección de la página publicada: la aplicación se presenta con ella. Solo con nuestro servidor y con los videos de YouTube.
function presentarse(s) {
  const pone = (h, k, v) => { for (const x of Object.keys(h)) if (x.toLowerCase() === k.toLowerCase()) delete h[x]; if (v != null) h[k] = v; };
  s.webRequest.onBeforeSendHeaders({ urls: [API + '/*', 'https://www.youtube-nocookie.com/*', 'https://www.youtube.com/*'] }, (d, ok) => { const h = d.requestHeaders; if (d.url.startsWith(API)) { if (Object.keys(h).some((k) => k.toLowerCase() === 'origin')) pone(h, 'Origin', PAGINA); } pone(h, 'Referer', PAGINA + '/'); ok({ requestHeaders: h }); });
  s.webRequest.onHeadersReceived({ urls: [API + '/*'] }, (d, ok) => { const h = d.responseHeaders; if (Object.keys(h).some((k) => k.toLowerCase() === 'access-control-allow-origin')) pone(h, 'Access-Control-Allow-Origin', [MIO]); for (const k of Object.keys(h)) if (k.toLowerCase() === 'set-cookie') h[k] = h[k].map((c) => c.replace(/;\s*partitioned/i, '')); ok({ responseHeaders: h }); });
}

// ── Las entradas de la tarjeta ── Viven en un proceso aparte: si un controlador de sonido falla, el estudio sigue abierto.
const espera = new Map(); let turno = 0;
function prende() {
  if (sonido) return sonido; const p = sonido = utilityProcess.fork(path.join(__dirname, 'sonido.js'), [], { serviceName: 'Sonido de Studio 9-36' });
  p.on('message', (m) => { if (m.n) { const e = espera.get(m.n); espera.delete(m.n); e?.(m); } else if (ventana) ventana.webContents.send('sonido', m); });
  p.on('exit', () => { if (sonido === p) sonido = null; for (const [n, e] of espera) { espera.delete(n); e({ mal: 'cerrado' }); } if (ventana && !ventana.isDestroyed()) ventana.webContents.send('sonido', { caido: true }); }); return p;
}
const pedir = (m, puertos, ms = 8000) => new Promise((ok) => { const n = ++turno, p = prende(), t = setTimeout(() => { if (!espera.delete(n)) return; ok({ mal: 'tarde' }); p.kill(); }, ms); espera.set(n, (r) => { clearTimeout(t); ok(r); }); p.postMessage({ ...m, n }, puertos); });
const mia = (e) => e.senderFrame && e.senderFrame.origin === MIO || (() => { throw new Error('no'); })();
const permisoMac = async () => process.platform !== 'darwin' || systemPreferences.askForMediaAccess('microphone');
ipcMain.handle('sonido:lista', async (e) => { mia(e); return (await permisoMac()) ? pedir({ que: 'lista' }, [], 15000) : { aparatos: [] }; });
ipcMain.handle('sonido:abre', async (e, o) => { mia(e); if (!await permisoMac()) return { mal: 'permiso' }; const { port1, port2 } = new MessageChannelMain(), r = await pedir({ que: 'abre', id: String(o.id), tasa: +o.tasa || 0 }, [port1]); if (!r.mal) e.sender.postMessage('sonido:puerto', { toma: o.toma }, [port2]); return r; });
ipcMain.handle('sonido:cierra', (e, toma) => { mia(e); return sonido ? pedir({ que: 'cierra', toma: +toma }) : {}; });

// ── La carpeta de las canciones ──
const ajustesF = () => path.join(app.getPath('userData'), 'ajustes.json'), ajustes = () => { try { return JSON.parse(fs.readFileSync(ajustesF(), 'utf8')); } catch (_) { return {}; } }, ajusta = (x) => { try { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(ajustesF(), JSON.stringify({ ...ajustes(), ...x }, null, 1)); } catch (_) {} };
const carpeta = () => process.env.STUDIO936_CARPETA || ajustes().carpeta || path.join(app.getPath('documents'), 'Studio 9-36');
ipcMain.handle('carpeta:guarda', async (e, o) => { mia(e); if (typeof o.id !== 'string' || !(o.datos instanceof ArrayBuffer)) return { mal: true }; try { const f = await guardar(carpeta(), o.id, o.titulo, Buffer.from(o.datos), ajustes().archivos || {}); ajusta({ archivos: { ...ajustes().archivos, [o.id]: path.basename(f) } }); return { archivo: path.basename(f), carpeta: path.basename(carpeta()) }; } catch (x) { console.error(x); return { mal: x.code || true }; } });
ipcMain.handle('lista', (e) => { mia(e); lista = true; const f = porAbrir; porAbrir = null; if (f) abrirProyecto(f); });
async function abrirProyecto(f) {
  if (!/\.s936$/i.test(f)) return; if (!lista || !ventana) { porAbrir = f; if (!ventana && app.isReady()) abre(); return; }
  try { const d = await fsp.readFile(f); ventana.webContents.send('abrir', { nombre: path.basename(f), datos: d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) }); ventana.show(); } catch (_) { dialog.showErrorBox('No pude abrir el archivo', path.basename(f)); }
}

// ── Novedades ── La aplicación se actualiza sola (novedades.js). Aquí solo se decide cuándo: nunca mientras una entrada está abierta, se graba o suena algo.
let nuevo = null, entradas = false, sonaba = 0, prueba = 0, estrena = false, reabrir = false, apagan = false, ultimoAviso = 0;
const suena = () => { if (ventana && !ventana.isDestroyed() && ventana.webContents.isCurrentlyAudible()) sonaba = Date.now(); return Date.now() - sonaba; }, ocupado = () => entradas || suena() < 20000, cuenta = () => ({ ...nuevo.estado(), estrena, ocupado: entradas || suena() < 3000 });
const avisa = (x) => { if (x.fase === 'baja' && Date.now() - ultimoAviso < 250 && x.parte < 1) return; ultimoAviso = Date.now(); if (ventana && !ventana.isDestroyed()) ventana.webContents.send('novedades', cuenta()); };
function preparaNovedades() {
  const local = /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.STUDIO936_NOVEDADES || '') && process.env.STUDIO936_NOVEDADES; // solo para las pruebas
  nuevo = novedades({ base: path.join(app.getPath('userData'), 'estudio'), web: WEB, casco: app.getVersion(), sistema: process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux', trae: (u, o) => net.fetch(u, { ...o, cache: 'no-store', credentials: 'omit' }), ocupado, avisa, ...(local ? { desde: { rama: local + '/rama', compara: local + '/compara/', arbol: local + '/arbol/', archivo: local + '/archivo/', casco: local + '/casco/' } } : {}) });
  nuevo.elige(); try { nuevo.limpia(); } catch (e) { console.warn(e.message); } setInterval(suena, 1000); setTimeout(() => nuevo.busca(), +process.env.STUDIO936_BUSCA || 20000); setInterval(() => nuevo.busca(), 4 * 3600e3);
}
// Una versión recién puesta tiene un minuto para abrir bien. Si no, se vuelve a la anterior y se carga otra vez.
const vigila = () => { clearTimeout(prueba); prueba = setTimeout(vuelve, +process.env.STUDIO936_ESPERA || 60000); }, vuelve = () => { clearTimeout(prueba); if (!nuevo.noAbrio() || !ventana || ventana.isDestroyed()) return; console.warn('[Novedades] no abrió: vuelve la anterior'); session.defaultSession.clearCodeCaches({}).finally(() => { if (ventana && !ventana.isDestroyed()) { ventana.loadURL(MIO + '/'); vigila(); } }); };
ipcMain.handle('novedades:estado', (e) => { mia(e); return cuenta(); }); ipcMain.handle('novedades:busca', (e) => { mia(e); nuevo.busca(); return cuenta(); }); ipcMain.handle('novedades:entradas', (e, si) => { mia(e); entradas = !!si; avisa(nuevo.estado()); });
ipcMain.handle('novedades:abrio', (e) => { mia(e); clearTimeout(prueba); if (nuevo.abrio()) { estrena = true; avisa(nuevo.estado()); } });
ipcMain.handle('novedades:reabre', (e) => { mia(e); if (cuenta().ocupado) return { ocupado: true }; reabrir = true; setTimeout(() => app.quit(), 50); return {}; });
// Al salir, Windows pone el casco nuevo por debajo. Si el equipo se está apagando, se deja para la próxima.
app.on('before-quit', () => { clearTimeout(prueba); }); let puesto = false;
app.on('will-quit', (e) => {
  if (puesto) return; puesto = true; const otra = () => { if (reabrir) app.relaunch(); }; if (process.platform !== 'win32' || apagan || !nuevo?.estado().nuevo || nuevo.estado().nuevo.mano) return otra();
  e.preventDefault(); nuevo.instalador().then((f) => { if (f) spawn(f, ['--updated', '/S', ...(reabrir ? ['--force-run'] : [])], { detached: true, stdio: 'ignore' }).on('error', (x) => console.error(x.message)).unref(); else otra(); }).catch(otra).finally(() => setTimeout(() => app.quit(), 300));
});

// ── La ventana ──
function menu() {
  const mac = process.platform === 'darwin', pagina = (js) => () => ventana?.webContents.executeJavaScript(js, true).catch(() => {});
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ label: 'Studio 9:36', submenu: [{ role: 'about', label: 'Acerca de Studio 9:36' }, { type: 'separator' }, { role: 'hide', label: 'Ocultar' }, { role: 'unhide', label: 'Mostrar todo' }, { type: 'separator' }, { role: 'quit', label: 'Salir' }] }] : []),
    { label: 'Archivo', submenu: [
      { label: 'Abrir un proyecto…', accelerator: 'CmdOrCtrl+O', click: async () => { const r = await dialog.showOpenDialog(ventana, { defaultPath: carpeta(), filters: [{ name: 'Proyecto de Studio 9:36', extensions: ['s936'] }], properties: ['openFile'] }); if (r.filePaths[0]) abrirProyecto(r.filePaths[0]); } },
      { label: 'Exportar…', accelerator: 'CmdOrCtrl+E', click: pagina('Studio936Exportar.open()') }, { type: 'separator' },
      { label: 'Ver mis canciones en el disco', click: async () => { await fsp.mkdir(carpeta(), { recursive: true }); shell.openPath(carpeta()); } },
      { label: 'Cambiar la carpeta…', click: async () => { const r = await dialog.showOpenDialog(ventana, { title: 'Carpeta de tus canciones', defaultPath: carpeta(), properties: ['openDirectory', 'createDirectory'] }); if (r.filePaths[0]) ajusta({ carpeta: r.filePaths[0] }); } },
      ...(mac ? [] : [{ type: 'separator' }, { role: 'quit', label: 'Salir' }])] },
    { label: 'Edición', submenu: [{ role: 'undo', label: 'Deshacer' }, { role: 'redo', label: 'Rehacer' }, { type: 'separator' }, { role: 'cut', label: 'Cortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Pegar' }, { role: 'selectAll', label: 'Seleccionar todo' }] },
    { label: 'Ver', submenu: [{ role: 'togglefullscreen', label: 'Pantalla completa' }, { type: 'separator' }, { role: 'zoomIn', label: 'Más grande' }, { role: 'zoomOut', label: 'Más pequeño' }, { role: 'resetZoom', label: 'Tamaño normal' }] },
    { label: 'Ayuda', submenu: [{ label: 'Guía', click: pagina('Studio936Guia.open()') }, { label: 'Buscar novedades', click: pagina("Studio936Library.open({ tab: 'app' })") }, { label: 'Versión ' + app.getVersion(), enabled: false }] }]));
}
function abre() {
  const a = ajustes().ventana || {}; lista = false;
  const v = ventana = new BrowserWindow({ width: a.width || 1500, height: a.height || 940, x: a.x, y: a.y, minWidth: 900, minHeight: 620, title: 'Studio 9:36', ...(process.platform === 'linux' ? { icon: path.join(WEB, 'docs/app/icono-512.png') } : {}), backgroundColor: '#050505', show: false, autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'puente.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
  if (a.maximizada !== false) v.maximize(); v.once('ready-to-show', () => v.show()); v.on('page-title-updated', (e) => e.preventDefault());
  v.on('close', () => ajusta({ ventana: { ...v.getNormalBounds(), maximizada: v.isMaximized() } })); v.on('closed', () => { ventana = null; lista = false; entradas = false; sonido?.kill(); }); v.on('session-end', () => { apagan = true; });
  const w = v.webContents; w.on('will-prevent-unload', (e) => { if (dialog.showMessageBoxSync(v, { type: 'question', message: '¿Salir ahora?', detail: 'Hay una grabación en marcha o un cambio sin aplicar. Lo que ya grabaste queda a salvo; el cambio sin aplicar se pierde.', buttons: ['Quedarme', 'Salir'], defaultId: 0, cancelId: 0 }) === 1) e.preventDefault(); else reabrir = false; });
  // Los enlaces se abren en el navegador; la ventana nunca sale del estudio.
  w.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; }); w.on('will-navigate', (e) => { if (!e.url.startsWith(MIO + '/')) { e.preventDefault(); if (/^https:\/\//.test(e.url)) shell.openExternal(e.url); } });
  w.on('did-start-navigation', (d) => { if (d.isMainFrame && !d.isSameDocument) { lista = false; entradas = false; if (sonido) pedir({ que: 'cierra-todo' }); } });
  w.on('render-process-gone', () => vuelve()); const c = nuevo.cual(); vigila(); // lo guardado para abrir rápido es de la versión de antes
  (ajustes().ultima === c ? Promise.resolve() : session.defaultSession.clearCodeCaches({}).then(() => ajusta({ ultima: c }))).finally(() => { if (!v.isDestroyed()) v.loadURL(MIO + '/'); });
}
if (!app.requestSingleInstanceLock()) app.quit(); else {
  const pedido = (l) => l.find((x) => /\.s936$/i.test(x)); porAbrir = pedido(process.argv.slice(1)) || null;
  app.on('second-instance', (_, l) => { const f = pedido(l); if (ventana) { if (ventana.isMinimized()) ventana.restore(); ventana.focus(); } if (f) abrirProyecto(f); }); app.on('open-file', (e, f) => { e.preventDefault(); abrirProyecto(f); });
  app.whenReady().then(() => {
    const s = session.defaultSession, permite = new Set(['media', 'midi', 'midiSysex', 'fullscreen', 'speaker-selection', 'fileSystem', 'clipboard-sanitized-write', 'clipboard-read', 'screen-wake-lock', 'persistent-storage']), deCasa = (u) => String(u || '').startsWith(MIO);
    preparaNovedades(); protocol.handle('app', atender); presentarse(s); s.setPermissionRequestHandler((w, p, ok, d) => ok((permite.has(p) && deCasa(d.requestingUrl)) || p === 'fullscreen')); s.setPermissionCheckHandler((w, p, o) => permite.has(p) && deCasa(o)); menu(); abre();
    // Los instrumentos de afuera se traen con calma la primera vez que hay internet.
    setTimeout(() => ventana?.webContents.executeJavaScript('window.Studio936SampleEngine?.remoteFiles?.()||[]').then(async (l) => { for (const u of l) if (String(u).startsWith('/_afuera/')) await deAfuera(u.slice(9)); }).catch(() => {}), 8000);
  });
  app.on('activate', () => { if (!ventana && app.isReady()) abre(); }); app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
