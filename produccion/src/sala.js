// La sala del Estudio: las canciones que se pasaron desde el DAW. Cada una es una copia de sus canales, aparte de la canción, y se guarda en este equipo.
// canciones: { id, song, title, author, style, print, at, fresh, rev, st, todo, sent, n, len }. audio: una ficha por versión y, aparte, el sonido de cada canal (una sola ficha con todo no cabe en el navegador).
let db = null; const spare = new Map(); // spare: lo que no cupo en el disco, mientras la página siga abierta
const base = () => db || (db = new Promise((ok, no) => { const r = indexedDB.open('s936_estudio', 1); r.onupgradeneeded = () => { r.result.createObjectStore('canciones', { keyPath: 'id' }); r.result.createObjectStore('audio', { keyPath: 'k' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; }));
const run = async (store, mode, f) => { const d = await base(); return new Promise((ok, no) => { const t = d.transaction(store, mode), r = f(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || new Error('guardar')); }); };
const all = (id, rev = '') => IDBKeyRange.bound(id + '|' + rev, id + '|' + rev + '\uffff'), breath = () => new Promise((r) => setTimeout(r));

// El audio va en 24 bits, y los silencios largos no se guardan: pesa la mitad y suena igual.
const BLOCK = 24000, FULL = 8388607;
export function pack(x) {
  const parts = [], n = x.length, all = Math.ceil(n / BLOCK), quiet = (b) => { for (let i = b * BLOCK, z = Math.min(n, i + BLOCK); i < z; i++) if (x[i] > 6e-8 || x[i] < -6e-8) return false; return true; }; let from = -1, top = 1;
  for (let i = 0; i < n; i++) { const v = x[i] < 0 ? -x[i] : x[i]; if (v > top) top = v; } // lo que pasa de 1 no se corta: se guarda con su medida
  for (let b = 0; b <= all; b++) { const off = b === all || quiet(b); if (!off && from < 0) from = b; if (off && from >= 0) { const a = from * BLOCK, z = Math.min(n, b * BLOCK), o = new Uint8Array((z - a) * 3); for (let i = a, k = 0; i < z; i++) { const v = Math.round(x[i] / top * FULL); o[k++] = v & 255; o[k++] = (v >> 8) & 255; o[k++] = (v >> 16) & 255; } parts.push([a, o]); from = -1; } }
  return { n, top, parts };
}
export function unpack({ n, top, parts }) { const x = new Float32Array(n), g = top / FULL; for (const [a, o] of parts) for (let k = 0, i = a; k < o.length; k += 3) x[i++] = ((o[k] | (o[k + 1] << 8) | (o[k + 2] << 16)) << 8 >> 8) * g; return x; }

export async function list() { let l = []; try { l = await run('canciones', 'readonly', (s) => s.getAll()) || []; } catch (_) {} for (const v of spare.values()) l = [...l.filter((x) => x.id !== v.meta.id), v.meta]; return l.sort((a, b) => b.at - a.at); }
const sheet = ({ tracks, ...head }) => ({ ...head, tracks: tracks.map(({ id, name, sound, gain, pan, lane, fx, guest, sounds }) => ({ id, name, sound, gain, pan, lane, fx, guest, sounds: sounds.map((x) => ({ rate: x.rate, chans: x.chans.length })) })) });
// song.tracks[].sounds: [{ rate, chans: [Float32Array…] }], primero como sonó y después cada toma por separado. Falso: no cupo, y queda solo mientras la página siga abierta.
export async function put(meta, song) {
  const was = meta.rev, m = { ...meta, rev: Date.now().toString(36) }, key = m.id + '|' + m.rev + '|'; try {
    for (let i = 0; i < song.tracks.length; i++) for (let j = 0; j < song.tracks[i].sounds.length; j++) for (let c = 0; c < song.tracks[i].sounds[j].chans.length; c++) { const p = pack(song.tracks[i].sounds[j].chans[c]); await run('audio', 'readwrite', (s) => s.put({ k: key + [i, j, c].join('.'), ...p })); await breath(); }
    await run('audio', 'readwrite', (s) => s.put({ k: key, head: sheet(song) })); await run('canciones', 'readwrite', (s) => s.put(m)); spare.delete(m.id); if (was) await run('audio', 'readwrite', (s) => s.delete(all(m.id, was + '|'))); navigator.storage?.persist?.()?.catch?.(() => {}); return m;
  } catch (e) { console.warn('[Estudio] guardar', e); run('audio', 'readwrite', (s) => s.delete(all(m.id, m.rev + '|'))).catch(() => {}); spare.set(m.id, { meta: { ...m, loose: true }, song }); return spare.get(m.id).meta; }
}
export async function note(meta) { const s = spare.get(meta.id); if (s) { s.meta = meta; return; } try { await run('canciones', 'readwrite', (c) => c.put(meta)); } catch (e) { console.warn('[Estudio] guardar', e); } }
export async function load(meta, tell = () => {}) {
  const s = spare.get(meta.id); if (s) return { ...s.song, tracks: s.song.tracks.map((t) => ({ ...t })) }; const key = meta.id + '|' + meta.rev + '|', { head } = await run('audio', 'readonly', (a) => a.get(key)) || {}; if (!head) throw new Error('perdida');
  for (let i = 0; i < head.tracks.length; i++) { const t = head.tracks[i]; tell(i / head.tracks.length, t.name); for (let j = 0; j < t.sounds.length; j++) { const chans = []; for (let c = 0; c < t.sounds[j].chans; c++) { chans.push(unpack(await run('audio', 'readonly', (a) => a.get(key + [i, j, c].join('.'))))); await breath(); } t.sounds[j] = { rate: t.sounds[j].rate, chans }; } } return head;
}
// Un músico invitado desde la cabina se suma a la copia.
export async function addTrack(meta, song) { const s = spare.get(meta.id); if (s) { s.song = song; return; } const i = song.tracks.length - 1, key = meta.id + '|' + meta.rev + '|', t = song.tracks[i]; for (let c = 0; c < t.sounds[0].chans.length; c++) { const p = pack(t.sounds[0].chans[c]); await run('audio', 'readwrite', (a) => a.put({ k: key + [i, 0, c].join('.'), ...p })); } await run('audio', 'readwrite', (a) => a.put({ k: key, head: sheet(song) })); }
export async function drop(id) { spare.delete(id); try { await run('canciones', 'readwrite', (s) => s.delete(id)); await run('audio', 'readwrite', (s) => s.delete(all(id))); } catch (e) { console.warn('[Estudio] quitar', e); } }

// En qué va cada canción y qué le falta, en palabras. rel: lo que dice la revisión, si ya se envió.
export const STAGES = ['Cabina', 'Máster', 'Entrega', 'Revisión'];
const many = (n) => (n === 1 ? '1 canal' : n + ' canales');
export function stateOf(m, rel) {
  if (rel && rel.state !== 'borrador') return { aprobada: { at: 4, need: 'Aprobada.', good: true }, recomendada: { at: 4, need: 'Aprobada, con recomendaciones.', good: true }, arreglar: { at: 0, need: 'La revisión pidió arreglos.', warn: true, go: 'Volver a la cabina' }, no: { at: 3, need: 'La revisión no la aprobó.', warn: true } }[rel.state] || { at: 3, need: 'En revisión.' };
  if (m.fresh && !m.st?.step) return { at: 0, need: many(m.n) + '. Todavía no la has abierto.', go: 'Entrar a la cabina' }; const step = m.st?.step;
  if (step === 'entregar') { const o = m.st.oks || {}, left = !o.entregar?.at; return { at: 2, need: left ? 'Falta el visto bueno de dirección.' : 'Lista para enviar a revisión.', warn: left, go: 'Seguir en Entrega' }; }
  if (step === 'masterizar') return { at: 1, need: 'Falta escoger el máster.', go: 'Seguir en Máster' };
  return { at: 0, need: m.todo?.length ? 'Por arreglar: ' + m.todo.join(', ') + '.' : 'Sigue la mezcla.', warn: !!m.todo?.length, go: 'Entrar a la cabina' };
}
