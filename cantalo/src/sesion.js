// Cántalo — la sesión: canales, grabación, arreglo e ideas. No toca la pantalla: guarda el estado y avisa con emit().
import { bare, dress, lay, text, aims } from './letra-notas.mjs';
import { shape, words } from './voz.js';
import { retext } from '../../karaoke/src/letra.mjs';
const D = window.CantaloDetector, M = window.CantaloMotor, V = window.CantaloVisual, I = M.INST,
  // Dentro del estudio: la canción actual, prestada por js/suite-pro-cantalo.js. Cada canción guarda sus canales.
  HOME = (() => { try { return /[?&]estudio=1/.test(location.search) && parent !== window ? parent.Studio936Cantalo || null : null; } catch (_) { return null; } })(), REC_MAX = 60, PRE = 0.15;
let song = HOME ? HOME.song() : null, STORE = 'studio936.cantalo.v1' + (song ? ':' + song.title : '');
const ICON = {
  saxo: 'M8 8c1-3 5-4 8-2 2 1 2 3 2 5l-1 14c0 6 3 10 8 10s8-4 8-9v-6 M29 20c1-2 2-3 2-5h6c0 2-1 4-4 5zM17.500 14h4M17.200 19h4M17 24h4M24 29l3 3',
  violin: 'M20 3v13M17 4h6M20 16c-5 0-6 3-5 6 0 2-3 3-3 7 0 5 4 7 8 7s8-2 8-7c0-4-3-5-3-7 1-3 0-6-5-6zM16 26v4M24 26v4M20 22v9',
  electrica: 'M33 4 22 16M30 3l6 5M22 16c-3-4-8-3-7 1 0 3-8 2-10 8-1 6 4 11 10 10 6-2 5-9 8-10 4 1 6-4 2-7zM13 24l5 5',
  acustica: 'M34 3 23 15M31 3l5 4M25 14c-4-3-9-1-9 2 0 3-9 2-11 8-1 7 4 12 11 11 6-2 5-10 8-11 4 0 5-6 1-10zM15 23a3 3 0 1 0 1 5M9 27l4 4',  espanola: 'M34 3 23 15M31 3l5 4M25 14c-4-3-9-1-9 2 0 3-9 2-11 8-1 7 4 12 11 11 6-2 5-10 8-11 4 0 5-6 1-10zM15 23a3 3 0 1 0 1 5M9 27l4 4',
  bajo: 'M35 3 20 18M31 2l6 5M29 7h4M20 18c-3-5-9-4-7 1 0 3-7 2-8 8-1 5 4 9 9 8 5-1 5-6 8-8 4 1 6-4 3-7M12 23l6 6',
  rhodes: 'M4 12h32v16H4zM12 12v16M20 12v16M28 12v16M9 12v8M15 12v8M25 12v8M31 12v8',
  bateria: 'M6 17c0-3 6-5 14-5s14 2 14 5-6 5-14 5-14-2-14-5zM6 17v11c0 3 6 5 14 5s14-2 14-5V17M4 5l12 9M36 5 24 14',
  bateriaRock: 'M6 17c0-3 6-5 14-5s14 2 14 5-6 5-14 5-14-2-14-5zM6 17v11c0 3 6 5 14 5s14-2 14-5V17M4 5l12 9M36 5 24 14',
  sinte: 'M3 20h4l4-10 6 20 6-20 6 20 4-10h4',
  piano: 'M4 8h32v24H4zM12 20v12M20 20v12M28 20v12M10 8v12h4V8M18 8v12h4V8M26 8v12h4V8',
  colchon: 'M4 15c5-7 11-7 16 0s11 7 16 0M4 22c5-7 11-7 16 0s11 7 16 0M4 29c5-7 11-7 16 0s11 7 16 0'
};
const IDEAS = { normal: 'Tal cual', suave: 'Suave y ligado', cortado: 'Cortado', segunda: 'Con segunda voz', octava: 'Con octava', eco: 'Con eco' };
// Frase de ejemplo original, para oír y ver algo desde el primer momento.
const SAMPLE = [[0, .5, 62], [.5, .5, 65], [1, .5, 67], [1.5, 1, 69], [2.75, .25, 67], [3, .75, 65], [4, .5, 67], [4.5, .5, 65], [5, .5, 62], [5.5, 1.5, 60], [7.5, .5, 60], [8, .5, 62], [8.5, .5, 65], [9, .5, 67], [9.5, .75, 72], [10.25, .75, 69], [11, .5, 67], [11.5, .5, 65], [12, 3, 62]];
const clone = (x) => JSON.parse(JSON.stringify(x)), round = (v) => Math.round(v * 1000) / 1000;
let uid = 1, S = null, view = 'staff', src = 'boca', sel = -1, undo = [], takes = new Map(), playing = null, rec = null, live = null, dev = '', from = 0, sampleFn = null, midi = null, held = new Map(), pedal = false, ringing = [], busy = false;

// Lo que la pantalla necesita saber además de la canción. Cada cambio avisa a React con emit().
const ui = { step: 'canta', open: '', put: { inst: true, voz: true, letra: true }, words: true, lyric: '', tuning: false, abajo: false, at: 0, say: '', phones: false, loop: false, loading: false, thinking: false, delivering: false, sure: false, helper: false, devices: [], sec: '', lane: '', note: '', name: 'Listo', sub: '', tune: null, count: null };
let version = 0, canvas = null; const subs = new Set();
const emit = () => { version++; subs.forEach((f) => f()); };

const blank = (inst) => ({ id: 't' + uid++, inst, vol: 85, mute: false, solo: false, raw: null, amount: 70, split: 50, oct: 0, idea: 'normal', tone: { brillo: 50, ataque: 20, mueve: 35 }, sound: 'inst', take: null, notes: [], fix: '', voz: { tuned: true, robot: .3, clean: false }, lyr: null });
function demo() {
  const t = blank('saxo'); t.demo = true;
  t.raw = { bpm: 96, poly: false, frameTime: .01, trace: [], src: 'boca', notes: SAMPLE.map(([b, d, m], i) => ({ start: b * .625 + Math.sin(i * 2.3) * .018, dur: d * .625 * .93, pitch: m + Math.sin(i * 1.7) * .22, vel: .62 + .3 * Math.abs(Math.sin(i * .9)), bend: Array.from({ length: 20 }, (_, k) => k < 4 ? -.5 + k * .125 : d > .9 ? .22 * Math.sin(k * 1.9) * k / 20 : 0), force: Array.from({ length: 20 }, (_, k) => 1 - .3 * k / 20) })) };
  t.raw.notes.forEach((q) => { const n = Math.round(q.dur / .01), a = Math.round(q.start / .01); for (let k = 0; k < n; k++) t.raw.trace[a + k] = round(q.pitch + q.bend[Math.floor(k / n * 20)]); });
  t.raw.trace = Array.from(t.raw.trace, (v) => v || 0); return t;
}
// En cuánto cuenta la canción (js/compas.js): cuatro negras por compás, o tres en el bambuco y el pasillo. En 6/8 el tempo se muestra en negras con puntillo.
const K = () => song?.compas || { id: '4/4', n: 4, pulso: 4, pasos: 16 }, hoja = () => 8 * K().n;
export const seVe = (bpm) => Math.round(bpm * 4 / K().pulso * 10) / 10;
// Un tarareo que había quedado en otro alfabeto pasa a nuestras letras, sin mover sus notas (js/letra.js).
function ours(t) {
  const L = window.Studio936Letra, r = L?.repair?.((t.notes || []).map((q, i) => ({ bar: 0, beat: q.beat, syllable: q.syl || '', i }))); if (!r) return;
  r.forEach((n) => { const q = t.notes[n.i]; q.syl = n.syllable; if (q.w != null && t.raw?.notes[q.w]) t.raw.notes[q.w].syllable = q.syl; }); if (t.lyr?.words) t.lyr.words.forEach((w) => { w.t = L.latin(w.t); });
}
function restore() {
try { const o = JSON.parse(localStorage.getItem(STORE)); if (o && o.tracks && o.tracks.every((t) => I[t.inst])) { S = o; uid = 1 + Math.max(...o.tracks.map((t) => +t.id.slice(1))); view = o.view || view; src = o.src || src; S.tracks.forEach((t) => { t.sound = 'inst'; t.take = null; t.tone = t.tone || { brillo: 50, ataque: 20, mueve: 35 }; t.voz = t.voz || { tuned: true, robot: .3, clean: false }; ours(t); }); } } catch (_) {}
}
restore(); const fresh = !S; if (!S) S = { bpm: 96, key: 'auto', found: null, cur: 0, tracks: [demo()] };
const T = () => S.tracks[S.cur], C = () => I[T().inst];
const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ ...S, view, src })); } catch (_) {} };
const say = (t) => { ui.say = t; emit(); };
const key = () => S.key === 'auto' ? S.found : S.key === 'libre' ? null : { root: +S.key.split('.')[0], minor: S.key.endsWith('m') };
const len = () => Math.max(K().n, ...S.tracks.map((t) => Math.ceil(Math.max(0, ...t.notes.map((q) => q.beat + q.dur)) / K().n - .02) * K().n));
const mark = () => { undo.push(clone({ S, sel })); if (undo.length > 40) undo.shift(); };

