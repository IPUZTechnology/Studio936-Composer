// El motor de la sala: arma los canales, los hace sonar con la mezcla y saca el máster. Lo que se oye y lo que se descarga salen de la misma mesa.
import { useSyncExternalStore } from 'react';
import { asStudio, boost, firstMix, gainOf, leadOf, settle, trimOf } from './mezcla.mjs';
const W = window, KEY = 's936_produccion_v1', SLOW = 8000, BARS = 260, TAIL = 2, X = () => W.Studio936Exportar, ctx = () => W.__studio936AudioCtx, lin = (d) => Math.pow(10, d / 20);
let ver = 0; const subs = new Set(), tell = () => { ver++; subs.forEach((f) => f()); };
export const useMotor = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => ver);

// ── El trabajador ──
let worker = null, turn = 0; const asks = new Map();
function ask(msg, give, part) {
  if (!worker) { worker = new Worker('js/master-trabajo.js?v=1'); worker.onmessage = ({ data }) => { const a = asks.get(data.id); if (!a) return; if (data.part != null) return a.part?.(data.part); asks.delete(data.id); data.bad ? a.no(new Error(data.bad)) : a.ok(data.r); }; worker.onerror = () => { asks.forEach((a) => a.no(new Error('trabajador'))); asks.clear(); worker = null; }; }
  return new Promise((ok, no) => { const id = ++turn; asks.set(id, { ok, no, part }); worker.postMessage({ ...msg, id }, give || []); });
}
const copy = (b) => Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i).slice());

// ── La sala ── Un eco de cuarto hecho siempre igual, para que el máster suene como la mezcla.
const rooms = new Map();
function room(rate) {
  if (rooms.has(rate)) return rooms.get(rate); const n = Math.round(rate * 1.7), b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: rate }); let s = 936; const r = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1;
  for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); let y = 0; for (let i = Math.round(rate * .014); i < n; i++) { const t = i / rate, a = .75 * Math.exp(-t * 2.2) + .08; y += (r() - y) * a; x[i] = y * Math.exp(-t * 4); } }
  rooms.set(rate, b); return b;
}
const curve = (data) => { const b = new AudioBuffer({ length: data.length, numberOfChannels: 1, sampleRate: SLOW }); b.copyToChannel(data, 0); return b; };
// La mesa: por cada canal, tono → volumen parejo → espacio para la voz → volumen → cerca o lejos → lado. Sirve en vivo y para armar el archivo.
function desk(c, list, out, live) {
  const wet = c.createConvolver(), cut = c.createBiquadFilter(); cut.type = 'highpass'; cut.frequency.value = 260; wet.buffer = room(c.sampleRate); cut.connect(wet); wet.connect(out); let playing = [];
  const put = (p, v) => { if (live) p.setTargetAtTime(v, c.currentTime, .025); else p.value = v; };
  const lines = list.map((t) => {
    const f = [['lowshelf', 130], ['peaking', 1100], ['highshelf', 5200]].map(([type, hz]) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = type === 'peaking' ? .7 : 1; return n; }), g = (v = 1) => { const n = c.createGain(); n.gain.value = v; return n; };
    const even = g(), force = g(0), room1 = c.createBiquadFilter(), give = g(0), hole = g(), holeBy = g(0), vol = g(0), dry = g(), air = c.createBiquadFilter(), pan = c.createStereoPanner(), send = g(0); room1.type = 'peaking'; room1.frequency.value = 2400; room1.Q.value = .6; try { room1.gain.automationRate = 'k-rate'; } catch (_) {} /* muestra por muestra saldría cinco veces más lento */ air.type = 'lowpass'; air.frequency.value = 20000; air.Q.value = .5;
    f[0].connect(f[1]); f[1].connect(f[2]); f[2].connect(even); even.connect(room1); room1.connect(hole); hole.connect(vol); vol.connect(air); air.connect(pan); pan.connect(dry); dry.connect(out); pan.connect(send); send.connect(cut); force.connect(even.gain); give.connect(room1.gain); holeBy.connect(hole.gain);
    let ear = null; if (live) { ear = c.createAnalyser(); ear.fftSize = 1024; vol.connect(ear); } return { t, f, force, give, holeBy, vol, dry, air, pan, send, ear, into: f[0] };
  });
  return {
    lines,
    set(st, solo) { const lead = leadOf(list), lk = lead && st.tracks[lead.id], heard = (id) => !st.tracks[id].mute && (!solo || solo === id), duck = st.open && lead && heard(lead.id) && lk.vol > 3;
      lines.forEach((l) => { const k = st.tracks[l.t.id], d = k.d; k.eq.forEach((v, i) => put(l.f[i].gain, boost(v))); put(l.force.gain, k.force / 100); put(l.vol.gain, heard(l.t.id) ? gainOf(k.vol) * trimOf(l.t.lufs) : 0); put(l.pan.pan, k.p); put(l.dry.gain, 1 - d * .42); put(l.send.gain, .02 + Math.pow(d, 1.3) * .5); put(l.air.frequency, 20000 * Math.pow(.32, d)); const on = duck && l.t !== lead ? 1 : 0; put(l.give.gain, on * -3.5); put(l.holeBy.gain, on * -.13); }); },
    start(at, from) { const lead = leadOf(list), src = (buffer, to) => { if (!buffer || from >= buffer.duration) return; const s = c.createBufferSource(); s.buffer = buffer; to.forEach((n) => s.connect(n)); s.start(at, from); playing.push(s); }; lines.forEach((l) => { src(l.t.buffer, [l.into]); src(l.t.even, [l.force]); }); if (lead) src(lead.sings, lines.filter((l) => l.t !== lead).flatMap((l) => [l.give, l.holeBy])); },
    stop() { playing.forEach((s) => { try { s.stop(); } catch (_) {} s.disconnect(); }); playing = []; }, off() { this.stop(); try { wet.disconnect(); lines.forEach((l) => l.dry.disconnect()); } catch (_) {} }
  };
}

