// Separar una canción completa en sus canales. Hay dos motores y el servidor dice cuál toca (/api/ai, «separar»); las pantallas llaman a run() y reciben [{ role, blob }].
//   nube: con licencia para vender y con costo. La canción sale del equipo, así que la pantalla pide permiso antes. Servidor: src/separar.js.
//   equipo: el de prueba, para dueños y equipo. No sube nada y no cuesta.
// OJO: los modelos de Demucs son solo para investigar y probar (lo dice su autor). Por eso el archivo NO está en el sitio: cada quien lo trae una vez
// y queda en su equipo. A un cliente nunca le toca: el servidor no se lo permite.
(function (root) {
  'use strict';
  const ENGINE = { id: 'demucs-6', name: 'Demucs', size: 59791752, sha: '8183344840a04b9d3618a762d8c7723eeffcaa137a67ff2478c8296a5b745bf6' }, RATE = 44100, CLOUD = 'https://studio936-escenario-api.ripuz.workers.dev/api/separar', LONGEST = 9 * 60;
  let db = null; const base = () => db || (db = new Promise((ok, no) => { const r = indexedDB.open('s936_motor', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; }));
  const run1 = async (mode, f) => { const t = (await base()).transaction(['files'], mode), q = f(t.objectStore('files')); return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
  const model = () => Promise.race([run1('readonly', (s) => s.get(ENGINE.id)).catch(() => null), new Promise((ok) => setTimeout(ok, 5000, null))]); // si otra pestaña lo tiene ocupado, no se queda esperando
  // El permiso lo da el dueño en Cuentas y permisos; lo dice el servidor.
  // cloud: se separa en internet, y left dice cuántas canciones le quedan este mes (null: no se pudo saber). ask: hay algo que decir o pedir antes de empezar.
  // why: qué falta cuando no se puede («sin_sesion», «red» o «plan»), para decirlo en vez de esconder el botón.
  const state = async (fresh) => { let s = null; try { s = await root.Studio936IA.state(fresh); } catch (_) {} const allowed = !!s?.tasks?.includes('canales'); const cloud = allowed && s.separar === 'nube'; let left = null; if (cloud && fresh) try { const d = await call('GET'); left = Math.max(0, d.songs.limit - d.songs.used); } catch (_) {} return { allowed, why: allowed ? '' : !s || s.reason === 'red' ? 'red' : s.reason === 'sin_sesion' ? 'sin_sesion' : s.off?.includes('canales') ? 'apagada' : 'plan', cloud, left, ready: cloud || !!await model() }; };
  // ── En internet ──
  const TELL = { sin_sesion: 'Tu sesión se cerró. Entra otra vez desde la Librería.', sin_plan: 'Tu plan no trae separar canales.', sin_canciones: 'Ya separaste todas las canciones que trae tu plan este mes.', tope_estudio: 'El estudio llegó a su tope de este mes. Prueba el mes que viene.', apagada: 'Separar canales está en pausa por ahora.', muy_larga: 'Esa grabación pasa de 9 minutos. Trae una canción más corta.', muy_corta: 'Esa grabación es muy corta para separarla.', red: 'Se cortó la conexión. Prueba otra vez: si ya se estaba separando, no te cuesta otra canción.' }, NO = 'No se pudo separar la canción. No te contó en tu plan; prueba otra vez en un rato.';
  const nap = (ms, signal) => new Promise((ok, no) => { const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); no({ gone: true }); }, { once: true }); });
  async function call(method, path, o = {}) {
    let res; try { res = await fetch(CLOUD + (path || ''), { method, credentials: 'include', ...(o.body ? { body: o.body, headers: { 'Content-Type': 'audio/wav' } } : {}), signal: o.signal }); if (o.raw && res.ok) return await res.arrayBuffer(); } catch (e) { throw o.signal?.aborted ? { gone: true } : { red: true, says: TELL.red }; }
    const d = await res.json().catch(() => ({})); if (!res.ok) { console.warn('[Separar]', d.error || res.status); throw { says: TELL[d.error] || NO }; } return d;
  }
  function wav(b) {
    const n = b.length, out = new ArrayBuffer(44 + n * 4), v = new DataView(out), pcm = new Int16Array(out, 44), text = (at, t) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0))); text(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, n * 4, true);
    const l = b.getChannelData(0), r = b.getChannelData(b.numberOfChannels > 1 ? 1 : 0), i16 = (x) => Math.max(-32768, Math.min(32767, Math.round(x * 32768))); for (let i = 0; i < n; i++) { pcm[2 * i] = i16(l[i]); pcm[2 * i + 1] = i16(r[i]); } return out;
  }
  // Un canal que llegó: se guarda en FLAC, que pesa la mitad, y se mide qué tan duro suena.
  async function pack(role, data, signal) {
    const b = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(data), { flac } = await import('./separar-flac.js'), f = flac(RATE, b.length), L = b.getChannelData(0), R = b.getChannelData(b.numberOfChannels > 1 ? 1 : 0), i16 = (x) => Int16Array.from(x, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32768)))); let p = 0;
    for (let a = 0; a < b.length; a += 220500) { const l = L.subarray(a, a + 220500), r = R.subarray(a, a + 220500); for (let i = 0; i < l.length; i++) p += l[i] * l[i] + r[i] * r[i]; f.add(i16(l), i16(r)); await nap(0, signal); } return { role, blob: f.end(), loud: Math.sqrt(p / b.length / 2) };
  }
  async function online(b, tell, signal) {
    tell(.02, null); let song = wav(b); const print = [...new Uint8Array(await crypto.subtle.digest('SHA-256', song))].map((x) => x.toString(16).padStart(2, '0')).join(''); // con esta huella, repetir la misma canción no la cobra otra vez
    const { id } = await call('POST', '?huella=' + print, { body: new Blob([song], { type: 'audio/wav' }), signal }); song = null; tell(.2, null);
    let s, miss = 0; const from = Date.now(); for (let n = 0; ; n++) { await nap(Math.min(10000, 3000 + n * 500), signal); try { s = await call('GET', '/' + id, { signal }); miss = 0; } catch (e) { if (!e.red || ++miss > 5) throw e; continue; } if (s.state !== 'espera') break; tell(.2 + .5 * (1 - Math.exp(-(Date.now() - from) / 90000)), null); }
    if (s.state !== 'lista') throw { says: NO }; const out = []; for (const [i, role] of s.canales.entries()) { tell(.7 + .3 * i / s.canales.length, null); out.push(await pack(role, await call('GET', '/' + id + '/' + i, { raw: true, signal }), signal)); }
    call('DELETE', '/' + id).catch(() => {}); tell(1, null); return out; // ya está todo aquí: se borra de allá
  }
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
    const st = await state(); if (!st.allowed) throw { says: says(st.why) }; const file = st.cloud ? null : await model(); if (!file && !st.cloud) throw { says: 'Falta traer el motor.', engine: true };
    let b; try { b = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await blob.arrayBuffer()); } catch (_) { throw { says: 'No pude abrir esa canción. Prueba con MP3, WAV, M4A o MP4.' }; } if (b.duration > 15 * 60) throw { says: 'Esa grabación pasa de 15 minutos. Trae una canción más corta.' }; if (signal?.aborted) throw { gone: true };
    if (st.cloud && b.duration > LONGEST) throw { says: TELL.muy_larga };
    const go = (slow) => { let first = null; return work({ model: file, left: b.getChannelData(0), right: b.getChannelData(b.numberOfChannels > 1 ? 1 : 0), slow }, (part, at, gpu) => { if (at && !first) first = { part, at }; tell(part, at && part > first.part ? (at - first.at) / (part - first.part) * (1 - part) / 60000 : null, gpu); }, signal); };
    let stems; if (st.cloud) stems = await online(b, tell, signal); else try { stems = await go(false); } catch (e) { if (e.gone) throw e; console.warn('[Separar]', e.why); if (!e.gpu) throw { says: 'Este equipo no pudo separar la canción. Cierra otras pestañas y prueba otra vez.' }; try { stems = await go(true); } catch (x) { if (x.gone) throw x; console.warn('[Separar]', x.why); throw { says: 'Este equipo no pudo separar la canción. Cierra otras pestañas y prueba otra vez.' }; } }
    const top = Math.max(...stems.map((s) => s.loud)); return stems.filter((s) => s.loud > Math.max(1e-4, top * .02)); // un instrumento que no está en la canción no trae canal
  }
  root.Studio936Separar = { state, says, install, run, engine: ENGINE.name };
})(window);