function findKey() { const all = S.tracks.flatMap((t) => t.raw && !t.raw.drums ? t.raw.notes : []); S.found = all.length >= 4 ? D.detectKey(all) : null; if (S.found) S.found = { root: S.found.root, minor: S.found.minor }; }
// Rehace las notas del canal desde lo que se cantó: ajuste, octava e idea.
function build(t) {
  if (!t.raw) { t.notes = []; t.fix = ''; return; }
  const k = I[t.inst].golpes ? null : key(), r = t.raw, a = t.amount / 100;
  const out = D.arrange(r.notes, { bpm: r.bpm, grid: .25, amount: a, key: k, poly: r.poly || !!r.drums });
  let tone = 0, time = 0;
  out.forEach((q, i) => { const o = r.notes[i]; if (Math.abs(o.pitch - q.midi) * a > .12) tone++; if (Math.abs(q.beat - o.start * r.bpm / 60) * 60 / r.bpm > .025) time++; });
  t.fix = !out.length ? '' : r.drums ? 'Oí ' + out.length + ' golpes. Si uno no es, arrástralo arriba o abajo hasta su pieza.' : tone + time === 0 ? 'No tuve que corregir nada: quedó como lo hiciste.' : 'Te corregí la afinación en ' + tone + ' y el tiempo en ' + time + ' de ' + out.length + ' notas. La línea blanca es lo que cantaste.';
  // w: de qué pedazo de la grabación salió; syl: su sílaba. Las notas que agrega un estilo no llevan ninguna de las dos.
  out.forEach((q, i) => { q.midi += t.oct; q.w = i; if (r.notes[i].syllable) q.syl = r.notes[i].syllable; });
  t.notes = idea(out, t.idea, k).map((q) => ({ ...q, beat: round(q.beat), dur: round(q.dur), cents: Math.round(q.cents || 0) }));
}
function idea(n, id, k) {
  const cp = (q, o) => ({ ...q, ...o }), more = ({ w, syl, ...q }, o) => ({ ...q, ...o });
  if (id === 'suave') return n.map((q, i) => cp(q, { vel: q.vel * .66, dur: n[i + 1] && n[i + 1].beat - q.beat - q.dur < 1 ? Math.max(q.dur, n[i + 1].beat - q.beat) : q.dur + .25 }));
  if (id === 'cortado') return n.map((q) => cp(q, { dur: Math.max(.12, Math.min(.3, q.dur * .5)), vel: Math.min(1, q.vel * 1.15) }));
  if (id === 'octava') return n.flatMap((q) => [q, more(q, { midi: q.midi + 12, vel: q.vel * .6 })]);
  if (id === 'eco') return n.concat(n.map((q) => more(q, { beat: q.beat + .75, vel: q.vel * .42 })), n.map((q) => more(q, { beat: q.beat + 1.5, vel: q.vel * .2 }))).sort((a, b) => a.beat - b.beat);
  if (id === 'segunda') { const kk = k || { root: 0, minor: false }, sc = (kk.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((v) => (v + kk.root) % 12); return n.flatMap((q) => { let m = q.midi, c = 0; while (c < 2 && m < q.midi + 5) { m++; if (sc.includes(m % 12)) c++; } return [q, more(q, { midi: m, vel: q.vel * .66 })]; }); }
  return n;
}

// ---------- sonido ----------
const tone = (t) => ({ brillo: t.tone.brillo / 100, ataque: t.tone.ataque / 100, mueve: t.tone.mueve / 100 });
const levels = () => { const solo = S.tracks.some((t) => t.solo); S.tracks.forEach((t) => M.setLevel(t.id, t.mute || (solo && !t.solo) ? 0 : Math.pow(t.vol / 100, 1.6) * 1.1)); };
async function banks() { try { await Promise.all([...new Set(S.tracks.map((t) => t.inst))].map(M.load)); return true; } catch (_) { say('No pude cargar los sonidos. Revisa tu conexión y vuelve a intentar.'); return false; } }
function schedule(t0, only, skip) {
  const spb = 60 / S.bpm;
  return Promise.all(S.tracks.map(async (t) => {
    if ((only && t !== only) || t === skip || !t.notes.length) return;
    const ch = M.channel(t.id), tk = takes.get(t.take);
    if (t.sound !== 'inst' && tk && t.raw.bpm === S.bpm) { M.take(wet(tk), ch, t0, tk.pre); if (t.sound === 'real') return; }
    const bank = await M.load(t.inst), ns = t.notes, lv = 1 - t.amount / 100 * .55;
    ns.forEach((q, i) => { const p = ns[i - 1]; M.note(bank, t.inst, ch, q, t0 + q.beat * spb, q.dur * spb, lv, !!p && q.beat - p.beat - p.dur < .06 && p.midi !== q.midi && q.beat > p.beat, tone(t)); });
  }));
}
const CUENTA = () => ({ '3/4': 'tres', '6/8': 'seis' })[K().id] || 'cuatro';
async function play() {
  if (playing) { stop(); return; }
  if (rec || busy) return;
  if (!S.tracks.some((t) => t.notes.length)) { say('Todavía no hay nada que escuchar. Pulsa Grabar y cántalo.'); return; }
  busy = true; const c = M.context(); const p = c.resume(); ui.loading = true; emit();
  const ok = await banks(); await p; if (ok) await Promise.all(S.tracks.map((t) => (t.sound !== 'inst' ? tuneVoice(t) : null))); busy = ui.loading = false; if (!ok) { paint(); return; }
  levels(); const run = playing = { t0: M.now() + .12, len: len() }; schedule(run.t0); paint(); loop();
}
function stop() { playing = null; M.silence(); from = 0; paint(); }

// ---------- la voz y la letra ----------
// Hay voz cuando se cantó (o se trajo) una melodía: por cable o MIDI es un instrumento.
const voiceOf = (t) => { const k = takes.get(t.take); return k && k.src !== 'cable' && t.raw && !t.raw.drums && !I[t.inst].golpes ? k : null; };
const wet = (k) => { if (!k.wet) return k.buf; if (!k.wetBuf) { k.wetBuf = M.context().createBuffer(1, k.wet.length, k.sr); k.wetBuf.copyToChannel(k.wet, 0); } return k.wetBuf; };
// La voz va a las notas del pentagrama: si se corrige una nota, la voz se corrige con ella.
async function tuneVoice(t) {
  const k = voiceOf(t); if (!k) return; ui.tuning = true; emit();
  try { if (t.idea !== 'auxiliar') await shape(k, t.take, aims(t.raw, t.notes, t.oct, k.pre), t.voz); } catch (e) { console.warn('[Cántalo] voz', e); k.sig = k.wet = k.wetBuf = k.tune = null; }
  ui.tuning = false; emit();
}
let soon = 0; const later = () => { clearTimeout(soon); const t = T(); if (voiceOf(t)) soon = setTimeout(() => tuneVoice(t), 350); };
const sing = window.Studio936OidoMelodia?.sing, split = window.Studio936Letra?.split, syllables = window.Studio936Letra?.syllables;
// Vuelve a poner la letra en las notas: la que se oyó, o la que se escribió a mano.
function lyric(t) { const r = t.raw, l = t.lyr; if (!r || r.drums) return; r.plain = r.plain || bare(r.notes); r.notes = !l ? r.plain : l.words ? dress(r.plain, r.trace, r.frameTime || .01, l.words, sing, split, l.lang) : lay(r.plain, l.text, syllables); }
const WHY = { sin_sesion: 'Para que la letra salga sola, entra a tu cuenta en la Librería. También puedes escribirla aquí.', sin_plan: 'Tu cuenta todavía no tiene la letra automática. Puedes escribirla aquí.', red: 'No hay internet para oír la letra. Puedes escribirla aquí.', apagada: 'La letra automática está apagada por ahora. Puedes escribirla aquí.', sin_clave: 'La letra automática todavía no está encendida. Puedes escribirla aquí.' };
async function hearWords(t) {
  const k = voiceOf(t); if (!HOME || !k || ui.lyric === 'oye') return; const id = t.take; ui.lyric = 'oye'; ui.lyricSay = ''; emit();
  try {
    const s = await HOME.canHear(); if (s !== true) throw { says: WHY[s] || WHY.sin_plan }; const r = await words(k, HOME.hear); if (t.take !== id || !S.tracks.includes(t)) return;
    if (!r.words.length) { ui.lyricSay = 'No oí palabras, solo la melodía. Si quieres letra, escríbela aquí.'; return; }
    mark(); t.lyr = { words: r.words, lang: r.lang }; const kept = t.notes, was = t.idea; lyric(t); if (was !== 'auxiliar') build(t); else t.notes = kept; sel = -1; save(); paint(); later(); say('Oí ' + r.words.length + (r.words.length === 1 ? ' palabra' : ' palabras') + ' y quedaron en sus notas. Si una está mal, corrígela en «Letra».');
  } catch (e) { ui.lyricSay = e?.says || 'No pude oír la letra esta vez. Prueba otra vez o escríbela aquí.'; if (!e?.says) console.warn('[Cántalo] letra', e); } finally { ui.lyric = ''; emit(); }
}

// ---------- grabación ----------
const why = (e) => e && e.name === 'NotFoundError' ? 'No encontré ningún micrófono. Conéctalo o sube un audio.' : e && e.name === 'NotAllowedError' ? 'No tengo permiso para usar el micrófono. Si acabas de permitirlo, pulsa Grabar otra vez. En la app del celular no funciona: abre el enlace en Chrome o Safari, o sube un audio.' : 'No pude abrir esa entrada de sonido. Prueba con otra o sube un audio.';
async function devices() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  const l = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId);
ui.devices = l.filter((d) => d.deviceId !== 'default').map((d, i) => ({ id: d.deviceId, label: d.label || 'Entrada ' + (i + 1) })); if (!ui.devices.some((d) => d.id === dev)) dev = ''; emit();
}
async function midiOn() {
  if (midi) return true;
  try { midi = await navigator.requestMIDIAccess(); } catch (_) { midi = null; if (!rec) say('En esta página el navegador no deja entrar el teclado MIDI. Prueba los sonidos con las teclas A a K del computador; dentro de Studio 936 sí podrá entrar.'); return true; }
  const hook = () => { let n = 0; midi.inputs.forEach((i) => { n++; i.onmidimessage = onMidi; }); if (!rec) say(n ? 'Teclado MIDI conectado. Toca para probar el sonido.' : 'No veo ningún teclado MIDI conectado.'); };
  midi.onstatechange = hook; hook(); return true;
}
async function onMidi(e) {
  const [st, n, v] = e.data, cmd = st & 240; if (cmd === 176 && n === 64) { pedal = v >= 64; if (!pedal) { ringing.forEach((h) => h.stop(M.now())); ringing = []; } return; }
  if (cmd !== 144 && cmd !== 128) return;
  const t = M.context().currentTime; M.context().resume();
  const old = held.get(n);
  if (old) { held.delete(n); if (old.h) { if (pedal) ringing.push(old.h); else old.h.stop(M.now()); } if (rec && old.at >= rec.t0 - PRE) rec.midi.push({ start: Math.max(0, old.at - rec.t0), dur: Math.max(.05, t - old.at), pitch: n, vel: old.v }); }
  if (cmd === 144 && v) { const o = { at: t, v: Math.max(.2, v / 127) }; held.set(n, o); live = { midi: n, level: v / 500 }; const b = await M.load(T().inst); if (held.get(n) === o) { levels(); o.h = M.note(b, T().inst, M.channel(T().id), { midi: n, vel: o.v }, M.now(), I[T().inst].sinte ? 40 : 4.5, 0, false, tone(T())); } }
  else if (!held.size) live = null;
  loop();
}
async function record() {
  if (rec) { finish(); return; }
  if (busy) return; if (playing) stop();
  busy = true; const t = T(), c = M.context(); const p = c.resume();
  const r = { t, chunks: [], n: 0, midi: [], trace: [], recent: new Float32Array(8192), beat: 0 };
  try {
    if (src === 'midi') { if (!(await midiOn())) { busy = false; return; } r.input = { delay: 0, close() {} }; }
    else { if (!navigator.mediaDevices) throw { name: 'NotFoundError' }; r.input = await M.openInput(src === 'cable' ? dev : '', (x, end) => heard(r, x, end)); devices(); }
  } catch (e) { busy = false; say(why(e)); return; }
  await p; if (ui.phones && !(await banks())) { r.input.close(); busy = false; return; }
  const spb = 60 / S.bpm; cuenta = K().pulso === 6 ? .5 : 1, golpes = K().n / cuenta; r.t0 = M.now() + .25 + K().n * spb; for (let i = 0; i < golpes; i++) M.click(r.t0 - (golpes - i) * cuenta * spb, i === 0);
  levels(); if (ui.phones) { const pulso = K().pulso / 4, por = K().n / pulso; for (let i = 0; i < REC_MAX / spb / pulso; i++) M.click(r.t0 + i * pulso * spb, i % por === 0); schedule(r.t0, null, t); }
  rec = r; busy = false; sel = -1; from = 0; ui.step = 'canta'; ui.open = ''; say(src === 'boca' ? 'Escucha los ' + CUENTA() + ' golpes y cántalo.' : 'Escucha los ' + CUENTA() + ' golpes y tócalo.'); paint(); loop();
}
function heard(r, x, end) {
  r.recent.copyWithin(0, x.length); r.recent.set(x, r.recent.length - x.length);
  if (r !== rec) return;
  const sr = M.context().sampleRate, a = end - r.input.delay - x.length / sr; if (a + x.length / sr < r.t0 - PRE) return;
  if (r.first == null) r.first = a; r.chunks.push(x); r.n += x.length;
  if (I[r.t.inst].golpes) { beats(r, sr, a + x.length / sr); return; }
  const l = D.live(r.recent.subarray(r.recent.length - Math.round(sr * .1)), sr); live = l;     // La voz se muestra en la octava donde va a sonar el instrumento.
  if (src === 'boca' && r.up == null && l.midi) { (r.seen = r.seen || []).push(l.midi); if (r.seen.length > 7) { const m = r.seen.sort((p, q) => p - q)[r.seen.length >> 1]; r.up = 12 * Math.round((I[r.t.inst].centro - m) / 12); r.trace.forEach((p) => { if (p[1]) p[1] += r.up; }); } }
  if (l.midi) l.midi += r.up || 0; r.trace.push([Math.max(0, (a - r.t0) * S.bpm / 60), l.midi]);
  if (M.now() - r.t0 > REC_MAX) finish();
}
// Mientras se graba, muestra cada golpe apenas suena. Al terminar se vuelve a oír todo con calma.
function beats(r, sr, end) {
  let lv = 0; for (let i = r.recent.length - 1024; i < r.recent.length; i++) lv = Math.max(lv, Math.abs(r.recent[i])); live = { midi: 0, level: lv / 3 }; r.hits = r.hits || [];
  if (M.now() - (r.heardAt || 0) > .06) {
    r.heardAt = M.now(); const w = r.recent.length / sr;
    D.drums(r.recent, sr, { gate: .02 }).notes.forEach((q) => { const at = (end - w + q.start - r.t0) * S.bpm / 60, old = r.hits.find((k) => Math.abs(k.beat - at) < .09 * S.bpm / 60); if (q.start > w - .07 || at < -.1) return; if (old) { old.midi = q.pitch; return; } r.hits.push({ beat: Math.max(0, at), dur: .2, midi: q.pitch, vel: q.vel }); });
  }
  if (M.now() - r.t0 > REC_MAX) finish();
}
function finish() {
  const r = rec; if (!r) return; rec = null; M.silence(); r.input.close(); live = null; ui.count = null;
  if (src === 'midi') { held.forEach((o, n) => { if (o.h) o.h.stop(M.now()); if (o.at >= r.t0 - PRE) r.midi.push({ start: Math.max(0, o.at - r.t0), dur: M.now() - o.at, pitch: n, vel: o.v }); }); held.clear(); r.midi.sort((a, b) => a.start - b.start); accept(r.t, { notes: I[r.t.inst].golpes ? r.midi.map((q) => ({ ...q, pitch: M.piece(q.pitch) })) : r.midi, trace: [], poly: true, src, drums: !!I[r.t.inst].golpes }, null); return; }
  const sr = M.context().sampleRate, x = new Float32Array(r.n); let o = 0; r.chunks.forEach((c) => { x.set(c, o); o += c.length; });
  if (x.length < sr * .3) { say('Quedó muy corto. Pulsa Grabar, espera los cuatro golpes y cántalo.'); paint(); return; }
  listen(r.t, x, sr, r.t0 - r.first);
}
function analyzeTake(t, tk) {
  const drums = !!I[t.inst].golpes, a = drums ? D.drums(tk.x, tk.sr) : D.analyze(tk.x, tk.sr, { split: t.split / 100 }), cut = Math.round(Math.max(0, tk.pre) / a.frameTime);
  return { notes: a.notes.map((q) => ({ ...q, start: Math.max(0, q.start - tk.pre) })), trace: a.trace.slice(cut), frameTime: a.frameTime, offset: a.offset || 0, poly: false, src: tk.src, drums };
}
function listen(t, x, sr, pre, from) {
  const buf = M.context().createBuffer(1, x.length, sr); buf.getChannelData(0).set(x);
  const id = 'k' + Date.now(), tk = { x, sr, pre: Math.max(0, pre), buf, src: from || src, at: Date.now() }, bowed = tk.src === 'cable' && I[t.inst].sopla; takes.set(id, tk);
  const split = t.split; if (bowed) t.split = 0; const raw = analyzeTake(t, tk); const s2 = t.split; t.split = split; accept(t, raw, id, s2);
}
async function accept(t, raw, take, split) {
  if (!raw.notes.length) { say(I[t.inst].golpes ? 'No alcancé a oír los golpes. Acércate al micrófono y haz «pum», «ka», «ts».' : 'No alcancé a oír una melodía. Acércate al micrófono y canta una nota a la vez.'); paint(); return; }
  mark(); if (split != null) t.split = split; delete t.demo; t.raw = { ...raw, bpm: S.bpm }; t.lyr = null; t.take = take; t.idea = 'normal'; ui.step = 'arregla'; ui.open = ui.lyric = ui.lyricSay = ''; ui.put = { inst: true, voz: true, letra: true }; t.sound = raw.src === 'cable' ? 'real' : 'inst';
  const m = raw.notes.map((q) => q.pitch).sort((a, b) => a - b)[raw.notes.length >> 1]; t.oct = raw.drums ? 0 : raw.src === 'boca' || raw.src === 'audio' ? 12 * Math.round((I[t.inst].centro - m) / 12) : 0;
  findKey(); build(t); sel = -1; from = 0; save(); paint();
  say(t.sound === 'real' ? 'Lo tengo: ' + t.notes.length + ' notas. Suena tu grabación; también puedes oírlo con el instrumento.' : 'Aquí está tu idea con ' + I[t.inst].art + ': ' + t.notes.length + (raw.drums ? ' golpes.' : ' notas.'));
  // Si se entró desde un canal, la grabación queda puesta de una vez y la siguiente va a continuación.
  if (HOME && t.lane) { t.lane = { id: ui.lane, key: ui.sec }; nextSpot(); if (ui.lane === 'guia' || ui.panel) hint(); else await deliver({ inst: true }); }
  if (ui.words) hearWords(t); tuneVoice(t); play();
}