// ── Lo que se ve ──
export const M = {
  phase: '', part: 0, what: '', bad: '', notes: [], song: null, st: null, solo: null, sel: null, step: 'mezclar', playing: false, pos: 0, past: [], ear: 'master', where: 'sala', mix: null, out: null, ref: null, making: 0, gone: false
};
let job = null, table = null, exit = null, base = 0, print = '', keep = 0, wait = 0, mixPrint = '', lab = null, saveAt = 0;
const songPrint = () => { try { const { produccion, updated, savedAt, ...p } = W.Studio936AppBridge.getProjectSnapshot(); return JSON.stringify(p); } catch (_) { return Math.random() + ''; } };
const save = () => { clearTimeout(saveAt); saveAt = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(M.st)); } catch (_) {} }, 150); };
const saveNow = () => { if (!M.st) return; clearTimeout(saveAt); try { localStorage.setItem(KEY, JSON.stringify(M.st)); } catch (_) {} };
export const dur = () => M.song?.len || 0;
const BAD = { vacia: 'La canción todavía no tiene acordes ni partes. Compón algo y vuelve.', muda: 'No hay nada sonando: revisa que no esté todo apagado en los canales.' };

export async function enter() {
  M.gone = false; clearTimeout(keep); W.Studio936SuiteProChart?.stopChartRhythmConsole?.({}); W.Studio936AppBridge?.stopPlayback?.(); W.Studio936Library?.hush?.(); try { await ctx()?.resume(); } catch (_) {}
  const now = songPrint(); if (M.song && now === print) { M.step = 'mezclar'; tell(); return; }
  drop(); const me = job = {}; Object.assign(M, { phase: 'arma', part: 0, what: 'Preparando los sonidos', bad: '', step: 'mezclar' }); tell(); await new Promise((r) => setTimeout(r, 40));
  try {
    let last = 0; const s = await X().stems(me, (f, name) => { M.part = f * .9; M.what = name; if (performance.now() - last > 90) { last = performance.now(); tell(); } }); if (job !== me) return;
    for (let i = 0; i < s.tracks.length; i++) { const t = s.tracks[i]; M.part = .9 + .1 * i / s.tracks.length; M.what = 'Midiendo ' + t.name; tell(); const x = copy(t.buffer), r = await ask({ op: 'canal', chans: x, rate: t.buffer.sampleRate, voice: leadOf([t]) === t }, x.map((c) => c.buffer)); if (job !== me) return; t.lufs = r.lufs > -69 ? r.lufs : -20; t.even = curve(r.even); if (r.sings) t.sings = curve(r.sings); }
    let had = null; try { had = JSON.parse(localStorage.getItem(KEY)); } catch (_) {} const old = !!had?.tracks;
    s.len = Math.max(...s.tracks.map((t) => t.buffer.duration)); M.song = s; print = now; M.st = settle(had, s.tracks); M.past = old ? [] : [{ ...M.st, open: false, tracks: asStudio(s.tracks) }]; M.fresh = !old; M.sel = (leadOf(s.tracks) || s.tracks[0]).id; M.notes = s.notes; M.pos = 0; M.phase = 'lista'; wire(); save();
  } catch (e) { if (job !== me || e.message === 'cancelado') return; console.warn('[Producción]', e); M.phase = 'mal'; M.bad = BAD[e.message] || 'No pude preparar los canales. Puede que falte memoria en este equipo: cierra otras pestañas y prueba otra vez.'; }
  tell();
}
function wire() { const c = ctx(); exit = c.createGain(); exit.gain.value = .6; const guard = c.createDynamicsCompressor(); guard.threshold.value = -3; guard.knee.value = 0; guard.ratio.value = 20; guard.attack.value = .002; guard.release.value = .12; exit.connect(guard); guard.connect(c.destination); table = desk(c, M.song.tracks, exit, true); table.set(M.st, M.solo); }
function drop() { if (job) { job.off = true; job.stop?.(); } job = null; halt(); table?.off(); exit?.disconnect(); lab?.off(); table = exit = lab = null; Object.assign(M, { song: null, st: null, solo: null, mix: null, out: null, ref: null, making: 0, ear: 'master', past: [], phase: '' }); mixPrint = print = ''; }
export function leave() { saveNow(); halt(); M.gone = true; M.making = 0; wait++; if (M.phase !== 'lista') drop(); else keep = setTimeout(drop, 180000); tell(); } // los canales esperan tres minutos por si se vuelve; después se suelta la memoria

