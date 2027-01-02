// La sala del Estudio: las canciones que se pasaron desde el DAW. Cada una es una copia de sus canales, aparte de la canción, y se guarda en este equipo.
// canciones: { id, song, title, author, style, print, at, fresh, rev, st, todo, sent, n, len, ver, guests, marks, far }. ver: cuál pasada es, igual en todos los equipos; far: llegó de la nube y falta armar su sonido aquí (js/respaldo.js). audio: una ficha por versión y, aparte, el sonido de cada canal (una sola ficha con todo no cabe en el navegador).
let db = null; const spare = new Map(); // spare: lo que no cupo en el disco, mientras la página siga abierta
const base = () => db || (db = new Promise((ok, no) => { const r = indexedDB.open('s936_estudio', 1); r.onupgradeneeded = () => { r.result.createObjectStore('canciones', { keyPath: 'id' }); r.result.createObjectStore('audio', { keyPath: 'k' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; }));
const run = async (store, mode, f) => { const d = await base(); return new Promise((ok, no) => { const t = d.transaction(store, mode), r = f(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || new Error('guardar')); }); };
const all = (id, rev = '') => IDBKeyRange.bound(id + '|' + rev, id + '|' + rev + '\uffff'), breath = () => new Promise((r) => setTimeout(r));

// El audio va en 24 bits, y los silencios largos no se guardan: pesa la mitad y suena igual.
const BLOCK = 24000, FULL = 8388607;
function* packing(x) {
  const parts = [], n = x.length, all = Math.ceil(n / BLOCK), quiet = (b) => { for (let i = b * BLOCK, z = Math.min(n, i + BLOCK); i < z; i++) if (x[i] > 6e-8 || x[i] < -6e-8) return false; return true; }, spans = []; let from = -1, top = 1;
  for (let b = 0; b < all; b++) { for (let i = b * BLOCK, z = Math.min(n, i + BLOCK); i < z; i++) { const v = x[i] < 0 ? -x[i] : x[i]; if (v > top) top = v; } yield; } // lo que pasa de 1 no se corta: se guarda con su medida
  for (let b = 0; b <= all; b++) { const off = b === all || quiet(b); if (!off && from < 0) from = b; if (off && from >= 0) { spans.push([from * BLOCK, Math.min(n, b * BLOCK)]); from = -1; } if (!(b & 7)) yield; }
  for (const [a, z] of spans) { const o = new Uint8Array((z - a) * 3); for (let i = a, k = 0; i < z; i++) { const v = Math.round(x[i] / top * FULL); o[k++] = v & 255; o[k++] = (v >> 8) & 255; o[k++] = (v >> 16) & 255; if (i % BLOCK === 0) yield; } parts.push([a, o]); }
  return { n, top, parts };
}
export function pack(x) { const g = packing(x); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
// Lo mismo, a ratitos, para que la pantalla no se trabe mientras se guarda.
async function packSoft(x) { const g = packing(x); let r = g.next(), t = performance.now(); while (!r.done) { if (performance.now() - t > 8) { await breath(); t = performance.now(); } r = g.next(); } return r.value; }
export function unpack({ n, top, parts }) { const x = new Float32Array(n), g = top / FULL; for (const [a, o] of parts) for (let k = 0, i = a; k < o.length; k += 3) x[i++] = ((o[k] | (o[k + 1] << 8) | (o[k + 2] << 16)) << 8 >> 8) * g; return x; }

export async function list() { let l = []; try { l = await run('canciones', 'readonly', (s) => s.getAll()) || []; } catch (_) {} for (const v of spare.values()) l = [...l.filter((x) => x.id !== v.meta.id), v.meta]; return l.sort((a, b) => b.at - a.at); }
const sheet = ({ tracks, ...head }) => ({ ...head, tracks: tracks.map(({ id, name, sound, gain, pan, lane, fx, guest, plays, owes, h, sounds }) => ({ id, name, sound, gain, pan, lane, fx, guest, plays, owes, h, sounds: sounds.map((x) => ({ rate: x.rate, chans: x.chans.length })) })) });
// song.tracks[].sounds: [{ rate, chans: [Float32Array…] }], primero como sonó y después cada toma por separado. Falso: no cupo, y queda solo mientras la página siga abierta.
export async function put(meta, song) { const m = await copyIn(meta, song); if (!m.loose) return m; spare.delete(m.id); await clean(); return copyIn(meta, song); } // si no cupo, se suelta lo ya hecho (se puede rehacer) y se prueba otra vez
async function copyIn(meta, song) {
  const was = meta.rev, m = { ...meta, rev: Date.now().toString(36) }, key = m.id + '|' + m.rev + '|'; delete m.loose; try {
    for (const t of song.tracks) if (t.lane && !t.h) t.h = stamp(t);
    for (let i = 0; i < song.tracks.length; i++) for (let j = 0; j < song.tracks[i].sounds.length; j++) for (let c = 0; c < song.tracks[i].sounds[j].chans.length; c++) { const p = pack(song.tracks[i].sounds[j].chans[c]); await run('audio', 'readwrite', (s) => s.put({ k: key + [i, j, c].join('.'), ...p })); await breath(); }
    await run('audio', 'readwrite', (s) => s.put({ k: key, head: sheet(song) })); await run('canciones', 'readwrite', (s) => s.put(m)); spare.delete(m.id); if (was) await inherit(m, was, song).catch(() => {}); if (was) await run('audio', 'readwrite', (s) => s.delete(all(m.id, was + '|'))); navigator.storage?.persist?.()?.catch?.(() => {}); return m;
  } catch (e) { console.warn('[Estudio] guardar', e); run('audio', 'readwrite', (s) => s.delete(all(m.id, m.rev + '|'))).catch(() => {}); spare.set(m.id, { meta: { ...m, loose: true }, song }); return spare.get(m.id).meta; }
}
export async function note(meta) { const s = spare.get(meta.id); if (s) { s.meta = meta; return; } try { await run('canciones', 'readwrite', (c) => c.put(meta)); window.Studio936Respaldo?.soon(); } catch (e) { console.warn('[Estudio] guardar', e); } }
export async function load(meta, tell = () => {}) {
  const s = spare.get(meta.id); if (s) return { ...s.song, tracks: s.song.tracks.map((t) => ({ ...t })) }; const key = meta.id + '|' + meta.rev + '|', { head } = await run('audio', 'readonly', (a) => a.get(key)) || {}; if (!head) throw new Error('perdida');
  for (let i = 0; i < head.tracks.length; i++) { const t = head.tracks[i]; tell(i / head.tracks.length, t.name); for (let j = 0; j < t.sounds.length; j++) { const chans = []; for (let c = 0; c < t.sounds[j].chans; c++) { chans.push(unpack(await run('audio', 'readonly', (a) => a.get(key + [i, j, c].join('.'))))); await breath(); } t.sounds[j] = { rate: t.sounds[j].rate, chans }; } } return head;
}
// Lo ya hecho: canales medidos, oídos y arreglados, la mezcla y el máster. Así, al volver, solo se rehace lo que cambió. w dice de qué salió: si ya no coincide, no sirve.
// Vive junto a la copia (rev|~nombre) y se borra con ella. Si no cabe, no pasa nada: se rehace.
const place = (m, name) => m.id + '|' + m.rev + '|~' + name, alive = async (m) => !spare.has(m.id) && (await run('canciones', 'readonly', (s) => s.get(m.id)))?.rev === m.rev; let full = false;
export async function keep(meta, name, w, facts, sounds = []) {
  if (full) return false; const k = place(meta, name); try { for (let i = 0; i < sounds.length; i++) { const p = await packSoft(sounds[i]); if (!await alive(meta)) return false; await run('audio', 'readwrite', (s) => s.put({ k: k + '.' + i, w, ...p })); } if (!await alive(meta)) return false; await run('audio', 'readwrite', (s) => s.put({ k, w, facts, n: sounds.length })); return true; }
  catch (e) { console.warn('[Estudio] lo ya hecho', e); full = true; run('audio', 'readwrite', (s) => s.delete(IDBKeyRange.bound(k, k + '.\uffff'))).catch(() => {}); return false; }
}
export async function kept(meta, name, w) {
  if (spare.has(meta.id)) return null; const k = place(meta, name); try { const r = await run('audio', 'readonly', (s) => s.get(k)); if (!r || r.w !== w) return null; const sounds = []; for (let i = 0; i < r.n; i++) { const p = await run('audio', 'readonly', (s) => s.get(k + '.' + i)); if (!p || p.w !== w) return null; sounds.push(unpack(p)); await breath(); } return { facts: r.facts, sounds }; } catch (_) { return null; }
}
const doneKeys = async () => (await run('audio', 'readonly', (s) => s.getAllKeys())).filter((k) => k.includes('|~')), wipe = (l) => run('audio', 'readwrite', (s) => { l.forEach((k) => s.delete(k)); });
async function clean() { try { await wipe(await doneKeys()); full = false; } catch (_) {} }
// Solo las últimas canciones trabajadas guardan lo ya hecho: así no llena el equipo.
export async function trim(ids) { try { const l = (await doneKeys()).filter((k) => !ids.includes(k.slice(0, k.indexOf('|')))); if (l.length) { await wipe(l); full = false; } } catch (_) {} }
// La marca de un canal: si su sonido y sus pedales son los mismos en la versión nueva, lo ya hecho se hereda.
function stamp(t) { let a = 5381; for (const s of t.sounds) for (const c of s.chans) { const v = new Int32Array(c.buffer, c.byteOffset, c.length); for (let i = 0; i < v.length; i++) a = (Math.imul(a, 33) + v[i]) | 0; a = (Math.imul(a, 33) + c.length) | 0; } return a.toString(36) + JSON.stringify(t.fx || 0); }
async function inherit(m, was, song) {
  const from = m.id + '|' + was + '|', { head } = await run('audio', 'readonly', (s) => s.get(from)) || {}; if (!head) return;
  // Una segunda voz se oye contra la principal, y una cinta puede traer tomas de otro canal: esas solo se heredan si los demás tampoco cambiaron.
  const same = (t) => !!t.h && head.tracks.find((x) => x.id === t.id)?.h === t.h, voice = (t) => t.sound === 'voz' || !!m.st?.voz?.[t.id], lanes = song.tracks.filter((t) => t.lane), all = lanes.length === head.tracks.filter((t) => t.lane).length && lanes.every(same), voices = all || (head.tracks.filter((t) => t.lane && voice(t)).length === lanes.filter(voice).length && lanes.filter(voice).every(same));
  for (const t of song.tracks) { const o = t.h && head.tracks.find((x) => x.id === t.id); if (!o || o.h !== t.h) continue; for (const x of ['b:', ...((m.st?.edit?.[t.id]?.clips ? all : !voice(t) || voices) ? ['f:', 'd:'] : [])]) { const k = '~' + x + t.id, l = [k, ...(await run('audio', 'readonly', (s) => s.getAllKeys(IDBKeyRange.bound(from + k + '.', from + k + '.\uffff')))).map((q) => q.slice(from.length))]; for (const q of l) { const r = await run('audio', 'readonly', (s) => s.get(from + q)); if (r) await run('audio', 'readwrite', (s) => s.put({ ...r, k: m.id + '|' + m.rev + '|' + q })); } } }
}
// Un músico invitado se suma, cambia lo que toca o se va: se vuelven a guardar los canales desde el suyo. Todo de una vez: si algo falla, queda la copia de antes.
export async function rewrite(meta, song, from) {
  const s = spare.get(meta.id); if (s) { s.song = song; return; } const key = meta.id + '|' + meta.rev + '|', l = [];
  for (let i = from; i < song.tracks.length; i++) for (let j = 0; j < song.tracks[i].sounds.length; j++) for (let c = 0; c < song.tracks[i].sounds[j].chans.length; c++) l.push({ k: key + [i, j, c].join('.'), ...await packSoft(song.tracks[i].sounds[j].chans[c]) });
  await run('audio', 'readwrite', (a) => { l.forEach((r) => a.put(r)); for (let c = 0; c < 2; c++) a.delete(key + [song.tracks.length, 0, c].join('.')); a.put({ k: key, head: sheet(song) }); });
}
// La receta: la canción como era al pasarla. Pesa poco, y con ella otro equipo vuelve a armar esta copia.
export async function recipe(m, p) { if (!p || spare.has(m.id)) return; try { await run('audio', 'readwrite', (s) => s.put({ k: m.id + '|' + m.rev + '|proyecto', text: JSON.stringify(p) })); const k = 's936_estudio_tomas', all = JSON.parse(localStorage.getItem(k) || '{}'), R = window.Studio936Respaldo; all[m.id] = R.takesIn(p).flatMap((t) => [t.id, ...(t.audio ? [t.audio] : [])]); localStorage.setItem(k, JSON.stringify(all)); R.soon(); } catch (e) { console.warn('[Estudio] receta', e); } }
export async function drop(id) { window.Studio936Respaldo?.gone('estudio', id); spare.delete(id); try { await run('canciones', 'readwrite', (s) => s.delete(id)); await run('audio', 'readwrite', (s) => s.delete(all(id))); } catch (e) { console.warn('[Estudio] quitar', e); } }

// En qué va cada canción y qué le falta, en palabras. rel: lo que dice la revisión, si ya se envió.
export const STAGES = ['Cabina', 'Máster', 'Entrega', 'Revisión'];
const many = (n) => (n === 1 ? '1 canal' : n + ' canales');
export function stateOf(m, rel) {
  if (rel && rel.state !== 'borrador') return { aprobada: { at: 4, need: 'Aprobada.', good: true }, recomendada: { at: 4, need: 'Aprobada, con recomendaciones.', good: true }, arreglar: { at: 0, need: 'La revisión pidió arreglos.', warn: true, go: 'Volver a la cabina' }, no: { at: 3, need: 'La revisión no la aprobó.', warn: true } }[rel.state] || { at: 3, need: 'En revisión.' };
  if (m.far) return { at: { masterizar: 1, entregar: 2 }[m.st?.step] || 0, need: 'La trabajaste en otro equipo. Falta traer su sonido.', warn: true, go: 'Traer a este equipo' };
  if (m.fresh && !m.st?.step) return { at: 0, need: many(m.n) + '. Todavía no la has abierto.', go: 'Entrar a la cabina' }; const step = m.st?.step;
  if (step === 'entregar') { const o = m.st.oks || {}, left = !o.entregar?.at; return { at: 2, need: left ? 'Falta el visto bueno de dirección.' : 'Lista para enviar a revisión.', warn: left, go: 'Seguir en Entrega' }; }
  if (step === 'masterizar') return { at: 1, need: 'Falta escoger el máster.', go: 'Seguir en Máster' };
  return { at: 0, need: m.todo?.length ? 'Por arreglar: ' + m.todo.join(', ') + '.' : 'Sigue la mezcla.', warn: !!m.todo?.length, go: 'Entrar a la cabina' };
}