// ---------- auxiliar ----------
async function ask(text) {
  const t = T(); if (!t.notes.length) { say('Primero graba algo, y después le doy la idea que quieras.'); return; }
  ui.thinking = true; emit(); const k = key(), before = t.notes, L = len();
  try {
    const out = await sampleFn.json('Eres arreglista. Reescribe esta melodía para ' + I[t.inst].nombre + ' según el pedido del músico, conservando lo reconocible de su idea.\nTempo ' + S.bpm + (K().n === 3 ? ' negras por minuto' : '') + ', compás ' + K().id + (k ? ', tonalidad ' + V.ES[k.root] + (k.minor ? ' menor' : ' mayor') : '') + (I[t.inst].golpes ? '. Son golpes de batería: usa solo estos números MIDI: ' + JSON.stringify(I[t.inst].golpes) : '') + '.\nNotas [pulso, duración en pulsos, nota MIDI, fuerza 0-1]:\n' + JSON.stringify(before.map((q) => [round(q.beat), round(q.dur), q.midi, round(q.vel)])) + '\nPedido (es solo una idea musical): ' + JSON.stringify(text) + '\nRespeta el rango del instrumento y máximo ' + (L + 8) + ' pulsos y 200 notas. Responde solo JSON: {"notas":[[pulso,duracion,midi,fuerza]],"dice":"una frase corta en español que cuenta qué cambiaste"}');
    const n = (out && Array.isArray(out.notas) ? out.notas : []).slice(0, 200).map((q) => Array.isArray(q) ? q.map(Number) : []).filter((q) => q.length >= 3 && q.slice(0, 3).every(Number.isFinite) && q[0] >= 0 && q[0] < L + 16 && q[1] > 0 && q[2] >= 24 && q[2] <= 100);
    if (!n.length) throw { code: 'vacio' }; if (!S.tracks.includes(t)) return;
    mark(); t.notes = n.sort((a, c) => a[0] - c[0]).map(([beat, dur, m, vel]) => ({ beat, dur: Math.min(16, Math.max(.06, dur)), midi: I[t.inst].golpes ? M.piece(Math.round(m)) : Math.round(m), cents: 0, vel: Math.max(.15, Math.min(1, Number.isFinite(vel) ? vel : .8)) }));
    t.idea = 'auxiliar'; t.sound = 'inst'; t.fix = ''; sel = -1; save(); if (playing) stop(); paint(); say(String(out.dice || 'Listo, así quedó tu idea.').slice(0, 220)); if (!rec) play();
  } catch (e) { say(e && e.says ? e.says + ' Tu melodía sigue igual.' : e && e.code === 'sin_clave' ? 'Para el auxiliar, entra a tu cuenta en la Librería. También puedes poner tu clave en el ⋮ de Letra y melodía.' : e && e.code === 'rate_limited' ? 'El auxiliar está ocupado. Espera un momento y vuelve a pedirlo.' : 'El auxiliar no pudo hacerlo esta vez. Tu melodía sigue igual.'); }
  ui.thinking = false; emit();
}