// ── Mover la mezcla ── mark: guarda antes un punto para «Deshacer».
let marked = ''; export const mark = (what = '') => { if (what && what === marked) return; marked = what; M.past = [...M.past.slice(-49), M.st]; }; export const done = () => { marked = ''; };
export function change(patch) { M.st = { ...M.st, ...patch }; table?.set(M.st, M.solo); save(); tell(); }
export const move = (id, o) => change({ tracks: { ...M.st.tracks, [id]: { ...M.st.tracks[id], ...o } } });
export function undo() { if (!M.past.length) return; M.st = M.past[M.past.length - 1]; M.past = M.past.slice(0, -1); marked = ''; table?.set(M.st, M.solo); save(); if (M.step === 'masterizar') make(); tell(); }
export function magic() { mark(); M.fresh = false; change({ tracks: firstMix(M.song.tracks), open: true }); }
export function setSolo(id) { M.solo = M.solo === id ? null : id; table?.set(M.st, M.solo); tell(); }
export const pick = (id) => { if (M.sel !== id) { M.sel = id; tell(); } };

// ── Sonar ──
const lead = .06; let ends = 0;
export function now() { return M.playing ? Math.min(dur(), Math.max(0, ctx().currentTime - base)) : M.pos; }
export function halt() { if (!M.playing) return; M.pos = now(); M.playing = false; clearInterval(ends); table?.stop(); lab?.stop(); tell(); }
export async function play(from) {
  if (M.phase !== 'lista') return; const c = ctx(); if (M.playing) halt(); let at = from ?? M.pos; if (at >= dur() - .05) at = 0; if (c.state !== 'running') await c.resume().catch(() => {}); if (M.gone) return; const t = c.currentTime + lead; base = t - at;
  if (M.step === 'masterizar') { if (!lab) return; lab.start(t, at); } else { table.stop(); table.start(t, at); } M.playing = true; M.pos = at; clearInterval(ends); ends = setInterval(() => { if (now() >= dur() - .02) { halt(); M.pos = 0; tell(); } }, 120); tell();
}
export const toggle = () => (M.playing ? halt() : play()); export function seek(t) { t = Math.max(0, Math.min(dur() - .1, t)); if (M.playing) play(t); else { M.pos = t; tell(); } }
const tmp = new Float32Array(1024); export function level(id) { const l = M.playing && M.step === 'mezclar' && table?.lines.find((x) => x.t.id === id); if (!l) return 0; l.ear.getFloatTimeDomainData(tmp); let s = 0; for (const v of tmp) s += v * v; return Math.max(0, Math.min(1, (10 * Math.log10(s / 1024 + 1e-9) + 48) / 40)); }

