// Las sesiones largas de DJ, por detrás: qué hay en el disco, la copia liviana y qué sube a la nube. La pantalla está en Sesiones.jsx.
// Solo en la aplicación de Windows y Mac (escritorio/src/pagina/disco.js). En el navegador no hay Studio936Disco y nada de esto aparece.
const M = window.Studio936Library.motor, W = 44100 * 4, MP3 = 24000, R = () => window.Studio936Respaldo;
export const LARGA = 3600; // de ahí para arriba no cabe en un plato ni en un canal: esos cargan la canción completa en la memoria
export const disco = () => window.Studio936Disco || null, own = (a) => !!a.disk && !!disco(), list = () => M.store.audios.filter(own).sort((a, b) => b.addedAt - a.addedAt);
export const size = (b) => (b >= 2 ** 30 ? (b / 2 ** 30).toLocaleString('es', { maximumFractionDigits: b >= 100 * 2 ** 30 ? 0 : 1 }) + ' GB' : Math.max(1, Math.round(b / 2 ** 20)) + ' MB');
export const long = (s) => { s = Math.floor(s || 0); return Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
export const weigh = (sec) => sec * W, light = (sec) => sec * MP3, left = (free) => { const m = free / W / 60; return m >= 120 ? Math.floor(m / 60) + ' horas' : Math.floor(m) + ' minutos'; };
export const T = { place: null, half: [], fresh: null, job: null, bad: '' };
export async function look() { if (!disco()) return; try { [T.place, T.half] = await Promise.all([disco().lugar(), disco().medias()]); await disco().mira(list().map((a) => a.disk.id)); } catch (e) { console.warn('sesiones', e); } M.bump(); }
const WHY = { ENOSPC: 'No cabe en el disco. Libera espacio y prueba otra vez.', EACCES: 'Esa carpeta no deja guardar. Escoge otra.', EPERM: 'Esa carpeta no deja guardar. Escoge otra.', no_esta: 'No encuentro el archivo de esa sesión.' };
export async function go(f) { T.bad = ''; try { return await f(); } catch (e) { console.warn('sesiones', e); T.bad = WHY[e?.code] || 'No se pudo. Prueba otra vez.'; M.bump(); return null; } }
export const nameFor = (d) => 'Sesión del ' + d.toLocaleDateString('es', { day: 'numeric', month: 'long' }) + ', ' + d.toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' });
// Cierra la grabación (o la que quedó a medias) y la pone en la lista. Devuelve la ficha.
export async function keep(id, title, more = {}) { const r = await disco().termina(id, title), a = M.addSession({ title, disk: { id: r.id, path: r.path, size: r.size }, dur: r.dur, addedAt: r.desde, apart: r.aparte || undefined, ...more }, r.onda); T.half = T.half.filter((h) => h.id !== id); await look(); return { a, away: r.fuera }; }
// Dónde está: lo que se ve en la lista. copy: la copia liviana, que es un audio como los demás.
export function where(a) {
  const mark = (id) => R()?.mark('audio', id) || '', copy = a.light && M.find('audios', a.light);
  if (disco().falta(a.disk.id)) return ['lejos', 'No encuentro el archivo', 'Conecta su disco o escoge su carpeta', 'carpeta'];
  if (R()?.choose && R().choice('audio', a.id) === 'nube') { const m = mark(a.id); return m === 'nube' ? ['nube', 'Original en la nube', 'Y en este computador', 'nube'] : m === 'sube' ? ['sube', 'Subiendo la original', Math.round(R().state.part * 100) + ' %', 'sube'] : ['espera', 'Falta subir la original', m === 'lleno' ? 'No cupo en tu nube' : 'Sube sola cuando haya internet', 'equipo']; }
  if (copy) { const m = mark(copy.id); return m === 'nube' ? ['liviana', 'Copia liviana en la nube', 'La original, en este computador', 'nube'] : m === 'sube' ? ['sube', 'Subiendo la copia liviana', Math.round(R().state.part * 100) + ' %', 'sube'] : ['espera', 'Copia liviana sin subir', m === 'lleno' ? 'No cupo en tu nube' : M.cloud().user ? 'Sube sola cuando haya internet' : 'Entra a tu cuenta para subirla', 'equipo']; }
  return ['aqui', 'Solo en este computador', 'Sin copia en la nube', 'equipo'];
}
// La copia en MP3 se hace leyendo el disco por pedazos, en un programa aparte: la pantalla sigue libre.
export function lighten(a) {
  if (T.job || (a.light && M.find('audios', a.light))) return Promise.resolve(); T.job = { id: a.id, part: 0 }; T.bad = ''; M.bump();
  return new Promise((ok) => { const w = new Worker('libreria/mp3-trabajo.js?v=2'), end = (bad) => { w.terminate(); T.job = null; if (bad) T.bad = 'No pude hacer la copia liviana. La original sigue bien en tu computador.'; M.bump(); ok(); }; w.onerror = () => end(true);
    w.onmessage = async ({ data }) => { if (data.bad) return end(true); if (data.part !== undefined) { if (T.job) T.job.part = data.part; return M.bump(); } const r = await M.addAudio({ title: a.title + ' (copia liviana)', author: a.author, blob: new Blob(data.mp3, { type: 'audio/mpeg' }), dur: a.dur, bpm: a.bpm, mix: true, file: a.title + '.mp3' }); if (M.find('audios', a.id)) { a.light = r.id; M.saved(); } R()?.soon?.(); end(!r.kept); };
    w.postMessage({ url: new URL(disco().url(a.disk.id), location.href).href, bytes: a.disk.size }); });
}
export async function send(a, to) { if (R()?.choose) R().choose('audio', a.id, to === 'nube' ? 'nube' : 'aqui'); if (to === 'liviana') lighten(a); M.bump(); }
if (disco()) { look(); setInterval(() => { if (!document.hidden) look(); }, 60000); }