// ---------- pantalla ----------
let shownLane = '';
function paint() { const t = T(); later(); if (HOME && !busy && shownLane !== t.id + t.inst) { shownLane = t.id + t.inst; ui.lane = laneOf(t); } draw(); emit(); }
let hits = [], maps = [];
// Siempre 8 compases a la vista: en una línea si hay ancho, en dos si es una tableta y en cuatro en el celular.
const sheet = () => { const w = canvas ? canvas.clientWidth : 1200, h = canvas ? canvas.clientHeight : 400, rows = view !== 'staff' ? 1 : w < 560 ? 4 : h > 250 ? 2 : 1; return { rows, per: hoja() / rows, span: hoja(), bar: K().n }; };
function draw() {
  const cv = canvas, t = T(), spb = 60 / S.bpm, was = [ui.name, ui.sub, ui.tune, ui.count].join(); if (!cv) return; let pos = null; ui.count = null; ui.tune = null;
  if (playing) { pos = (M.now() - playing.t0) / spb; }
  if (rec) { pos = (M.now() - rec.t0) / spb; if (pos < 0) { const u = K().pulso === 6 ? .5 : 1, todos = K().n / u, n = Math.ceil(-pos / u); ui.count = n > todos ? '' : String(todos + 1 - n); } }
  const page = sheet(), span = page.span;
  if (pos != null && pos >= 0) from = Math.floor(pos / span) * span;
  const conv = t.raw ? t.raw.bpm / 60 * (t.raw.frameTime || .01) : 0, shown = t.idea !== 'auxiliar' && t.raw;
  if (shown && (!t._tr || t._k !== t.oct + '|' + t.raw.trace.length + '|' + t.take)) { Object.defineProperty(t, '_tr', { value: t.raw.trace.filter((_, i) => i % 2 === 0).map((v, i) => [i * 2 * conv, v ? v + t.oct : 0]), configurable: true, enumerable: false }); Object.defineProperty(t, '_k', { value: t.oct + '|' + t.raw.trace.length + '|' + t.take, configurable: true, enumerable: false }); }
  const an = M.analyser(); let wave = null; if (view === 'scene' && an) { wave = new Float32Array(an.fftSize); an.getFloatTimeDomainData(wave); if (rec && live) { const r = rec.recent; for (let i = 0; i < wave.length; i++) wave[i] = r[r.length - 1024 + i] * 2; } }
  const o = { inst: C(), key: key(), notes: rec ? rec.hits || [] : t.notes, trace: rec ? rec.trace : shown ? t._tr : [], from, span, bar: page.bar, rows: page.rows, compact: cv.clientHeight < 300, pos: pos != null && pos >= 0 ? pos : null, rec: !!rec, sel, liveMidi: live && live.midi, level: live ? live.level : 0, wave, tracks: S.tracks.filter((k) => !rec || k !== t).map((k) => ({ id: k.id, color: I[k.inst].color, notes: k.notes })) };
  if (cv.clientWidth) { V[view](cv, o); hits = o.hits; maps = o.maps || []; }
  const q = live && live.midi ? { midi: live.midi } : pos != null && !rec ? t.notes.find((k) => pos >= k.beat && pos < k.beat + k.dur) : t.notes[sel];
  if (q) { const d = q.midi - Math.round(q.midi); ui.name = C().golpes ? C().golpes[M.piece(Math.round(q.midi))] : V.name(q.midi, o.key); if (rec && live && live.midi) ui.tune = Math.round(50 + d * 90); ui.sub = rec ? (Math.abs(d) < .15 ? 'Afinado' : d > 0 ? 'Un poco alto' : 'Un poco bajo') : C().nombre; }
  else if (rec) { ui.name = pos < 0 ? 'Prepárate' : '···'; ui.sub = 'Te escucho'; }
  else if (!playing) { ui.name = C().nombre; ui.sub = t.notes.length ? t.notes.length + (C().golpes ? ' golpes' : ' notas') : 'Canal vacío'; }
  if ([ui.name, ui.sub, ui.tune, ui.count].join() !== was) emit();
  if (playing && pos >= playing.len) { if (ui.loop) { playing.t0 += playing.len * spb; playing.len = len(); schedule(playing.t0); } else if (pos > playing.len + .5) stop(); }
}
let raf = 0; function loop() { if (raf) return; const f = () => { raf = 0; draw(); if (playing || rec || held.size || (view === 'scene' && V.busy())) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
function change(fn, re) { mark(); fn(T()); if (re !== false) build(T()); save(); if (playing) stop(); paint(); }
function edit(e) {
  const q = T().notes[sel]; if (!q) return; mark(); const t = T(), n = t.notes;
  if (C().golpes && (e === 'up' || e === 'down')) { const l = V.PIECES, k = l.indexOf(M.piece(q.midi)); q.midi = l[(k + (e === 'up' ? 1 : l.length - 1)) % l.length]; }
  else { if (e === 'up') q.midi++; if (e === 'down') q.midi--; } if (e === 'up' || e === 'down') q.cents = 0; if (e === 'long') q.dur += .25; if (e === 'short') q.dur = Math.max(.125, q.dur - .25);
  if (e === 'del') { n.splice(sel, 1); sel = Math.min(sel, n.length - 1); } if (t.sound === 'real' && !voiceOf(t)) t.sound = 'inst'; save(); paint();
  const s = n[sel]; if (s && !playing && !rec && e !== 'del') hear(t, s);
}
async function hear(t, q) { try { M.context().resume(); const b = await M.load(t.inst); levels(); M.note(b, t.inst, M.channel(t.id), q, M.now() + .01, Math.min(1, q.dur * 60 / S.bpm), 0, false, tone(t)); } catch (_) {} }

// ---------- la canción del estudio ----------
const part = () => song.sections.find((p) => p.key === ui.sec);
function studio() { if (!HOME) return; if (!song.sections.some((p) => p.key === ui.sec)) ui.sec = song.sections.length ? song.sections[0].key : ''; hint(); }
function hint() {
  const p = part(); ui.sure = false;
  ui.note = p ? (p.notes ? 'La melodía tiene ' + p.notes + ' notas en ' + p.label + '. No se tocan hasta que tú lo pidas.' : 'La melodía está vacía en ' + p.label + '.') : 'Tu canción todavía no tiene secciones. Créalas en el editor grande de la melodía y vuelve.'; emit();
}
// Canal del estudio → instrumento de Cántalo.
const LANE = { guia: 'saxo', guitarra: 'acustica', piano: 'piano', bateria: 'bateria', tecladomidi: 'rhodes', sintetizador: 'sinte', setelectronico: 'sinte', saxo: 'saxo', violin: 'violin', bajo: 'bajo', otro: 'saxo' };
// La guía se abre con el instrumento que tenga en el estudio.
const GUIA = { piano: 'piano', epiano: 'rhodes', guitar: 'acustica', guitarElectric: 'electrica', sax: 'saxo', violin: 'violin', synth: 'sinte' };
const laneOf = (t) => t.lane && t.lane.id || Object.keys(LANE).find((k) => LANE[k] === t.inst) || (t.inst === 'electrica' || t.inst === 'espanola' ? 'guitarra' : t.inst === 'bateriaRock' ? 'bateria' : 'otro');
const lanes = HOME ? HOME.lanes().filter((l) => LANE[l.id]) : [];
// Dónde cae lo próximo que se grabe: después de lo que ya hay en el canal, en esta sección o en la que siga.
function nextSpot() {
  if (!HOME) return; const w = ui.want; ui.want = null; if (w != null) { ui.at = w; return; }
  const i = song.sections.findIndex((p) => p.key === ui.sec); ui.at = 0;
  for (let k = Math.max(0, i); k < song.sections.length; k++) { const p = song.sections[k], f = HOME.free(ui.lane, p.key); if (f < p.bars) { if (T().lane) T().lane.key = p.key; ui.sec = p.key; ui.at = f; return; } }
}
const inLane = () => { const l = T().lane; return !!(l && (l.take || l.voz || l.wrote) && l.id === ui.lane && l.key === ui.sec); };
// Lo que se puede poner en la canción con esto que se cantó.
const can = () => { const t = T(), has = !!t.notes.length && !t.demo; return { inst: has && ui.lane !== 'guia', voz: has && !!voiceOf(t) && t.raw.bpm === S.bpm, letra: has && !C().golpes && !ui.panel }; };
// Al entrar desde un canal se abre su propia pista de Cántalo, con ese instrumento ya elegido.
function goLane(w) {
  ui.panel = !!(w && w.panel);
  if (!w || !LANE[w.lane]) return; let i = S.tracks.findIndex((t) => t.lane && t.lane.id === w.lane && t.lane.key === w.key);
  if (i >= 0 && w.bar != null) i = -1;
  if (i < 0) { const t = blank(w.lane === 'guia' && GUIA[HOME.guide()] || LANE[w.lane]); t.lane = { id: w.lane, key: w.key }; S.tracks = S.tracks.filter((q) => !q.demo); S.tracks.push(t); i = S.tracks.length - 1; }
  S.cur = i; sel = -1; ui.step = made() ? 'arregla' : 'canta'; ui.open = ''; src = w.lane === 'tecladomidi' ? 'midi' : src === 'midi' ? 'boca' : src; if (src === 'midi') midiOn(); if (song.sections.some((p) => p.key === w.key)) ui.sec = w.key; ui.lane = w.lane; ui.want = w.bar != null ? w.bar : null; ui.at = w.bar != null ? w.bar : T().lane.take ? HOME.where(w.key, T().lane.take) || 0 : HOME.free(w.lane, w.key); if (part() && ui.at >= part().bars) ui.at = 0; hint(); save(); paint();
  if (w.lane === 'guia' && !T().notes.length && src !== 'midi') { say('Pulsa Grabar y canta la melodía. Las notas quedan escritas en la partitura, sin usar IA.'); return; }
  say(T().notes.length ? 'Este es tu canal. Graba más, mueve las notas o cámbiale la idea.' : src === 'midi' ? 'Pulsa Grabar y toca tu teclado. Queda en el canal.' : C().golpes ? 'Pulsa Grabar y hazla con la boca: «pum» es el bombo, «ka» el redoblante y «ts» el platillo.' : 'Pulsa Grabar y cántalo. Sonará con ' + C().art + ' y queda en el canal.');
}
// Dónde caen las notas en la melodía, y lo que ya había ahí.
const byTime = (l) => l.sort((a, b) => a.bar - b.bar || a.beat - b.beat);
// La melodía de esa parte sin lo que este canal ya había escrito ahí: con eso se actualiza y se deshace sin tocar lo demás.
function unwritten(t, k) { const w = t.lane && t.lane.key === k && t.lane.wrote, now = HOME.voz(k); return w ? byTime(now.filter((q) => q.bar < w.a || q.bar > w.z).concat(clone(w.before))) : now; }
function lines() {
  const p = part(), t = T(), q4 = (v) => Math.round(v * 4) / 4, N = K().n, start = Math.floor(ui.at) * N, max = p.bars * N, seen = new Set(), out = []; let cut = 0, up = 0;
  // La melodía se escribe a la altura de una voz, aunque la idea suene en un bajo.
  if (voiceOf(t) && ui.lane !== 'guia') { const m = t.notes.map((q) => q.midi).sort((a, b) => a - b)[t.notes.length >> 1]; up = 12 * Math.round((67 - m) / 12); }
  t.notes.forEach((q) => { const at = start + q4(q.beat), midi = q.midi + up, id = at + ':' + midi; if (at >= max) { cut++; return; } if (seen.has(id)) return; seen.add(id); out.push({ bar: Math.floor(at / N), beat: at % N, duration: Math.min(max - at, Math.max(.25, q4(q.dur))), midi, syllable: q.syl || '' }); });
  const now = unwritten(t, p.key), end = out.length ? Math.max(...out.map((q) => q.bar + (q.beat + q.duration > N ? Math.ceil((q.beat + q.duration) / N) - 1 : 0))) : 0; return { out, cut, now, start: start / N, end, over: now.filter((q) => q.bar * N >= start && q.bar <= end) };
}
function write() {
  const p = part(), { out, now, over, cut, start, end } = lines(); if (!out.length) return null; HOME.setVoz(p.key, byTime(now.filter((q) => !over.includes(q)).concat(out))); const sure = ui.sure; refresh(); ui.sure = sure; return { cut, wrote: { a: start, z: end, before: clone(over) } };
}
// only: lo que se pone solo al terminar de grabar desde un canal. Sin eso, lo que esté marcado abajo.
async function deliver(only) {
  const t = T(), p = part(), id = ui.lane, ok = can(), put = only && only.inst ? only : ui.put, want = { inst: ok.inst && put.inst, voz: ok.voz && put.voz, letra: ok.letra && put.letra }; if (!p || !t.notes.length || rec || busy) return; if (playing) stop();
  if (ui.panel && C().golpes) { const k = takes.get(t.take); HOME.toPanel({ notes: t.notes.map((q) => ({ beat: q.beat, midi: q.midi, vel: q.vel })), original: k ? { audio: k.buf, source: k.src, recordedAt: k.at } : null }); return; }
  if (!want.inst && !want.voz && !want.letra) { say('Escoge abajo qué quieres poner en la canción.'); return; }
  // La melodía que ya estaba escrita no se cambia sin preguntar.
  if (want.letra && !ui.sure && !(t.lane && t.lane.wrote && t.lane.key === p.key) && lines().over.length) { ui.sure = true; say('En ' + p.label + ' ya hay una melodía escrita. Pulsa otra vez para cambiarla por esta, o apaga «' + letterName(t) + '».'); return; }
  busy = ui.delivering = true; emit(); const done = [];
  try {
    const spb = 60 / S.bpm, room = Math.max(1, p.bars - ui.at) * K().n * spb, ns = t.notes.filter((q) => q.beat * spb < room - .02), end = Math.min(room, Math.max(0, ...ns.map((q) => (q.beat + q.dur) * spb)) + 1.2), lv = 1 - t.amount / 100 * .55, tk = takes.get(t.take), real = t.sound === 'real' && tk && !voiceOf(t) && t.raw.bpm === S.bpm; let r = null, kept = true, original = false;
    if (!ns.length) throw 0; const same = t.lane && t.lane.id === id && t.lane.key === p.key ? t.lane : null, place = (old) => { const moved = old && Math.abs(ui.at - (HOME.where(p.key, old) ?? ui.at)) > .01; return old && !moved ? null : ui.at; }, next = { id, key: p.key, take: same && same.take, voz: same && same.voz, wrote: same && same.wrote };
    if (want.inst) {
      const buf = await M.render(t.inst, end, (bank, bus) => { if (real) { M.take(tk.buf, bus, 0, tk.pre); return; } ns.forEach((q, i) => { const o = ns[i - 1]; M.note(bank, t.inst, bus, q, q.beat * spb, Math.min(q.dur * spb, room - q.beat * spb), lv, !!o && q.beat - o.beat - o.dur < .06 && o.midi !== q.midi && q.beat > o.beat, tone(t)); }); });
      r = await HOME.deliver({ lane: id, key: p.key, bar: place(next.take), original: tk ? { audio: tk.buf, source: tk.src, recordedAt: tk.at } : null, audio: buf, name: real ? 'Tu grabación' : I[t.inst].nombre, replace: next.take }); next.take = r.id; kept = kept && r.kept; original = r.original; t.lane = next; done.push((real ? 'tu grabación' : I[t.inst].art) + ' en «' + r.label + '»');
    }
    if (want.voz) {
      await tuneVoice(t); const a = Math.round(tk.pre * tk.sr), n = Math.min(tk.x.length - a, Math.round(room * tk.sr)), c = M.context(), cut = (x) => { let top = 0; for (let i = a; i < a + n; i++) top = Math.max(top, Math.abs(tk.x[i])); const g = Math.max(1, Math.min(2.5, .6 / Math.max(.01, top))), b = c.createBuffer(1, n, tk.sr), d = b.getChannelData(0), f = Math.round(.02 * tk.sr); for (let i = 0; i < n; i++) d[i] = Math.max(-1, Math.min(1, x[a + i] * g * Math.min(1, (n - i) / f))); return b; };
      const k = Math.round(tk.pre * 100), size = Math.round(n / tk.sr * 100), inside = (l) => l.map(([x, y, ...q]) => [Math.max(0, x - k), Math.min(size, y - k), ...q]).filter(([x, y]) => y - x > 4), tune = tk.tune && { ...tk.tune, notes: inside(tk.tune.notes), clean: tk.tune.clean && { ...tk.tune.clean, breaths: inside(tk.tune.clean.breaths) } };
      const v = await HOME.deliverVoice({ key: p.key, bar: ui.at, bars: n / tk.sr / spb / K().n, old: next.voz, audio: cut(tk.wet || tk.x), original: { audio: tk.wet ? cut(tk.x) : tk.buf, source: 'voz', recordedAt: tk.at }, tune }); next.voz = { take: v.id, lane: v.lane }; kept = kept && v.kept; original = original || v.original; t.lane = next; done.push('tu voz en «' + v.label + '»');
    }
    let cut = t.notes.length - ns.length; if (want.letra) { const w = write(); if (w) { next.wrote = w.wrote; cut = Math.max(cut, w.cut); done.push((t.notes.some((q) => q.syl) ? 'la letra con su melodía' : 'la melodía') + ' en la partitura'); } }
    t.lane = next; ui.sure = false; save();
    say('Listo, en ' + p.label + ', compás ' + (Math.floor(ui.at) + 1) + ': ' + done.join(', ').replace(/, ([^,]*)$/, ' y $1') + '.' + (cut ? ' Quedaron ' + cut + ' notas por fuera, porque la sección tiene ' + p.bars + ' compases.' : '') + (kept ? (only && (ok.voz || ok.letra) ? ' ¿También tu voz y la letra? Pulsa «Actualizar la canción».' : ' Guarda la canción para que quede con ella.') : ' Ojo: este navegador no dejó guardar el audio. Inicia sesión y guarda la canción para no perderlo.'));
  } catch (e) { if (e) console.warn('[Cántalo] poner', e); save(); say((done.length ? 'Quedó ' + done.join(' y ') + ', pero lo demás no se pudo poner. ' : 'No pude ponerlo en la canción. ') + 'Tu idea sigue aquí; vuelve a intentar.'); }
  busy = ui.delivering = false; paint();
}
const letterName = (t) => (t.notes.some((q) => q.syl) ? 'Letra y melodía' : 'Melodía');
function undeliver() {
  const t = T(), l = t.lane; if (!l || !inLane()) return; if (l.take) HOME.drop(l.key, l.take); if (l.voz) HOME.drop(l.key, l.voz.take); if (l.wrote) { HOME.setVoz(l.key, unwritten(t, l.key)); refresh(); }
  t.lane = { id: l.id, key: l.key }; ui.at = HOME.free(l.id, l.key); if (part() && ui.at >= part().bars) ui.at = 0; save(); paint(); say('La quité de la canción. Tu idea sigue aquí.');
}
const refresh = () => { song = HOME.song(); studio(); };
function enter() {
  const before = song.title; song = HOME.song();
  if (song.title !== before) { stop(); save(); ui.open = ''; STORE = 'studio936.cantalo.v1:' + song.title; S = null; undo = []; takes.clear(); restore(); if (!S) { S = { bpm: song.bpm, key: 'auto', found: null, cur: 0, tracks: [demo()] }; findKey(); build(T()); } sel = -1; }
  S.bpm = song.bpm; save(); ui.step = made() ? 'arregla' : 'canta'; studio(); paint(); goLane(HOME.want());
}
const made = () => !!T().notes.length && !T().demo;

// ---------- lo que hace cada botón ----------
let drag = null;
const near = (x, y) => (hits || []).filter((k) => x >= k[0] && x <= k[0] + k[2] && y >= k[1] && y <= k[1] + k[3]).sort((p, q) => Math.abs(p[1] + p[3] / 2 - y) - Math.abs(q[1] + q[3] / 2 - y) || Math.abs(p[0] + 14 - x) - Math.abs(q[0] + 14 - x))[0];
const mapAt = (y) => maps.find((m) => y >= m.top && y < m.bottom) || maps[y < maps[0].top ? 0 : maps.length - 1];
const reload = () => { if (playing) stop(); paint(); };
export const act = {
  // Abre y cierra lo de arriba: instrumento, tempo, tonalidad, lugar.
  open(k) { ui.open = ui.open === k ? '' : k; emit(); },
  step(v) { if (rec) return; if (playing) stop(); ui.step = v; ui.open = ''; paint(); },
  put(k) { ui.put = { ...ui.put, [k]: !ui.put[k] }; ui.sure = false; emit(); },
  voice(o) { const t = T(); mark(); t.voz = { ...t.voz, ...o }; if (t.sound === 'inst') t.sound = 'real'; save(); if (playing) stop(); paint(); play(); },
  hearWords: () => hearWords(T()),
  // La letra corregida: si ya se habían oído palabras conserva sus tiempos; si no, va una sílaba por nota.
  lyric(v) { const t = T(), text0 = v.trim().replace(/\s+/g, ' '); if (!t.raw || text0 === text(t.notes)) return; mark(); t.lyr = !text0 ? null : t.lyr && t.lyr.words ? { ...t.lyr, words: retext({ words: t.lyr.words }, text0).words } : { text: text0 }; lyric(t); if (t.idea !== 'auxiliar') build(t); else t.notes.forEach((q, i) => { q.syl = t.raw.notes[i]?.syllable || ''; }); sel = -1; save(); if (playing) stop(); paint(); say(text0 ? 'La letra quedó en las notas.' : 'Quité la letra. La melodía sigue igual.'); },
  syllable(v) { const t = T(), q = t.notes[sel]; if (!q || (q.syl || '') === v.trim()) return; mark(); q.syl = v.trim(); if (q.w != null && t.raw && t.raw.notes[q.w]) t.raw.notes[q.w].syllable = q.syl; save(); paint(); },
  example() { play(); },
  record, play, edit, ask, deliver, undeliver,
  at(v) { ui.at = v; ui.sure = false; emit(); },
  dock() { ui.abajo = !ui.abajo; HOME.dock(ui.abajo); emit(); },
  inst(id) {
    if (rec) return; const was = playing, cross = !!I[id].golpes !== !!C().golpes;
    ui.open = ''; change((t) => {
      t.inst = id; t.sound = t.sound === 'both' && !I[id].golpes ? 'both' : 'inst'; t.idea = 'normal'; const tk = takes.get(t.take);
      if (cross) { const r = tk && analyzeTake(t, tk); t.raw = r && r.notes.length ? { ...r, bpm: S.bpm } : null; if (t.raw) lyric(t); t.oct = 0; delete t.demo; }
      if (t.raw && !t.raw.drums && (t.raw.src === 'boca' || t.raw.src === 'audio')) { const m = t.raw.notes.map((q) => q.pitch).sort((a, c) => a - c)[t.raw.notes.length >> 1]; t.oct = 12 * Math.round((I[id].centro - m) / 12); }
    });
    say(T().notes.length ? 'Tu misma idea, ahora con ' + I[id].art + '.' : I[id].golpes ? 'Listo, ' + I[id].art + '. Hazla con la boca: «pum» es el bombo, «ka» el redoblante y «ts» el platillo.' : 'Listo, ' + I[id].art + '. ' + (src === 'boca' ? 'Cántalo.' : 'Tócalo.')); if (was && T().notes.length) play();
  },
  view(v) { view = v; save(); paint(); loop(); },
  source(v) { if (!v || rec) return; src = v; save(); paint(); say({ boca: 'Con la boca: canta «pa, para, pa» cerca del micrófono, una nota a la vez.', cable: 'Conecta la guitarra o el Flow 8, elige la entrada y toca una nota a la vez.', midi: 'Buscando el teclado MIDI…' }[v]); if (v === 'midi') midiOn(); if (v === 'cable') devices(); },
  device(id) { dev = id; emit(); },
  async file(f) { if (!f || rec) return; if (playing) stop(); say('Escuchando tu audio…'); const c = M.context(); c.resume(); try { const b = await c.decodeAudioData(await f.arrayBuffer()), n = Math.min(b.length, b.sampleRate * REC_MAX), x = new Float32Array(n); for (let k = 0; k < b.numberOfChannels; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) x[i] += d[i] / b.numberOfChannels; } let on = 0; while (on < n && Math.abs(x[on]) < .02) on++; const st = Math.max(0, on - Math.round(b.sampleRate * .03)); listen(T(), x.slice(st), b.sampleRate, .03, 'audio'); } catch (_) { say('No pude leer ese audio. Prueba con un MP3 o un WAV.'); } },
  tempo(v) { v = Math.round(v); if (v >= 40 && v <= 220) { S.bpm = v * K().pulso / 4; save(); reload(); } else emit(); },
  key(k) { mark(); S.key = k; S.tracks.forEach((t) => { if (t.idea !== 'auxiliar') build(t); }); save(); reload(); },
  amount: (v) => change((t) => { t.amount = v; if (t.idea === 'auxiliar') t.idea = 'normal'; }),
  split: (v) => change((t) => { t.split = v; const tk = takes.get(t.take); if (tk) { const r = analyzeTake(t, tk); if (r.notes.length) { t.raw = { ...r, bpm: t.raw.bpm }; lyric(t); } } if (t.idea === 'auxiliar') t.idea = 'normal'; }),
  tone(k, v) { const t = T(); mark(); t.tone[k] = v; save(); if (playing) { stop(); play(); } else hear(t, t.notes[Math.max(0, sel)] || { midi: C().centro, vel: .8, dur: 1.5 }); paint(); },
  octave: (d) => change((t) => { t.oct += d; t.notes.forEach((q) => { q.midi += d; }); if (t.sound === 'real') t.sound = 'inst'; }, false),
  sound(o) { if (o !== 'inst' && T().raw.bpm !== S.bpm) { say('Tu grabación está a ' + seVe(T().raw.bpm) + ' de tempo. Vuelve a ese tempo para oírla.'); return; } change((t) => { t.sound = o; }, false); play(); },
  idea(d) { change((t) => { t.idea = d; if (t.sound === 'real') t.sound = 'inst'; }); play(); },
  undo: () => { const u = undo.pop(); if (!u || rec) return; if (playing) stop(); S = u.S; sel = u.sel; ui.step = made() ? 'arregla' : 'canta'; save(); paint(); },
  add: () => { if (rec) return; mark(); const used = S.tracks.map((t) => t.inst); S.tracks.push(blank(Object.keys(I).find((k) => !used.includes(k)) || 'saxo')); S.cur = S.tracks.length - 1; sel = -1; from = 0; ui.step = 'canta'; save(); if (playing) stop(); paint(); say('¿Qué instrumento quieres? Elígelo abajo y luego ' + (src === 'boca' ? 'cántalo.' : 'tócalo.')); },
  track(i, a) { if (rec) return; const t = S.tracks[i]; if (a === 'mute' || a === 'solo') { t[a] = !t[a]; levels(); } else if (a === 'del') { mark(); if (playing) stop(); S.tracks.splice(i, 1); if (!S.tracks.length) S.tracks.push(blank('saxo')); S.cur = Math.min(S.cur > i ? S.cur - 1 : S.cur, S.tracks.length - 1); sel = -1; } else { S.cur = i; sel = -1; } ui.step = made() ? 'arregla' : 'canta'; save(); paint(); },
  volume(i, v) { S.tracks[i].vol = v; levels(); save(); emit(); },
  toggle(k) { ui[k] = !ui[k]; emit(); },
  section(k) { ui.sec = k; ui.at = Math.min(part().bars - 1, HOME.free(ui.lane, k)); hint(); }, lane(k) { ui.lane = k; ui.at = part() ? Math.min(part().bars - 1, HOME.free(k, ui.sec)) : 0; emit(); },
  back() { if (rec) finish(); stop(); HOME.close(); },
  bring() {
      if (rec) return; const p = part(), n = HOME.voz(p.key); if (!n.length) return; if (playing) stop(); mark(); const t = T().notes.length && !T().demo ? blank(T().inst) : T(); if (t !== T()) { S.tracks.push(t); S.cur = S.tracks.length - 1; }
      delete t.demo; t.take = null; t.sound = 'inst'; t.idea = 'normal'; t.amount = 100; const spb = 60 / S.bpm;
      t.raw = { bpm: S.bpm, poly: true, trace: [], frameTime: .01, src: 'voz', notes: n.map((q) => ({ start: (q.bar * K().n + q.beat) * spb, dur: Math.max(.1, q.duration * spb * .96), pitch: q.midi, vel: .8, syllable: q.syllable || '' })).sort((a, b) => a.start - b.start) }; t.lyr = null; ui.step = 'arregla';
      const m = n.map((q) => q.midi).sort((a, b) => a - b)[n.length >> 1]; t.oct = 12 * Math.round((I[t.inst].centro - m) / 12); findKey(); build(t); sel = -1; save(); paint(); say('Aquí está la melodía de ' + p.label + ', tocada con ' + I[t.inst].art + '. La original sigue igual.'); play();
  },
  canvas(el) { canvas = el; if (el) paint(); },
  redraw: () => draw(),
  // Las notas se agarran: arriba o abajo cambia la nota, a los lados el tiempo, y del final se alarga.
  down(e) {
    if (!maps.length && view !== 'scene') return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, h = rec || view === 'scene' ? null : near(x, y), q = h && T().notes[h[4]];
    canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, f: from, m: false };
    if (!q) return; const m = mapAt(y); sel = h[4]; Object.assign(drag, { q, was: { ...q }, end: h[2] > 34 && x > h[0] + h[2] - 13, db: m.beat(x) - q.beat, dy: y - m.y(q.midi), midi: q.midi });
    paint(); if (!playing) hear(T(), q);
  },
  move(e) {
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (!drag) { if (view !== 'scene') { const h = near(x, y); canvas.style.cursor = !h ? 'default' : h[2] > 34 && x > h[0] + h[2] - 13 ? 'ew-resize' : 'grab'; } return; }
    if (!drag.m && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    const { q } = drag; if (!drag.m) { drag.m = true; if (q) { undo.push(clone({ S, sel })); if (undo.length > 40) undo.shift(); if (!voiceOf(T())) T().sound = 'inst'; } }
    if (!q) { if (!playing && !rec && view !== 'scene') { from = Math.max(0, Math.min(Math.max(0, len() - hoja()), Math.round((drag.f - (e.clientX - drag.x) / canvas.clientWidth * hoja()) / K().n) * K().n)); draw(); } return; }
    const m = mapAt(y), at = Math.round((m.beat(x) - (drag.end ? 0 : drag.db)) * 4) / 4;
    if (drag.end) q.dur = Math.max(.25, at - q.beat);
    else { q.beat = Math.max(0, at); q.midi = m.midi(y - drag.dy); q.cents = 0; if (q.midi !== drag.midi) { drag.midi = q.midi; if (!playing) hear(T(), { ...q, dur: .4 }); } }
    draw();
  },
  up() { const g = drag; drag = null; if (!g || rec) return; if (g.m && g.q) { T().notes.sort((a, c) => a.beat - c.beat); sel = T().notes.indexOf(g.q); save(); if (playing) stop(); paint(); } else if (!g.q && !g.m) { sel = -1; paint(); } },
  // Doble clic en un espacio vacío: nota nueva.
  add_note(e) {
    if (rec || view === 'scene') return; const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; if (near(x, y)) return;
    const m = mapAt(y), beat = Math.floor(m.beat(x) * 4) / 4; if (beat < 0 || m.beat(x) > m.last) return;
    mark(); const t = T(); if (t.demo) { t.notes = []; t.raw = null; delete t.demo; } const q = { beat, dur: C().golpes ? .25 : 1, midi: m.midi(y), cents: 0, vel: .8 };
    t.notes.push(q); t.notes.sort((a, c) => a.beat - c.beat); if (!voiceOf(t)) t.sound = 'inst'; sel = t.notes.indexOf(q); save(); if (playing) stop(); paint(); hear(t, q);
  },
  keys: (e) => { const n = T().notes.length; if (!n || rec) return; const k = { ArrowUp: 'up', ArrowDown: 'down', Delete: 'del', Backspace: 'del' }[e.key]; if (k && sel >= 0) { e.preventDefault(); edit(k); } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); sel = Math.max(0, Math.min(n - 1, sel + (e.key === 'ArrowRight' ? 1 : -1))); from = Math.floor(T().notes[sel].beat / 32) * 32; paint(); } }
};
addEventListener('keydown', (e) => { if (e.code === 'Space' && !/INPUT|SELECT|BUTTON|TEXTAREA|A/.test(e.target.tagName)) { e.preventDefault(); rec ? finish() : play(); } });
// Sin teclado MIDI a la mano: las teclas A a K del computador son las teclas blancas.
const KEYS = 'awsedftgyhujk', kb = (e, on) => { if (src !== 'midi' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !/range|checkbox/.test(e.target.type)) return; const i = KEYS.indexOf(e.key.toLowerCase()); if (i >= 0 && e.key.length === 1) onMidi({ data: [on ? 144 : 128, (T().inst === 'bajo' ? 36 : 60) + i, on ? 96 : 0] }); };
addEventListener('keydown', (e) => kb(e, true)); addEventListener('keyup', (e) => kb(e, false));