// ── Masterizar ──
async function mixdown() {
  const c = ctx(), rate = c.sampleRate, off = new OfflineAudioContext(2, Math.ceil((dur() + TAIL) * rate), rate), d = desk(off, M.song.tracks, off.destination, false); d.set(M.st, null); d.start(0, 0); return off.startRendering();
}
export async function go(step) { if (step === M.step || M.phase !== 'lista') return; const was = M.playing, at = now(); halt(); M.pos = at; M.step = step; M.solo = null; table.set(M.st, null); tell(); if (step === 'masterizar') { await make(); if (was && M.step === step && !M.gone) play(at); } }
export async function make() {
  const me = ++wait; M.making = .02; M.bad = ''; tell(); await new Promise((r) => setTimeout(r, 30)); if (me !== wait) return;
  try {
    const want = JSON.stringify([M.st.tracks, M.st.open]); if (!M.mix || want !== mixPrint) { const b = await mixdown(); if (me !== wait) return; const x = copy(b), r = await ask({ op: 'mide', chans: x, rate: b.sampleRate, bars: BARS }, x.map((y) => y.buffer)); if (me !== wait) return; M.mix = { ...r, buffer: b }; mixPrint = want; }
    M.making = .2; tell(); const b = M.mix.buffer, x = copy(b), r = await ask({ op: 'master', chans: x, rate: b.sampleRate, bars: BARS, how: { style: M.st.style, much: M.st.much / 100 } }, x.map((y) => y.buffer), (p) => { if (me === wait) { M.making = .2 + p * .8; tell(); } }); if (me !== wait) return; if (!r) throw new Error('muda');
    const { chans, ...rest } = r, o = ctx().createBuffer(2, chans[0].length, b.sampleRate); chans.forEach((y, i) => o.copyToChannel(y, i)); M.out = { ...rest, buffer: o }; M.making = 0; booth();
  } catch (e) { if (me !== wait) return; console.warn('[Producción]', e); M.making = 0; M.bad = e.message === 'muda' ? 'La mezcla está en silencio: vuelve a Mezclar y prende algún canal.' : 'No pude masterizar. Puede que falte memoria: cierra otras pestañas y prueba otra vez.'; }
  tell();
}
// Las tres versiones suenan a la vez y solo se abre una: así el cambio es al instante. Todas al mismo volumen.
const PLACES = { sala: [], fono: [['lowshelf', 90, -2], ['peaking', 3000, 3, .8], ['highshelf', 9000, 2]], carro: [['highpass', 45, 0], ['peaking', 95, 7, .9], ['peaking', 420, -3, .7], ['highshelf', 6000, -5]], cel: [['highpass', 420, 0], ['highpass', 380, 0], ['peaking', 2600, 6, .8], ['lowpass', 9500, 0]] };
function booth() {
  const c = ctx(), was = M.playing, at = now(); halt(); lab?.off(); const out = c.createGain(), all = { mezcla: M.mix, master: M.out, ref: M.ref }, gains = {}, end = c.createGain(); let list = [], chain = [], refAt = 0;
  const same = Math.min(1, ...Object.values(all).filter(Boolean).map((v) => .97 / lin(v.peak + M.out.lufs - v.lufs))); for (const [k, v] of Object.entries(all)) if (v) { gains[k] = c.createGain(); gains[k].gain.value = 0; gains[k].connect(out); } end.connect(c.destination);
  const ear = () => { for (const [k, g] of Object.entries(gains)) g.gain.setTargetAtTime(k === M.ear ? same * lin(M.out.lufs - all[k].lufs) : 0, c.currentTime, .012); }, stop = () => { list.forEach((s) => { try { s.stop(); } catch (_) {} s.disconnect(); }); list = []; };
  const where = () => { try { out.disconnect(); } catch (_) {} chain.forEach((n) => n.disconnect()); let n = out; chain = PLACES[M.where].map(([type, hz, g, q]) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.gain.value = g; if (q) f.Q.value = q; return f; }); if (M.where !== 'sala') { const pad = c.createGain(); pad.gain.value = .5; if (M.where === 'cel') { pad.channelCount = 1; pad.channelCountMode = 'explicit'; } chain.unshift(pad); } chain.forEach((f) => { n.connect(f); n = f; }); n.connect(end); };
  lab = { ear, where, stop, off() { stop(); chain.forEach((n) => n.disconnect()); out.disconnect(); end.disconnect(); }, start(t, from) { stop(); for (const k of Object.keys(gains)) { const s = c.createBufferSource(), b = all[k].buffer; s.buffer = b; if (k === 'ref') s.loop = true; s.connect(gains[k]); s.start(t, k === 'ref' ? (b.duration * .3 + from) % b.duration : Math.min(from, b.duration)); list.push(s); } } }; ear(); where(); if (was) play(at);
}
export function hear(k) { M.ear = k; lab?.ear(); tell(); } export function put(k) { M.where = k; lab?.where(); tell(); }
export async function bring(file) {
  M.bad = ''; M.reading = true; tell(); try { if (file.size > 3e8) throw new Error('grande'); const b = await ctx().decodeAudioData(await file.arrayBuffer()); const x = copy(b).slice(0, 2), r = await ask({ op: 'mide', chans: x, rate: b.sampleRate, bars: 10 }, x.map((y) => y.buffer)); if (!M.song || M.gone) return; if (!(r.lufs > -69)) throw new Error('muda'); M.ref = { ...r, buffer: b, name: file.name.replace(/\.\w+$/, '') }; M.ear = 'ref'; if (M.out) booth(); }
  catch (e) { M.bad = 'No pude leer ese archivo. Prueba con un MP3, un WAV o un M4A.'; } finally { M.reading = false; tell(); }
}
// El mismo archivo que se descarga, camino a la revisión del estudio.
export const master = () => { const o = M.out; return o && { title: M.song.title, blob: new Blob([X().wav([o.buffer.getChannelData(0), o.buffer.getChannelData(1)], o.buffer.sampleRate)], { type: 'audio/wav' }) }; };
export function download() { const o = M.out; if (!o) return; const name = X().fileName(M.song.title) + ' - máster.wav', url = URL.createObjectURL(new Blob([X().wav([o.buffer.getChannelData(0), o.buffer.getChannelData(1)], o.buffer.sampleRate)], { type: 'audio/wav' })), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); M.saved = name; tell(); setTimeout(() => { if (M.saved === name) { M.saved = ''; tell(); } }, 6000); }
