// Separar una canción completa en sus canales, dentro de este equipo: no sube nada y no cuesta por canción.
// El motor se cambia aquí sin tocar las pantallas: todas llaman a run() y reciben [{ role, blob }].
// OJO: los modelos de Demucs son solo para investigar y probar (lo dice su autor). Por eso el archivo NO está en el sitio: cada quien lo trae una vez
// y queda en su equipo. Antes de abrir esto a clientes hay que poner otro motor aquí.
(function (root) {
  'use strict';
  const ENGINE = { id: 'demucs-6', name: 'Demucs', size: 59791752, sha: '8183344840a04b9d3618a762d8c7723eeffcaa137a67ff2478c8296a5b745bf6' }, RATE = 44100;
  let db = null; const base = () => db || (db = new Promise((ok, no) => { const r = indexedDB.open('s936_motor', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; }));
  const run1 = async (mode, f) => { const t = (await base()).transaction(['files'], mode), q = f(t.objectStore('files')); return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
  const model = () => Promise.race([run1('readonly', (s) => s.get(ENGINE.id)).catch(() => null), new Promise((ok) => setTimeout(ok, 5000, null))]); // si otra pestaña lo tiene ocupado, no se queda esperando
  // El permiso lo da el dueño en Cuentas y permisos; lo dice el servidor.
  // why: qué falta cuando no se puede («sin_sesion», «red» o «plan»), para decirlo en vez de esconder el botón.
  const state = async (fresh) => { let s = null; try { s = await root.Studio936IA.state(fresh); } catch (_) {} const allowed = !!s?.tasks?.includes('canales'); return { allowed, why: allowed ? '' : !s || s.reason === 'red' ? 'red' : s.reason === 'sin_sesion' ? 'sin_sesion' : s.off?.includes('canales') ? 'apagada' : 'plan', ready: !!await model() }; };
  const says = (why) => { const u = root.Studio936Library?.getCurrentUser?.(); return why === 'sin_sesion' ? 'Para separar canales, entra a tu cuenta desde la Librería.' : why === 'red' ? 'No pude confirmar tu cuenta. Revisa tu internet y prueba otra vez.' : why === 'apagada' ? 'Separar canales está apagado por ahora.' : 'Entraste con ' + (u?.email || 'una cuenta') + ', y esa cuenta no tiene permiso para separar canales. Si tienes otra, entra con ella.'; };
  async function install(file) {
    const wrong = { says: 'Ese no es el archivo del motor. Es «motor-demucs.onnx», el que te mandaron en el chat.' }; if (!file || file.size !== ENGINE.size) throw wrong;
    const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join(''); if (sum !== ENGINE.sha) throw wrong;
    root.navigator.storage?.persist?.().catch(() => {}); try { await run1('readwrite', (s) => s.put(new Blob([file]), ENGINE.id)); } catch (_) { throw { says: 'No hay espacio en este equipo para guardar el motor.' }; }
  }
  const work = (msg, tell, signal) => new Promise((ok, no) => {
    const w = new Worker('js/separar-trabajo.js?v=1', { type: 'module' }), end = (f, x) => { w.terminate(); signal?.removeEventListener('abort', stop); f(x); }, stop = () => end(no, { gone: true }); signal?.addEventListener('abort', stop); let gpu = false;
    w.onerror = (e) => { e.preventDefault(); end(no, { gpu, why: e.message }); }; w.onmessage = ({ data: d }) => { if ('gpu' in d) { gpu = d.gpu; tell(0, null, gpu); } if (d.step) tell(d.step, performance.now(), gpu); if (d.error) end(no, { gpu, why: d.error }); if (d.stems) end(ok, d.stems); }; w.postMessage(msg);
  });
  // blob: la canción. tell(parte de 0 a 1, minutos que faltan o null, si usa la tarjeta gráfica). Devuelve los canales que de verdad suenan.
  async function run(blob, tell, signal) {
    const st = await state(); if (!st.allowed) throw { says: says(st.why) }; const file = await model(); if (!file) throw { says: 'Falta traer el motor.', engine: true };
    let b; try { b = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await blob.arrayBuffer()); } catch (_) { throw { says: 'No pude abrir esa canción. Prueba con MP3, WAV, M4A o MP4.' }; } if (b.duration > 15 * 60) throw { says: 'Esa grabación pasa de 15 minutos. Trae una canción más corta.' }; if (signal?.aborted) throw { gone: true };
    const go = (slow) => { let first = null; return work({ model: file, left: b.getChannelData(0), right: b.getChannelData(b.numberOfChannels > 1 ? 1 : 0), slow }, (part, at, gpu) => { if (at && !first) first = { part, at }; tell(part, at && part > first.part ? (at - first.at) / (part - first.part) * (1 - part) / 60000 : null, gpu); }, signal); };
    let stems; try { stems = await go(false); } catch (e) { if (e.gone) throw e; console.warn('[Separar]', e.why); if (!e.gpu) throw { says: 'Este equipo no pudo separar la canción. Cierra otras pestañas y prueba otra vez.' }; try { stems = await go(true); } catch (x) { if (x.gone) throw x; console.warn('[Separar]', x.why); throw { says: 'Este equipo no pudo separar la canción. Cierra otras pestañas y prueba otra vez.' }; } }
    const top = Math.max(...stems.map((s) => s.loud)); return stems.filter((s) => s.loud > Math.max(1e-4, top * .02)); // un instrumento que no está en la canción no trae canal
  }
  root.Studio936Separar = { state, says, install, run, engine: ENGINE.name };
})(window);