if (fresh) { findKey(); build(T()); } ui.step = made() ? 'arregla' : 'canta';
if (!(HOME && T().lane)) say(T().demo ? 'Elige un instrumento, pulsa Grabar y cántalo. Mientras tanto, escucha el ejemplo.' : '¿Seguimos? Pulsa Grabar para cantar otra idea.');
if (HOME) {
  addEventListener('message', (e) => { if (e.origin !== location.origin || !e.data) return; if (e.data.cantalo === 'abrir') enter(); if (e.data.cantalo === 'cerrar' && playing) stop(); });
  S.bpm = song.bpm; studio(); sampleFn = { json: HOME.ai }; ui.helper = true; goLane(HOME.want());
}
if (window.claude && window.claude.use) window.claude.use('sample').then((f) => { if (f) { sampleFn = f; ui.helper = true; emit(); } }, () => {});

// En el atril la pantalla no se apaga mientras Cántalo esté abierto.
const awake = () => { try { if (navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').catch(() => {}); } catch (_) {} };
addEventListener('pointerdown', awake, { once: true }); document.addEventListener('visibilitychange', awake);

// ---------- lo que lee la pantalla ----------
export const store = { subscribe: (f) => { subs.add(f); return () => subs.delete(f); }, snapshot: () => version };
export const read = () => ({ S, ui, t: T(), c: C(), view, src, sel, dev, rec: !!rec, playing: !!playing, inHome: !!HOME, song, lanes, section: song ? part() : null, inLane: inLane(), hasTake: takes.has(T().take), hasVoice: !!voiceOf(T()), can: HOME ? can() : null, letterName: letterName(T()), lyrics: text(T().notes), canUndo: !!undo.length, length: len() });
export { I as INSTRUMENTS, V as VISUAL, ICON, IDEAS };
