// El karaoke desde MP3: lo que pasa por detrás de la pantalla. Abre los canales, los reproduce juntos, saca la letra y guarda.
import * as L from './letra.mjs';
import { to16, curve } from './canales.mjs';
import { motor } from './motor.mjs';
import { ROLES, roleOf, infoOf, plan, unzip, isAudio, tags } from './archivos.mjs';
const HOP = .05, RATE = 44100, host = window.parent !== window ? window.parent : window, IA = () => host.Studio936IA, wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Lo que mira la pantalla ──
let m = { split: null, view: 'inicio', count: 0, song: null, stems: [], wave: [], dur: 0, busy: null, on: false, says: '', bad: false, undo: [], tap: null, loop: -1, solo: false, hears: null };
const subs = new Set(); export const read = () => m, store = (f) => { subs.add(f); return () => subs.delete(f); }, put = (x) => { m = { ...m, ...x }; subs.forEach((f) => f()); };
let quiet = 0; const tell = (says, bad = false) => { put({ says, bad }); clearTimeout(quiet); if (says) quiet = setTimeout(() => put({ says: '' }), bad ? 9000 : 5000); };

// ── Lo guardado: en este equipo ──
const db = new Promise((ok, no) => { const r = indexedDB.open('s936_karaoke', 1); r.onupgradeneeded = () => { r.result.createObjectStore('songs', { keyPath: 'id' }); r.result.createObjectStore('audio'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); db.catch(() => {});
const run = async (stores, mode, f) => { const t = (await db).transaction(stores, mode); const q = f(t); return new Promise((ok, no) => { t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); };
// Un canal de un karaoke: el de este equipo o, si solo está en la nube, se trae.
const NOT = 'El audio de esta canción no está en este equipo. Si lo tienes en tu nube, entra con tu cuenta y revisa el internet.', stem = async (id, i) => await run(['audio'], 'readonly', (t) => t.objectStore('audio').get(id + '/' + i)) || (host.Studio936Respaldo?.isFar('karaoke', id) ? host.Studio936Respaldo.file('karaoke', id, String(i)) : null);
const songs = () => run(['songs'], 'readonly', (t) => t.objectStore('songs').getAll());
window.karaokeId = () => m.song?.id || null; // cuál está abierto: js/respaldo.js no lo cambia mientras tanto
let saving = 0; const saveNow = () => { clearTimeout(saving); saving = 0; const s = m.song; return s && s.id ? run(['songs'], 'readwrite', (t) => { t.objectStore('songs').put(s); }).catch(() => tell('No pude guardar. Puede que este equipo no tenga espacio.', true)) : null; };
const save = () => { clearTimeout(saving); saving = setTimeout(saveNow, 500); }, edit = (x) => { put({ song: { ...m.song, ...x } }); save(); };
addEventListener('pagehide', () => saving && saveNow());
async function refresh() { host.Studio936Library?.karaokesChanged?.(); try { put({ count: (await songs()).length }); } catch (_) { put({ count: 0 }); tell('Este navegador no me deja guardar los karaokes. Puede ser una ventana privada.', true); } }

// ── El sonido ──
// El reproductor es uno solo para todo el estudio (motor.mjs): si la Librería ya tenía abierta esta canción, no se vuelve a leer.
const S = motor(host); let turn = 0, voice = null;
const hearing = (d) => { if (d.on !== m.on && (d.end || !d.on === m.on)) put({ on: d.on }); if (m.tap && d.end) act.tapEnd(); };
const speed = () => m.song?.speed || 1;
export const position = () => S.at(m.dur, speed());
const gainOf = (i) => { const v = m.song.vols[i]; return v && v.off ? 0 : v ? v.v : 1; };
function sound() { if (!S.node || !m.song) return; S.node.port.postMessage({ gains: m.stems.map((_, i) => gainOf(i)), speed: speed(), tone: 2 ** ((m.song.tone || 0) / 12) }); }
const seek = (t) => S.seek(Math.max(0, Math.min(m.dur, t)));
async function play(on, again) {
  if (!S.node || S.hear !== hearing) return; const at = position(); put({ on });
  try { await S.play(on); } catch (e) { put({ on: false }); if (again || !m.song?.id) return tell(e.says, true); if (saving) await saveNow(); await act.open(m.song.id); seek(at); return play(true, true); }
  if (on) navigator.wakeLock?.request('screen').then((l) => { lock?.release(); lock = l; }).catch(() => {}); else { lock?.release(); lock = null; } }
let lock = null, stop = null;

const away = () => !!window.frameElement && !window.frameElement.offsetParent && window.frameElement.parentElement?.style.display === 'none';
// files: [{ role, blob }]. Deja los canales listos para sonar. id: el karaoke ya guardado, si lo hay.
async function load(files, mine, id) {
  if (mine !== turn || away()) throw { gone: true }; // si ya se cerró esta pantalla, no le quita el sonido a la Librería
  S.take(hearing); put({ on: false, loop: -1 }); voice = null;
  try { await S.load(id, files, (role, done, total) => mine === turn && put({ busy: id ? { what: 'Abriendo tu karaoke guardado', done: done / total * 100, total: 100, soft: true } : { what: 'Abriendo ' + (ROLES[role] || ROLES.mezcla)[0].toLowerCase(), done, total } })); } catch (e) { if (mine !== turn) throw { gone: true }; throw e.file ? { says: 'No pude abrir «' + (e.file.name || ROLES[e.file.role][0]) + '». Prueba con MP3, WAV o M4A.' } : e; }
  if (mine !== turn) throw { gone: true }; if (S.out) S.out.gain.value = 1;
  const seen = {}, out = S.stems.map((s) => { const n = seen[s.role] = (seen[s.role] || 0) + 1; return { role: s.role, label: ROLES[s.role][0] + (n > 1 ? ' ' + n : ''), art: ROLES[s.role][1] }; }); put({ stems: out, dur: S.dur, wave: S.sung });
}
// La voz, chica y en un solo canal, para sacar la letra. Solo se prepara cuando se va a oír.
async function prepare() {
  if (voice) return; const src = S.voice; let sum = null; for (const blob of src.blobs) { const b = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer()), o = sum && sum.length >= b.length ? sum : new Float32Array(b.length); if (sum && o !== sum) o.set(sum); for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < x.length; i++) o[i] += x[i] / b.numberOfChannels; } sum = o; }
  const pcm = to16(sum); voice = { pcm, alone: src.alone, energy: curve([pcm], 16000, HOP) };
}

// ── La letra ──
function wav(from, to) { const a = voice.pcm.subarray(Math.max(0, Math.floor(from * 16000)), Math.ceil(to * 16000)), h = new DataView(new ArrayBuffer(44)), T = (i, s) => [...s].forEach((c, k) => h.setUint8(i + k, c.charCodeAt(0))); T(0, 'RIFF'); h.setUint32(4, 36 + a.length * 2, true); T(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, 16000, true); h.setUint32(28, 32000, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); T(36, 'data'); h.setUint32(40, a.length * 2, true); return new Blob([h, a], { type: 'audio/wav' }); }
async function hear(lang, mine) {
  put({ busy: { what: 'Oyendo la voz', done: 0, total: 1 } }); await prepare(); if (mine !== turn) throw { gone: true }; const todo = L.pieces(voice.energy, HOP, voice.alone), parts = []; if (!todo.length) throw { says: 'No oigo a nadie cantando en esta canción.' }; let done = 0, tongue = lang; put({ busy: { what: 'Oyendo la voz', done, total: todo.length } });
  const one = async (p) => { for (let k = 0; ; k++) { try { const r = await IA().lyrics(wav(p.from, p.to), tongue); parts.push({ from: p.from, words: r.words }); if (!tongue && r.words.length > 2 && /^(es|en|pt|fr|it|de)$/.test(r.lang)) tongue = r.lang; break; } catch (e) { if (mine !== turn) throw { gone: true }; if (k > 1 || !['no_respondio', 'red', 'despacio'].includes(e.code)) throw e; await wait(e.code === 'despacio' ? 20000 : 1500 * (k + 1)); } } if (mine !== turn) throw { gone: true }; put({ busy: { what: 'Oyendo la voz', done: ++done, total: todo.length } }); };
  while (todo.length && !tongue) await one(todo.shift()); await Promise.all([0, 1, 2].map(async () => { while (todo.length) await one(todo.shift()); }));
  return { heard: L.gather(parts, voice.energy, HOP, voice.alone), lang: tongue };
}
async function lyrics(lang) {
  const mine = turn; if (!IA()?.lyrics) throw { says: 'La letra automática funciona dentro del estudio.' };
  const { heard, lang: found } = await hear(lang ?? m.song.lang, mine); if (!heard.length) throw { says: 'No alcancé a entender la letra. Pégala y yo la acomodo.' };
  keep(); edit({ heard, lang: found, lines: m.song.sheet ? L.align(m.song.sheet, heard).lines : L.phrases(heard) });
}
// La portada que trae el MP3, chica.
async function thumb(blob) { try { const b = await createImageBitmap(blob), k = Math.min(1, 480 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82); } catch (_) { return ''; } }
const keep = () => put({ undo: [...m.undo.slice(-30), m.song.lines] }), lines = (l) => { keep(); edit({ lines: L.order(l) }); }, failed = (e) => { if (!e?.gone) { put({ busy: null }); tell(e?.says || 'Algo salió mal. Prueba otra vez.', true); if (!e?.says) console.error(e); } };
const lineNow = () => { const t = position() + .12; let n = -1; m.song.lines.forEach((l, i) => { if (l.words[0].a <= t) n = i; }); return n; };

export const act = {
  async start() { if (!away()) host.Studio936KaraokeMp3?.hush?.(); act.arrive(); await refresh(); act.check(); },
  // Lo que se pidió desde la Librería: cantar uno, corregir su letra o traer otro.
  async arrive() { const a = host.Studio936KaraokeMp3?.take?.(); if (!a) return; if (a.files) { await act.home(); await act.bring(a.files, null, a.split, a.from); return a.split && act.split(); } if (a.bring) return act.home(); if (m.song?.id !== a.id || m.busy) { put({ view: 'abre' }); await act.open(a.id); if (m.song?.id !== a.id && m.view === 'abre') put({ view: 'inicio' }); } else { const s = await run(['songs'], 'readonly', (t) => t.objectStore('songs').get(a.id)); if (s) put({ song: { ...m.song, ...s } }); } if (m.song?.id === a.id) { put({ view: a.view || 'cantar' }); if (a.split) await act.split(); } },
  async library() { if (!host.Studio936Library) return act.home(); await act.home(true); host.Studio936KaraokeMp3.library(); },
  async daw() { const D = host.Studio936KaraokeDaw, id = m.song.id; if (!id) return tell('Esta canción no se pudo guardar en el equipo, así que no la puedo llevar al DAW.', true); play(false); if (saving) await saveNow(); try { const r = await D.open(id, (what, p) => put({ busy: { what, done: p * 100, total: 100, quiet: true } })); put({ busy: null }); if (r) act.home(); } catch (e) { failed(e); } },
  async check() { host.Studio936Separar?.state().then((split) => put({ split }));const s = await IA()?.state?.(true).catch(() => null); put({ hears: !s ? 'fuera' : s.tasks?.includes('letra') ? 'si' : s.off?.includes('letra') ? 'apagada' : s.reason || 'sin_plan' }); },
  // base: la canción que ya está abierta, cuando se le traen sus canales. Conserva su letra.
  // later: la letra se saca después, de la voz ya separada.
  async bring(input, base, later, from) {
    const mine = ++turn; try {
      tell(''); put({ busy: { what: 'Mirando los archivos', done: 0, total: 1 } }); let files = []; for (const f of input) { if (/\.zip$/i.test(f.name)) { try { files.push(...await unzip(f)); } catch (_) { throw { says: 'No pude abrir ese .zip. Descomprímelo y trae los archivos.' }; } } else if (isAudio(f.name) || /^(audio|video)\//.test(f.type)) files.push(f); }
      if (!files.length) throw { says: 'Ahí no hay audio. Trae un MP3, WAV, M4A o MP4, o el .zip con los canales.' }; if (files.length > 16) throw { says: 'Son demasiados archivos. Trae los canales de una sola canción.' };
      const list = files.map((f) => ({ name: f.name, role: files.length > 1 ? roleOf(f.name) : 'mezcla', blob: f })), info = files.map((f) => infoOf(f.name));
      if (base) { if (list.length < 2 && list[0].role === 'mezcla') list[0].role = roleOf(list[0].name); if (list.every((f) => f.role === 'mezcla')) throw { says: 'Ese archivo no parece un canal. Trae los de Moises: la voz, la guitarra, la batería…' }; if (!list.some((f) => f.role === 'mezcla')) { const old = base.stems.findIndex((s) => s.role === 'mezcla'), blob = old < 0 || !base.id ? null : await stem(base.id, old); if (blob) list.push({ name: 'La canción', role: 'mezcla', blob }); } }
      const id = crypto.randomUUID(), pick = (k) => info.map((x) => x[k]).find(Boolean) || null;
      if (list.filter((f) => f.role === 'mezcla').length > 1) throw { says: 'Hay varios archivos que no reconozco. Ponles el nombre de su instrumento, por ejemplo «Voz» o «Bajo».' };
      await load(list, mine); const same = base && Math.abs(base.dur - m.dur) < 2; navigator.storage?.persist?.().catch(() => {}); const used = list.filter((f, i) => { const p = plan(list.map((x) => x.role)); return p.use.includes(i) || p.rest === i; });
      const own = await Promise.all(used.map((f) => tags(f.blob))), whole = own[used.findIndex((f) => f.role === 'mezcla')] || {}, face = own.find((x) => x.cover);
      const song = { id, from: from || base?.from || '', title: whole.title || pick('title') || 'Mi canción', artist: whole.artist || own.find((x) => x.artist)?.artist || '', cover: face ? await thumb(face.cover) : '', dur: m.dur, bpm: pick('bpm') || (same && base.bpm) || null, key: pick('key') || (same && base.key) || null, used: Date.now(), stems: used.map((f) => ({ role: f.role })), vols: {}, tone: 0, speed: 1, lang: '', sheet: '', heard: [], lines: [], ...(same ? { title: base.title, artist: base.artist || '', cover: base.cover || '', lang: base.lang, sheet: base.sheet, heard: base.heard, lines: base.lines } : {}) };
      put({ busy: { what: 'Guardando', done: 1, total: 1 } }); let kept = true; try { await run(['songs', 'audio'], 'readwrite', (t) => { t.objectStore('songs').put(song); used.forEach((f, i) => t.objectStore('audio').put(f.blob, id + '/' + i)); }); } catch (_) { kept = false; }
      if (kept) S.id = id; if (kept && same && base.id) await act.drop(base.id); if (mine !== turn) return; put({ song: kept ? song : { ...song, id: '' }, undo: [], view: 'cantar' }); sound(); refresh(); if (!kept) tell('No hay espacio para guardarla en este equipo. Puedes cantarla, pero al cerrar se pierde.', true);
      if (m.hears === null) await act.check(); if (!later && m.hears === 'si' && !m.song.lines.length) await lyrics(''); put({ busy: null }); if (m.song.lines.length) tell('Lista. Si oyes una palabra mal, entra a «Corregir la letra».');
    } catch (e) { if (mine === turn) failed(e); }
  },
  async open(id) {
    const mine = ++turn; try { tell(''); put({ busy: { what: 'Abriendo tu karaoke guardado', done: 0, total: 100, soft: true } }); const song = await run(['songs'], 'readonly', (t) => t.objectStore('songs').get(id)), blobs = await Promise.all(song.stems.map((_, i) => stem(id, i))); if (blobs.some((b) => !b)) throw { says: NOT };
      await load(song.stems.map((s, i) => ({ role: s.role, blob: blobs[i] })), mine, song.id); if (mine !== turn) return; put({ song: { ...song, used: Date.now() }, undo: [], view: 'cantar', busy: null }); save(); sound(); } catch (e) { if (mine === turn) failed(e); }
  },
  // De la canción completa a sus canales, aquí mismo. Entran igual que si se hubieran traído de afuera, y la canción original se conserva.
  // En internet se pide permiso antes, cada vez: la canción sale del equipo y gasta una de su plan. sure: ya dijo que sí.
  async split(sure) {
    const S = host.Studio936Separar, song = m.song, at = song?.stems.findIndex((s) => s.role === 'mezcla'); if (!S || !song?.id || at < 0 || m.stems.length > 1 || m.busy) return;
    const mine = turn, st = await S.state(true); put({ split: st }); if (!st.allowed) return tell(S.says(st.why), true); if (!st.ready || (st.cloud && sure !== true)) return put({ split: { ...st, ask: true } });
    play(false); const c = new AbortController(); stop = c; let screen = null; try { put({ busy: { what: st.cloud ? 'Enviando la canción' : 'Preparando el motor', done: 0, total: 100, soft: true } }); screen = await navigator.wakeLock?.request('screen').catch(() => null);
      const blob = await stem(song.id, at); if (!blob) throw { says: NOT };
      const out = await S.run(blob, (part, left) => mine === turn && put({ busy: { what: 'Separando los canales', done: part * 100, total: 100, soft: true, note: st.cloud ? 'puede tardar unos minutos' : left == null ? 'calculando cuánto falta' : left < 1 ? 'falta menos de un minuto' : 'faltan unos ' + Math.ceil(left) + ' minutos' } }), c.signal);
      if (mine !== turn) return; if (!out.length) throw { says: 'No encontré instrumentos para separar en esta canción.' }; if (saving) await saveNow();
      await act.bring(out.map((s) => new File([s.blob], ({ otros: 'otros', musica: 'instrumental' }[s.role] || ROLES[s.role][0]) + '.flac', { type: 'audio/flac' })), m.song);
    } catch (e) { if (mine === turn) failed(e); } finally { screen?.release(); if (stop === c) stop = null; }
  },
  async engine(file) { try { tell(''); put({ busy: { what: 'Guardando el motor', done: 50, total: 100, quiet: true } }); await host.Studio936Separar.install(file); put({ busy: null }); await act.split(); } catch (e) { failed(e); } },
  noEngine: () => put({ split: { ...m.split, ask: false } }),
  async drop(id) { await run(['songs', 'audio'], 'readwrite', (t) => { t.objectStore('songs').delete(id); t.objectStore('audio').delete(IDBKeyRange.bound(id + '/', id + '/\uffff')); }).then(() => host.Studio936Respaldo?.gone('karaoke', id), () => tell('No la pude borrar.', true)); refresh(); },
  async home(keep) { turn++; stop?.abort(); play(false); if (saving) await saveNow(); put({ view: 'inicio', busy: null, song: null, tap: null, solo: false }); if (!keep && S.hear === hearing) S.drop(); voice = null; if (document.fullscreenElement) document.exitFullscreen(); refresh(); },
  leave() { play(false); if (stop) act.cancel(); if (saving) saveNow(); host.Studio936KaraokeMp3?.close?.(); },
  view: (view) => put({ view }), title: (title) => edit({ title: title.trim() || m.song.title }),
  toggle: () => { host.Studio936KaraokeMp3?.hush?.(); play(!m.on); }, seek,
  step(d) { const n = lineNow(), l = m.song.lines; if (!l.length) return seek(position() + d * 10); const k = d < 0 && n >= 0 && position() - l[n].words[0].a > 1.5 ? n : n + d; if (m.loop >= 0) act.loop(Math.max(0, Math.min(l.length - 1, k))); else seek(k < 0 ? 0 : k >= l.length ? m.dur : l[k].words[0].a - .4); },
  // Repetir una frase: con un respiro antes, y hasta que se termina de cantar.
  loop(k) { const l = m.song.lines, n = k ?? (m.loop >= 0 ? -1 : Math.max(0, lineNow())); put({ loop: n }); if (n < 0) { S.node.port.postMessage({ loop: null }); return; } const w = l[n].words, a = Math.max(0, w[0].a - .8), b = Math.max(a + 1, Math.min(m.dur, w[w.length - 1].b + .5)); S.node.port.postMessage({ loop: [a * RATE, b * RATE] }); seek(a); },
  vol(i, v) { edit({ vols: { ...m.song.vols, [i]: { v, off: false } } }); sound(); }, mute(i) { const o = m.song.vols[i] || { v: 1, off: false }; edit({ vols: { ...m.song.vols, [i]: { v: o.v || 1, off: !o.off && o.v > 0 } } }); sound(); },
  only(i) { const alone = m.stems.every((_, k) => (gainOf(k) > 0) === (k === i)); edit({ vols: Object.fromEntries(m.stems.map((_, k) => [k, { v: m.song.vols[k]?.v || 1, off: alone ? false : k !== i }])) }); sound(); },
  voice(v) { const vols = { ...m.song.vols }; m.stems.forEach((s, i) => { if (s.role === 'voz') vols[i] = { v: v || 1, off: !v }; }); edit({ vols }); sound(); },
  tone(d) { const t = d === 0 ? 0 : Math.max(-6, Math.min(6, (m.song.tone || 0) + d)); edit({ tone: t }); sound(); }, speed(speed) { edit({ speed }); sound(); },
  async solo() { const on = !m.solo; put({ solo: on }); try { if (on) await document.documentElement.requestFullscreen?.(); else if (document.fullscreenElement) await document.exitFullscreen(); } catch (_) {} },
  async listen(lang) { try { play(false); await act.check(); if (m.hears !== 'si') throw { says: WHY[m.hears] || WHY.sin_plan }; await lyrics(lang); put({ busy: null }); tell('Oí ' + m.song.heard.length + ' palabras. Revísalas mientras suena.'); } catch (e) { failed(e); } },
  cancel() { turn++; stop?.abort(); put({ busy: null }); if (!m.song) act.home(); },
  // La letra buena: se le ponen los tiempos de lo que se oyó. Si no se ha oído nada, se marca a toque.
  paste(text) { const rows = L.sheet(text); if (!rows.length) return tell('Pega la letra de la canción, una frase por renglón.', true); if (!m.song.heard.length) { edit({ sheet: text }); return act.tapStart(rows); } const r = L.align(rows, m.song.heard); if (r.sure < .3) return tell('Esa letra se parece muy poco a lo que se canta. Revisa que sea de esta canción.', true); keep(); edit({ sheet: text, lines: r.lines }); tell('Tu letra quedó con los tiempos de la voz. Coincidió el ' + Math.round(r.sure * 100) + ' %.'); return true; },
  tapStart(rows) { const r = rows || m.song.lines.map((l) => l.words.map((w) => w.t)); if (!r.length) return tell('Primero pega la letra.', true); act.loop(-1); put({ tap: { rows: r, marks: [] } }); seek(0); play(true); return true; },
  // Adelantar o devolver la canción mientras se marca: lo marcado de ahí en adelante se vuelve a marcar.
  tapSeek(s) { put({ tap: { ...m.tap, marks: m.tap.marks.filter((x) => x < s) } }); seek(s); },
  tap() { const t = m.tap; if (!t) return; if (!m.on) return play(true); if ( t.marks.length >= t.rows.length) return; put({ tap: { ...t, marks: [...t.marks, Math.max(0, position() - .08)] } }); if (m.tap.marks.length === t.rows.length) setTimeout(act.tapEnd, 900); },
  tapBack() { const t = m.tap; if (!t.marks.length) return; const at = t.marks[t.marks.length - 1]; put({ tap: { ...t, marks: t.marks.slice(0, -1) } }); seek(Math.max(0, at - 3)); },
  tapEnd() { const t = m.tap; if (!t) return; put({ tap: null }); play(false); if (!t.marks.length) return; const old = m.song.lines.slice(t.marks.length); keep(); edit({ lines: L.order([...t.marks.map((a, i) => L.tapped(t.rows[i], a, t.marks[i + 1] ?? m.dur)), ...old.filter((l) => l.words[0].a > t.marks[t.marks.length - 1])]) }); seek(Math.max(0, t.marks[0] - 1)); tell(t.marks.length < t.rows.length ? 'Marcaste ' + t.marks.length + ' de ' + t.rows.length + ' frases.' : 'Listas las ' + t.rows.length + ' frases.'); },
  undo() { const l = m.undo[m.undo.length - 1]; if (!l) return; put({ undo: m.undo.slice(0, -1) }); edit({ lines: l }); },
  hearLine(i) { act.loop(-1); seek(m.song.lines[i].words[0].a - .3); play(true); },
  text(i, t) { if (t.trim() === L.textOf(m.song.lines[i])) return; const n = L.retext(m.song.lines[i], t), all = m.song.lines.slice(); if (n) all[i] = n; else all.splice(i, 1); lines(all); },
  move(i, d) { const all = m.song.lines.slice(); all[i] = L.move(all[i], d); lines(all); }, here(i) { act.move(i, position() - .08 - m.song.lines[i].words[0].a); },
  cut(i, k) { const all = m.song.lines.slice(); all.splice(i, 1, ...L.breakAt(all[i], k)); lines(all); }, join(i) { if (!i) return; const all = m.song.lines.slice(); all.splice(i - 1, 2, { words: [...all[i - 1].words, ...all[i].words] }); lines(all); },
  lose(i) { lines(m.song.lines.filter((_, k) => k !== i)); },
  add() { const t = position(); lines([...m.song.lines, { words: [{ t: 'Frase', a: t, b: t + .5 }, { t: 'nueva', a: t + .5, b: t + 1.2 }] }]); },
  export() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([L.lrc(m.song.lines, m.song.title)], { type: 'text/plain' })); a.download = m.song.title.replace(/[\\/:*?"<>|]/g, '') + '.lrc'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
};
export const WHY = { fuera: 'La letra automática funciona dentro del estudio, con tu sesión abierta.', sin_sesion: 'Para sacar la letra sola, entra a tu cuenta desde la Librería. También la puedes pegar y marcarla a toque.', sin_plan: 'Tu cuenta todavía no tiene la letra automática. Puedes pegarla y marcarla a toque.', apagada: 'La letra automática está apagada por ahora. Puedes pegarla y marcarla a toque.', sin_clave: 'Falta encender la letra automática en el servidor. Puedes pegarla y marcarla a toque.', red: 'No hay conexión para sacar la letra sola. Puedes pegarla y marcarla a toque.' };
addEventListener('message', (e) => { if (e.origin !== location.origin || !e.data?.karaoke) return; if (e.data.karaoke === 'cerrar') { play(false); if (m.view === 'abre') { turn++; put({ view: 'inicio', busy: null, song: null }); } if (saving) saveNow(); } if (e.data.karaoke === 'abrir') { act.arrive(); act.check(); refresh(); } });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && m.solo) put({ solo: false }); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && m.on) navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {}); });
