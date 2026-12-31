// El motor del Estudio: arma los canales, los limpia, los hace sonar con la mezcla y saca el máster. Lo que se oye y lo que se descarga salen de la misma mesa.
import { useSyncExternalStore } from 'react';
import { asStudio, boost, cleanFix, family, firstMix, gainOf, heardIn, leadOf, moveIn, partIds, printOf, settle, TONES, trimOf } from './mezcla.mjs';
import { needs, suggest } from './preparar.mjs';
import * as Pro from './pro.js';
const W = window, KEY = 's936_produccion_v1', SLOW = 8000, BARS = 260, X = () => W.Studio936Exportar, ctx = () => W.__studio936AudioCtx, lin = (d) => Math.pow(10, d / 20);
let ver = 0; const subs = new Set(), tell = () => { ver++; subs.forEach((f) => f()); };
export const useMotor = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => ver);

// ── Los trabajadores ── Uno mide y masteriza; el otro limpia y afina.
function crew(url) {
  let worker = null, turn = 0; const asks = new Map(), quit = (why) => { worker?.terminate(); worker = null; const l = [...asks.values()]; asks.clear(); l.forEach((a) => a.no(new Error(why))); };
  const ask = (msg, give, part) => {
    if (!worker) { worker = new Worker(url); worker.onmessage = ({ data }) => { const a = asks.get(data.id); if (!a) return; if (data.part != null) return a.part?.(data.part); asks.delete(data.id); data.bad ? a.no(new Error(data.bad)) : a.ok(data.r); }; worker.onerror = () => quit('trabajador'); }
    return new Promise((ok, no) => { const id = ++turn; asks.set(id, { ok, no, part }); worker.postMessage({ ...msg, id }, give || []); });
  }; return { ask, quit };
}
const { ask } = crew('js/master-trabajo.js?v=1'), prep = crew('js/preparar-trabajo.js?v=1');
const copy = (b) => Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i).slice());

// ── El lugar ── Un eco hecho siempre igual, para que el máster suene como la mezcla. n: cuánto dura; pre: qué tan lejos está la pared; k: qué tan rápido se apaga; dark: cuánto brillo pierde.
const ROOMS = { cabina: { n: .45, pre: .006, k: 15, dark: 3 }, sala: { n: 1.7, pre: .014, k: 4, dark: 2.2 }, teatro: { n: 3.2, pre: .03, k: 2.1, dark: 1.5 }, iglesia: { n: 5.5, pre: .045, k: 1.15, dark: .9 } }, rooms = new Map();
const tailOf = (st) => ({ iglesia: 5, teatro: 3 }[st.place] || 2);
function room(rate, place) {
  const id = place + rate; if (rooms.has(id)) return rooms.get(id); const o = ROOMS[place], n = Math.round(rate * o.n), b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: rate }); let s = 936; const r = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1;
  for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); let y = 0; for (let i = Math.round(rate * o.pre); i < n; i++) { const t = i / rate, a = .75 * Math.exp(-t * o.dark) + .08; y += (r() - y) * a; x[i] = y * Math.exp(-t * o.k); } }
  rooms.set(id, b); return b;
}
const curve = (data) => { const b = new AudioBuffer({ length: data.length, numberOfChannels: 1, sampleRate: SLOW }); b.copyToChannel(data, 0); return b; };
// La mesa: por cada canal, tono → volumen parejo → espacio para la voz → volumen → cerca o lejos → lado. Sirve en vivo y para armar el archivo.
// Cada parte puede tener su propia mezcla: los cambios quedan programados en su instante, iguales al oír y al sacar el archivo.
function desk(c, list, out, live, song) {
  const wet = c.createConvolver(), cut = c.createBiquadFilter(); cut.type = 'highpass'; cut.frequency.value = 260; cut.connect(wet); wet.connect(out); let playing = [], origin = null, last = null, place = '';
  const lines = list.map((t) => {
    const f = TONES.map(([, type, hz, q]) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; return n; }), g = (v = 1) => { const n = c.createGain(); n.gain.value = v; return n; };
    const even = g(), force = g(0), room1 = c.createBiquadFilter(), give = g(0), hole = g(), holeBy = g(0), vol = g(0), dry = g(), air = c.createBiquadFilter(), pan = c.createStereoPanner(), send = g(0); room1.type = 'peaking'; room1.frequency.value = 2400; room1.Q.value = .6; air.type = 'lowpass'; air.frequency.value = 20000; air.Q.value = .5;
    [...f, room1, air].forEach((n) => { try { n.gain.automationRate = n.frequency.automationRate = 'k-rate'; } catch (_) {} }); // muestra por muestra saldría cinco veces más lento
    f.forEach((n, i) => n.connect(f[i + 1] || even)); even.connect(room1); room1.connect(hole); hole.connect(vol); vol.connect(air); air.connect(pan); pan.connect(dry); dry.connect(out); pan.connect(send); send.connect(cut); force.connect(even.gain); give.connect(room1.gain); holeBy.connect(hole.gain);
    let ear = null; if (live) { ear = c.createAnalyser(); ear.fftSize = 1024; vol.connect(ear); } return { t, f, force, give, holeBy, vol, dry, air, pan, send, ear, into: f[0], knobs: [...f.map((n) => n.gain), force.gain, vol.gain, pan.pan, dry.gain, send.gain, air.frequency, give.gain, holeBy.gain] };
  });
  // En qué queda cada perilla en una parte. El orden es el de knobs.
  function values(st, test, part) {
    const lead = leadOf(list), k0 = lead && heardIn(st, lead.id, part), heard = (id, k) => !k.mute && (!test || test(id)), duck = st.open && lead && heard(lead.id, k0) && k0.vol > 3;
    return lines.map((l) => { const k = heardIn(st, l.t.id, part), d = k.d, on = duck && l.t !== lead ? 1 : 0; return [...k.eq.map(boost), k.force / 100, heard(l.t.id, k) ? gainOf(k.vol) * trimOf(l.t.lufs) : 0, k.p, 1 - d * .42, .02 + Math.pow(d, 1.3) * .5, 20000 * Math.pow(.32, d), on * -3.5, on * -.13]; });
  }
  function apply(hard) {
    const [st, test] = last, own = Object.keys(st.parts).length > 0, now = c.currentTime, pos = origin == null ? 0 : Math.max(0, now - origin), at = Math.max(0, song.spans.findLastIndex((s) => s.at <= pos + .001)), here = values(st, test, own && song.ids[at]), later = own && origin != null ? song.spans.map((s, i) => (i > at ? [s.at, values(st, test, song.ids[i])] : null)).filter(Boolean) : [];
    if (place !== st.place) { place = st.place; wet.buffer = room(c.sampleRate, place); }
    lines.forEach((l, i) => l.knobs.forEach((p, j) => { let v = here[i][j]; if (live) { p.cancelScheduledValues(now); hard ? p.setValueAtTime(v, now) : p.setTargetAtTime(v, now, .025); } else p.setValueAtTime(v, 0); for (const [t, all] of later) if (all[i][j] !== v) { v = all[i][j]; p.setTargetAtTime(v, origin + t, .03); } }));
  }
  return {
    lines, set(st, test) { last = [st, test]; if (live || origin != null) apply(false); },
    start(at, from) { origin = at - from; apply(true); const lead = leadOf(list), src = (buffer, to) => { if (!buffer || from >= buffer.duration) return; const s = c.createBufferSource(); s.buffer = buffer; to.forEach((n) => s.connect(n)); s.start(at, from); playing.push(s); }; lines.forEach((l) => { src(l.t.buffer, [l.into]); src(l.t.even, [l.force]); }); if (lead) src(lead.sings, lines.filter((l) => l.t !== lead).flatMap((l) => [l.give, l.holeBy])); },
    stop() { origin = null; playing.forEach((s) => { try { s.stop(); } catch (_) {} s.disconnect(); }); playing = []; }, off() { this.stop(); try { wet.disconnect(); lines.forEach((l) => l.dry.disconnect()); } catch (_) {} }
  };
}

// ── Lo que se ve ──
export const M = {
  phase: '', part: 0, what: '', bad: '', notes: [], song: null, st: null, solo: null, sel: null, step: 'mezclar', piece: '', side: 'despues', band: false, blind: null, pro: null, playing: false, pos: 0, past: [], ear: 'master', where: 'sala', mix: null, out: null, ref: null, making: 0, gone: false, out3: { inst: true, acap: false, corta: false }, pack: null
};
let job = null, table = null, exit = null, base = 0, print = '', keep = 0, wait = 0, mixPrint = '', outPrint = '', lab = null, saveAt = 0, row = Promise.resolve();
const songPrint = () => { try { const { produccion, updated, savedAt, ...p } = W.Studio936AppBridge.getProjectSnapshot(); return JSON.stringify(p); } catch (_) { return Math.random() + ''; } };
const save = () => { clearTimeout(saveAt); saveAt = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(M.st)); } catch (_) {} }, 150); };
const saveNow = () => { if (!M.st) return; clearTimeout(saveAt); try { localStorage.setItem(KEY, JSON.stringify(M.st)); } catch (_) {} };
export const dur = () => M.song?.len || 0;
const BAD = { vacia: 'La canción todavía no tiene acordes ni partes. Compón algo y vuelve.', muda: 'No hay nada sonando: revisa que no esté todo apagado en los canales.' };

const first = () => (M.st.step ? M.st.step : lanes().length ? 'preparar' : 'mezclar');
export const lanes = () => (M.song ? M.song.tracks.filter((t) => t.lane) : []);
const track = (id) => M.song?.tracks.find((t) => t.id === id);
const measure = async (t, buffer) => { const x = copy(buffer), r = await ask({ op: 'canal', chans: x, rate: buffer.sampleRate, voice: leadOf([t]) === t }, x.map((c) => c.buffer)); return { buffer, lufs: r.lufs > -69 ? r.lufs : -20, even: curve(r.even), sings: r.sings && curve(r.sings) }; };
export async function enter() {
  M.gone = false; clearTimeout(keep); W.Studio936SuiteProChart?.stopChartRhythmConsole?.({}); W.Studio936AppBridge?.stopPlayback?.(); W.Studio936Library?.hush?.(); try { await ctx()?.resume(); } catch (_) {}
  const now = songPrint(); if (M.song && now === print) { tell(); if (final4()) make(); return; }
  drop(); const me = job = {}; Object.assign(M, { phase: 'arma', part: 0, what: 'Preparando los sonidos', bad: '', piece: '' }); tell(); await new Promise((r) => setTimeout(r, 40));
  try {
    let last = 0; const s = await X().stems(me, (f, name) => { M.part = f * .85; M.what = name; if (performance.now() - last > 90) { last = performance.now(); tell(); } }); if (job !== me) return; let had = null; try { had = JSON.parse(localStorage.getItem(KEY)); } catch (_) {}
    for (let i = 0; i < s.tracks.length; i++) { const t = s.tracks[i]; M.part = .85 + .1 * i / s.tracks.length; M.what = 'Midiendo ' + t.name; tell(); t.base = await measure(t, t.buffer); if (job !== me) return; t.have = ''; wear(t, t.base); }
    const old = !!had?.tracks; s.ids = partIds(s.spans); s.len = Math.max(...s.tracks.map((t) => t.buffer.duration)); M.song = s; print = now; M.st = settle(had, s.tracks, s.ids); M.past = old ? [] : [{ ...M.st, open: false, tracks: asStudio(s.tracks) }]; M.fresh = !old; M.sel = (leadOf(s.tracks) || s.tracks[0]).id; M.notes = s.notes; M.pos = 0;
    const fixed = lanes().filter((t) => M.st.fix[t.id]?.on), hearing = (t) => { row = row.then(() => hearLane(t, me)); }; if (fixed.length) { M.what = 'Arreglando las grabaciones'; M.part = .95; tell(); } fixed.forEach(hearing); fixed.forEach((t) => refit(t, -1)); lanes().forEach(hearing); await settled(); if (job !== me) return;
    M.step = first(); if (M.step === 'preparar') M.sel = (leadOf(lanes()) || lanes()[0] || { id: 'banda' }).id; M.phase = 'lista'; wire(); save(); tell(); if (final4()) make(); return;
  } catch (e) { if (job !== me || e.message === 'cancelado') return; console.warn('[Estudio]', e); M.phase = 'mal'; M.bad = BAD[e.message] || 'No pude preparar los canales. Puede que falte memoria en este equipo: cierra otras pestañas y prueba otra vez.'; }
  tell();
}
const final4 = () => M.step === 'masterizar' || M.step === 'entregar';

// ── Preparar ── La grabación (dry) nunca se toca: de ella sale otra, limpia y afinada, y esa es la que pasa por los pedales y la mezcla.
function wear(t, w) { t.buffer = w.buffer; t.lufs = w.lufs; t.even = w.even; t.sings = w.sings; if (M.playing && !final4()) play(now()); }
async function hearLane(t, me) {
  if (job !== me || t.found) return; try {
    const voice = family(t.sound, t.id) === 'voz', head = leadOf(M.song.tracks), x = copy(t.dry), key = document.getElementById('s936KeySelect'), at = key?.selectedIndex ?? -1, lead = voice && head !== t ? head.dry.getChannelData(0).slice() : null;
    t.found = await prep.ask({ op: 'oye', unit: t.id, channels: x, rate: t.dry.sampleRate, kind: voice ? 'voz' : family(t.sound, t.id) === 'bateria' || family(t.sound, t.id) === 'perc' ? 'bateria' : 'otro', tune: M.song.tune || [], key: at >= 0 ? { root: at, minor: /m$/.test(key.selectedOptions[0].textContent) } : null, spans: M.song.spans, lead }, [...x, ...(lead ? [lead] : [])].map((c) => c.buffer));
  } catch (e) { if (job !== me) return; console.warn('[Estudio]', t.name, e); t.found = { bad: true }; } tell();
}
const fixWant = (t) => { const f = M.st.fix[t.id]; return f?.on ? JSON.stringify(f) : ''; };
function refit(t, wait = 0) {
  clearTimeout(t.timer); t.timer = 0; const want = fixWant(t); if (want === t.have) { t.doing = 0; return; } if (!want || t.done?.want === want) { t.have = want; t.doing = 0; wear(t, want ? t.done : t.base); return; }
  t.doing = t.doing || .02; if (wait < 0) { row = row.then(() => mend(t, job)); return; } t.timer = setTimeout(() => { t.timer = 0; row = row.then(() => mend(t, job)); }, wait);
}
async function mend(t, me) {
  const want = fixWant(t); if (job !== me) return; if (!want || want === t.have) { if (!t.timer) t.doing = 0; return tell(); }
  try {
    if (t.found?.bad) throw new Error('sin oír'); const f = M.st.fix[t.id], how = Object.fromEntries(['noise', 'hum', 'air', 'ess', 'tune', 'time'].map((k) => [k, f[k] / 100])), rate = t.dry.sampleRate;
    const chans = await prep.ask({ op: 'arregla', unit: t.id, how: { ...how, voice: f.voice, choir: f.choir } }, [], (p) => { t.doing = .02 + p * .85; tell(); }); if (job !== me) return;
    let b; if (t.pass) b = await t.pass(chans, rate); else { b = ctx().createBuffer(chans.length, chans[0].length, rate); chans.forEach((x, i) => b.copyToChannel(x, i)); } const w = await measure(t, b); if (job !== me) return; t.done = { ...w, want }; if (fixWant(t) === want) { t.have = want; wear(t, t.done); }
  } catch (e) { if (job !== me) return; console.warn('[Estudio]', t.name, e); if (fixWant(t) === want) { t.have = want; wear(t, t.base); } M.bad = 'No pude arreglar «' + t.name + '». Suena como la grabaste.'; }
  if (fixWant(t) === t.have) t.doing = 0; tell();
}
const settled = async () => { const me = job; while (job === me && M.song && lanes().some((t) => t.doing)) await new Promise((r) => setTimeout(r, 80)); };
export const fixOf = (t) => (M.st.fix[t.id] ? M.st.fix[t.id] : suggest(t.found && !t.found.bad ? t.found : null));
export function setFix(id, o, wait = 350) { const t = track(id), was = fixOf(t); change({ fix: { ...M.st.fix, [id]: cleanFix({ ...was, on: true, ...o }) } }); M.side = 'despues'; refit(t, wait); bench?.ear(); tell(); }
export function unfix(id) { const f = M.st.fix[id]; if (!f) return; mark(); change({ fix: { ...M.st.fix, [id]: { ...f, on: false } } }); refit(track(id)); tell(); }
export const canFix = () => lanes().filter((t) => Object.keys(needs(t.found)).length && !M.st.fix[t.id]?.on);
export function fixAll() { const l = canFix(); if (!l.length) return; mark(); const fix = { ...M.st.fix }; l.forEach((t) => { fix[t.id] = { ...suggest(t.found), ...(M.st.fix[t.id] ? { voice: M.st.fix[t.id].voice, choir: M.st.fix[t.id].choir } : {}), on: true }; }); change({ fix }); M.side = 'despues'; l.forEach((t) => refit(t)); tell(); }
// Para oír: el canal escogido, original o arreglado, solo o con la banda. Las dos versiones suenan a la vez y se abre una.
let bench = null;
function benchFor(id) {
  const c = ctx(), t = track(id); if (!t?.lane) return null; const all = { antes: t.base, ...(t.have && t.done ? { despues: t.done } : {}) }, gains = {}, list = [], loud = (w) => trimOf(w.lufs) * (M.band ? gainOf(M.st.tracks[id].vol) : 1.5); for (const k of Object.keys(all)) { gains[k] = c.createGain(); gains[k].gain.value = 0; gains[k].connect(exit); }
  const ear = () => { const on = all[M.side] ? M.side : 'antes'; for (const [k, g] of Object.entries(gains)) g.gain.setTargetAtTime(k === on ? loud(all[k]) : 0, c.currentTime, .012); };
  return { ear, start(at, from) { ear(); for (const [k, w] of Object.entries(all)) if (from < w.buffer.duration) { const s = c.createBufferSource(); s.buffer = w.buffer; s.connect(gains[k]); s.start(at, from); list.push(s); } }, stop() { list.forEach((s) => { try { s.stop(); } catch (_) {} s.disconnect(); }); Object.values(gains).forEach((g) => g.disconnect()); } };
}
const only = () => (M.step === 'preparar' ? (M.sel === 'banda' ? (id) => !track(id).lane : M.band ? (id) => id !== M.sel : () => false) : M.solo ? (id) => id === M.solo : null);
export function setSide(k) { M.side = k; bench?.ear(); tell(); }
export function setBand(on) { M.band = on; if (M.playing) play(now()); tell(); }
function wire() { const c = ctx(); exit = c.createGain(); exit.gain.value = .6; const guard = c.createDynamicsCompressor(); guard.threshold.value = -3; guard.knee.value = 0; guard.ratio.value = 20; guard.attack.value = .002; guard.release.value = .12; exit.connect(guard); guard.connect(c.destination); table = desk(c, M.song.tracks, exit, true, M.song); table.set(M.st, only()); }
function drop() { if (job) { job.off = true; job.stop?.(); } job = null; lanes().forEach((t) => clearTimeout(t.timer)); prep.quit('cancelado'); row = Promise.resolve(); halt(); table?.off(); exit?.disconnect(); lab?.off(); table = exit = lab = null; Object.assign(M, { song: null, st: null, solo: null, mix: null, out: null, ref: null, making: 0, ear: 'master', past: [], phase: '', pro: null, blind: null, pack: null }); mixPrint = outPrint = print = ''; }
export function leave() { saveNow(); halt(); M.gone = true; M.making = 0; wait++; if (M.phase !== 'lista') drop(); else keep = setTimeout(drop, 180000); tell(); } // los canales esperan tres minutos por si se vuelve; después se suelta la memoria

// ── Mover la mezcla ── mark: guarda antes un punto para «Deshacer».
let marked = ''; export const mark = (what = '') => { if (what && what === marked) return; marked = what; M.past = [...M.past.slice(-49), M.st]; }; export const done = () => { marked = ''; };
export function change(patch) { M.st = { ...M.st, ...patch }; table?.set(M.st, only()); save(); tell(); }
export const move = (id, o) => change(moveIn(M.st, id, M.piece, o)), at = (id) => heardIn(M.st, id, M.piece);
export function setPiece(id) { M.piece = id; const i = M.song.ids.indexOf(id); if (i >= 0) { const s = M.song.spans[i], t = now(); if (t < s.at || t >= s.at + s.dur) seek(s.at); } tell(); }
export function samePiece() { const parts = { ...M.st.parts }; delete parts[M.piece]; mark(); change({ parts }); }
export function undo() { if (!M.past.length) return; const { oks, step, who } = M.st; M.st = { ...M.past[M.past.length - 1], oks, step, who }; M.past = M.past.slice(0, -1); marked = ''; table?.set(M.st, only()); save(); lanes().forEach((t) => refit(t)); if (final4()) make(); tell(); }
export function magic() { mark(); M.fresh = false; M.piece = ''; change({ tracks: firstMix(M.song.tracks), parts: {}, open: true }); }
export function setSolo(id) { M.solo = M.solo === id ? null : id; table?.set(M.st, only()); tell(); }
export const pick = (id) => { if (M.sel === id) return; M.sel = id; if (M.step === 'preparar') { table?.set(M.st, only()); if (M.playing) play(now()); } tell(); };

// ── Sonar ──
const lead = .06; let ends = 0;
export function now() { return M.playing ? Math.min(dur(), Math.max(0, ctx().currentTime - base)) : M.pos; }
export function halt() { if (!M.playing) return; M.pos = now(); M.playing = false; clearInterval(ends); table?.stop(); bench?.stop(); bench = null; lab?.stop(); tell(); }
export async function play(from) {
  if (M.phase !== 'lista') return; const c = ctx(); if (M.playing) halt(); let at = from ?? M.pos; if (at >= dur() - .05) at = 0; if (c.state !== 'running') await c.resume().catch(() => {}); if (M.gone) return; const t = c.currentTime + lead; base = t - at;
  const w = loop(); if (w && (at < w[0] - .05 || at > w[1] - .1)) { at = w[0]; base = t - at; }
  if (final4()) { if (!lab) return; lab.start(t, at); } else { table.stop(); table.set(M.st, only()); if (M.step === 'preparar' && (bench = benchFor(M.sel))) bench.start(t, at); table.start(t, at); } M.playing = true; M.pos = at; clearInterval(ends); ends = setInterval(() => { const w = loop(); if (w && now() >= w[1] - .06) return play(w[0]); if (now() >= dur() - .02) { halt(); M.pos = 0; tell(); } }, 120); tell();
}
// La muestra del motor profesional dura 30 segundos: mientras se compara, se repite ese pedazo.
const loop = () => (final4() && M.pro && !M.pro.full && (M.ear === 'pro' || (M.blind && !M.blind.won)) ? [M.pro.at, Math.min(dur(), M.pro.at + M.pro.buffer.duration)] : null);
export const toggle = () => (M.playing ? halt() : play()); export function seek(t) { t = Math.max(0, Math.min(dur() - .1, t)); if (M.playing) play(t); else { M.pos = t; tell(); } }
const tmp = new Float32Array(1024); export function level(id) { const l = M.playing && M.step === 'mezclar' && table?.lines.find((x) => x.t.id === id); if (!l) return 0; l.ear.getFloatTimeDomainData(tmp); let s = 0; for (const v of tmp) s += v * v; return Math.max(0, Math.min(1, (10 * Math.log10(s / 1024 + 1e-9) + 48) / 40)); }

// ── Masterizar ──
async function mixdown(keep) {
  const c = ctx(), rate = c.sampleRate, list = keep ? M.song.tracks.filter(keep) : M.song.tracks, off = new OfflineAudioContext(2, Math.ceil((dur() + tailOf(M.st)) * rate), rate), d = desk(off, list, off.destination, false, M.song); d.set(M.st, null); d.start(0, 0); return off.startRendering();
}
export async function go(step) { if (step === M.step || M.phase !== 'lista') return; const was = M.playing, t = now(), had = final4(); halt(); M.pos = t; M.step = step; M.solo = null; M.bad = ''; M.st = { ...M.st, step }; save(); if (step === 'preparar' && !track(M.sel)?.lane) M.sel = (leadOf(lanes()) || lanes()[0] || { id: 'banda' }).id; if (step === 'mezclar' && !track(M.sel)) M.sel = M.song.tracks[0].id; table.set(M.st, only()); tell(); if (final4()) { if (step === 'entregar' && (M.blind || M.ear !== 'master')) { M.blind = null; M.where = 'sala'; hear(best()); put('sala'); } await make(); } if (was && M.step === step && !M.gone && (final4() || !had)) play(t); }
const mixWant = () => JSON.stringify([M.st.tracks, M.st.parts, M.st.open, M.st.place, lanes().map(fixWant)]);
const master1 = async (b, part) => { const x = copy(b), r = await ask({ op: 'master', chans: x, rate: b.sampleRate, bars: BARS, how: { style: M.st.style, much: M.st.much / 100 } }, x.map((y) => y.buffer), part); if (!r) throw new Error('muda'); const { chans, ...rest } = r, o = ctx().createBuffer(2, chans[0].length, b.sampleRate); chans.forEach((y, i) => o.copyToChannel(y, i)); return { ...rest, buffer: o }; };
const gauge = (b, bars = BARS) => { const x = copy(b).slice(0, 2); return ask({ op: 'mide', chans: x, rate: b.sampleRate, bars }, x.map((y) => y.buffer)); };
export async function make() {
  const me = ++wait; M.making = .02; M.bad = ''; tell(); await new Promise((r) => setTimeout(r, 30)); await settled(); if (me !== wait) return;
  try {
    const want = mixWant(), full = want + M.st.style + M.st.much; if (M.out && full === outPrint) { M.making = 0; if (!lab) booth(); return tell(); }
    if (!M.mix || want !== mixPrint) { const b = await mixdown(); if (me !== wait) return; const r = await gauge(b); if (me !== wait) return; M.mix = { ...r, buffer: b }; mixPrint = want; }
    M.making = .2; tell(); const o = await master1(M.mix.buffer, (p) => { if (me === wait) { M.making = .2 + p * .8; tell(); } }); if (me !== wait) return; o.ends = ends2(o.buffer); M.out = o; outPrint = full; if (M.pro && M.pro.print !== mixPrint) { M.pro = M.blind = null; if (M.ear === 'pro') M.ear = 'master'; } else if (M.pro) await fair(); M.making = 0; booth();
  } catch (e) { if (me !== wait) return; console.warn('[Estudio]', e); M.making = 0; M.bad = e.message === 'muda' ? 'La mezcla está en silencio: vuelve a Mezclar y prende algún canal.' : 'No pude masterizar. Puede que falte memoria: cierra otras pestañas y prueba otra vez.'; }
  tell();
}
// Cómo empieza y cómo termina el archivo: silencio de más, o un corte.
function ends2(b) { const x = b.getChannelData(0), y = b.getChannelData(1), r = b.sampleRate, n = x.length, up = .003; let a = 0, z = n - 1; while (a < n && Math.abs(x[a]) < up && Math.abs(y[a]) < up) a++; while (z > a && Math.abs(x[z]) < up && Math.abs(y[z]) < up) z--; let s = 0; const w = Math.round(r * .03); for (let i = n - w; i < n; i++) s += x[i] * x[i]; return { head: a / r, tail: (n - 1 - z) / r, cut: Math.sqrt(s / w) > .02 }; }

// ── El motor profesional ── Corre en internet, con costo (pro.js habla con nuestro servidor). Sin conexión o sin cuenta, el Estudio sigue completo con el nuestro.
export const pro = Pro.state, PROWHY = Pro.WHY;
export const best = () => (M.st.who === 'pro' && M.pro?.full ? 'pro' : 'master'), final = () => (best() === 'pro' ? M.pro : M.out);
export const lookPro = () => Pro.look(tell);
// Para comparar justo: el mismo pedazo de nuestro máster marca el volumen.
async function fair() { const p = M.pro; if (!p || !M.out) return; if (p.full) { p.like = p.lufs; return; } const b = M.out.buffer, r = b.sampleRate, a = Math.round(p.at * r), z = Math.min(b.length, a + Math.round(p.buffer.duration * r)), c = ctx().createBuffer(2, Math.max(1, z - a), r); [0, 1].forEach((i) => c.copyToChannel(b.getChannelData(i).slice(a, z), i)); const o = await gauge(c, 4); p.like = p.lufs - o.lufs + M.out.lufs; }
const chorus = () => { const l = M.song.spans, s = l.find((x) => /coro|chorus/i.test(x.label) && !/pre/i.test(x.label)) || l[Math.floor(l.length / 2)]; return Math.max(0, Math.min(s.at, dur() - 30)); };
const flat = async (b) => (b.sampleRate === 44100 || b.sampleRate === 48000 ? b : await (async () => { const o = new OfflineAudioContext(2, Math.ceil(b.duration * 48000), 48000), s = o.createBufferSource(); s.buffer = b; s.connect(o.destination); s.start(); return o.startRendering(); })());
const wavOf = (b, gain) => new Blob([X().wav([b.getChannelData(0), b.getChannelData(1)], b.sampleRate, gain)], { type: 'audio/wav' });
export async function samplePro() {
  if (!M.mix || M.making) return; const me = job, print = mixPrint, at = chorus(); let style = ''; try { style = W.Studio936AppBridge.getProjectSnapshot().style || ''; } catch (_) {}
  const got = await Pro.sample(async () => wavOf(await flat(M.mix.buffer), Math.min(1, .89 / lin(M.mix.peak))), { at, style, much: M.st.much }, tell); if (!got || job !== me || print !== mixPrint) { if (got) { Pro.state.why = 'cambio'; tell(); } return; }
  try { const b = await ctx().decodeAudioData(got.audio), r = await gauge(b); if (job !== me) return; M.pro = { ...r, buffer: b, at: got.at ?? at, id: got.id, full: false, print }; await fair(); booth(); } catch (e) { console.warn('[Estudio]', e); Pro.state.why = 'mala'; } tell();
}
export async function buyPro() { const me = job, p = M.pro; if (!p || p.full) return; const a = await Pro.whole(p.id, tell); if (!a || job !== me) return; try { const b = await ctx().decodeAudioData(a), r = await gauge(b); if (job !== me) return; M.pro = { ...p, ...r, buffer: b, at: 0, full: true, ends: ends2(b), mono: M.out.mono, much: 0, deep: 0 }; await fair(); M.st = { ...M.st, who: 'pro' }; save(); booth(); hear('pro'); } catch (e) { console.warn('[Estudio]', e); Pro.state.why = 'mala'; } tell(); }
export const setWho = (who) => { M.st = { ...M.st, who }; save(); M.blind = null; if (who === 'casa') hear('master'); else if (M.pro) hear('pro'); tell(); };
export function blind() { if (!M.pro) return; const flip = Math.random() < .5; M.blind = { A: flip ? 'pro' : 'master', B: flip ? 'master' : 'pro', on: 'A', won: null }; hear(M.blind.A); if (!M.playing) play(M.pro.full ? undefined : M.pro.at); }
export const blindEar = (on) => { M.blind = { ...M.blind, on }; hear(M.blind[on]); };
export function choose() { const b = M.blind, won = b.on, who = b[won] === 'pro' ? 'pro' : 'casa'; M.st = { ...M.st, who }; save(); M.blind = { ...b, won }; tell(); }
export const endBlind = () => { M.blind = null; tell(); };
// Todas las versiones suenan a la vez y solo se abre una: así el cambio es al instante. Todas al mismo volumen.
const PLACES = { sala: [], fono: [['lowshelf', 90, -2], ['peaking', 3000, 3, .8], ['highshelf', 9000, 2]], carro: [['highpass', 45, 0], ['peaking', 95, 7, .9], ['peaking', 420, -3, .7], ['highshelf', 6000, -5]], cel: [['highpass', 420, 0], ['highpass', 380, 0], ['peaking', 2600, 6, .8], ['lowpass', 9500, 0]] };
function booth() {
  const c = ctx(), was = M.playing, at = now(); like = (v) => v.like ?? v.lufs; halt(); lab?.off(); const out = c.createGain(), all = { mezcla: M.mix, master: M.out, ref: M.ref, pro: M.pro }, gains = {}, end = c.createGain(); let list = [], chain = [], refAt = 0;
  const same = Math.min(1, ...Object.values(all).filter(Boolean).map((v) => .97 / lin(v.peak + M.out.lufs - like(v)))); for (const [k, v] of Object.entries(all)) if (v) { gains[k] = c.createGain(); gains[k].gain.value = 0; gains[k].connect(out); } end.connect(c.destination);
  const ear = () => { for (const [k, g] of Object.entries(gains)) g.gain.setTargetAtTime(k === M.ear ? same * lin(M.out.lufs - like(all[k])) : 0, c.currentTime, .012); }, stop = () => { list.forEach((s) => { try { s.stop(); } catch (_) {} s.disconnect(); }); list = []; };
  const where = () => { try { out.disconnect(); } catch (_) {} chain.forEach((n) => n.disconnect()); let n = out; chain = PLACES[M.where].map(([type, hz, g, q]) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.gain.value = g; if (q) f.Q.value = q; return f; }); if (M.where !== 'sala') { const pad = c.createGain(); pad.gain.value = .5; if (M.where === 'cel') { pad.channelCount = 1; pad.channelCountMode = 'explicit'; } chain.unshift(pad); } chain.forEach((f) => { n.connect(f); n = f; }); n.connect(end); };
  lab = { ear, where, stop, off() { stop(); chain.forEach((n) => n.disconnect()); out.disconnect(); end.disconnect(); }, start(t, from) { stop(); for (const k of Object.keys(gains)) { const s = c.createBufferSource(), b = all[k].buffer; s.buffer = b; if (k === 'ref') s.loop = true; s.connect(gains[k]); if (k === 'pro') { const d = from - all[k].at; if (d >= b.duration) continue; s.start(t + Math.max(0, -d), Math.max(0, d)); } else s.start(t, k === 'ref' ? (b.duration * .3 + from) % b.duration : Math.min(from, b.duration)); list.push(s); } } }; ear(); where(); if (was) play(at);
}
export function hear(k) { M.ear = k; lab?.ear(); const w = loop(), t = now(); if (w && (t < w[0] || t > w[1])) seek(w[0]); tell(); } export function put(k) { M.where = k; lab?.where(); tell(); }
export async function bring(file) {
  M.bad = ''; M.reading = true; tell(); try { if (file.size > 3e8) throw new Error('grande'); const b = await ctx().decodeAudioData(await file.arrayBuffer()); const x = copy(b).slice(0, 2), r = await ask({ op: 'mide', chans: x, rate: b.sampleRate, bars: 10 }, x.map((y) => y.buffer)); if (!M.song || M.gone) return; if (!(r.lufs > -69)) throw new Error('muda'); M.ref = { ...r, buffer: b, name: file.name.replace(/\.\w+$/, '') }; M.ear = 'ref'; if (M.out) booth(); }
  catch (e) { M.bad = 'No pude leer ese archivo. Prueba con un MP3, un WAV o un M4A.'; } finally { M.reading = false; tell(); }
}

// ── Entregar ──
const give = (blob, name) => { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); M.saved = name; tell(); setTimeout(() => { if (M.saved === name) { M.saved = ''; tell(); } }, 6000); };
// El mismo archivo que se descarga, camino a la revisión del estudio.
export const master = () => { const o = final(); return o && { title: M.song.title, blob: wavOf(o.buffer) }; };
export function download() { const o = final(); if (o) give(wavOf(o.buffer), X().fileName(M.song.title) + ' - máster.wav'); }
const isVoice = (t) => !!t.lane && family(t.sound, t.id) === 'voz';
export const versions = () => { const v = M.song.tracks.some(isVoice), b = M.song.tracks.some((t) => !isVoice(t)); return [['inst', 'Instrumental, sin voz', dur(), v && b], ['acap', 'Solo la voz', dur(), v && b], ['corta', 'Corta para redes', 30, dur() > 32]].filter((x) => x[3]); };
export const wantOut = (k) => { M.out3 = { ...M.out3, [k]: !M.out3[k] }; tell(); };
// Treinta segundos desde el coro, con entrada y salida suaves.
function short(o) { const b = o.buffer, r = b.sampleRate, n = Math.min(b.length, r * 30), a = Math.round(chorus() * r), out = ctx().createBuffer(2, n, r), i0 = Math.round(r * .04), i1 = Math.round(r * 1.6); for (let c = 0; c < 2; c++) { const x = b.getChannelData(c).slice(a, a + n); for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, i / i0, (n - i) / i1); out.copyToChannel(x, c); } return out; }
export const ROLES = [['preparar', 'Ingeniería de grabación', 'Las voces y los instrumentos, limpios'], ['mezclar', 'Ingeniería de mezcla', 'El sonido de la banda'], ['masterizar', 'Ingeniería de máster', 'El acabado final'], ['entregar', 'Dirección del estudio', 'Aprueba la canción completa']];
export const okState = (step) => { const o = M.st.oks[step]; return !o?.at ? '' : o.print === printOf(M.st, step) ? 'si' : 'cambio'; };
export function setOk(step, o) { M.st = { ...M.st, oks: { ...M.st.oks, [step]: { who: '', at: 0, print: '', ...M.st.oks[step], ...o } } }; save(); tell(); }
export const sign = (step) => (okState(step) === 'si' ? setOk(step, { at: 0, print: '' }) : setOk(step, { at: Date.now(), print: printOf(M.st, step) }));
function credits() {
  const o = final(), num = (x) => x.toFixed(1).replace('.', ',').replace('-', '−'); let author = ''; try { author = W.Studio936AppBridge.getProjectSnapshot().author || ''; } catch (_) {}
  const l = [M.song.title, author, '', 'Hecho en Studio 9:36', '', 'CRÉDITOS DE PRODUCCIÓN']; ROLES.forEach(([k, t]) => { const v = M.st.oks[k], s = okState(k); if (v?.who || s) l.push(t + ': ' + (v.who || 'sin nombre') + (s === 'si' ? ', aprobado el ' + new Date(v.at).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) : s ? ', aprobado antes del último cambio' : ', sin visto bueno')); });
  l.push('', 'EL ARCHIVO', 'WAV de 24 bits, ' + num(o.buffer.sampleRate / 1000) + ' kHz, ' + num(o.lufs) + ' LUFS, pico ' + num(o.peak) + ' dB', 'Máster: ' + (best() === 'pro' ? 'motor profesional (RoEx)' : 'Studio 9:36')); return l.join('\r\n') + '\r\n';
}
export async function packAll() {
  const o = final(); if (!o || M.pack || M.making) return; const me = job, name = X().fileName(M.song.title), files = [], want = versions().filter(([k]) => M.out3[k]), say = (f, what) => { M.pack = { f, what }; tell(); }; halt(); M.bad = ''; say(.02, 'La canción completa'); await new Promise((r) => setTimeout(r, 30));
  try {
    files.push({ name: name + '/' + name + ' - máster.wav', data: wavOf(o.buffer) }); for (let i = 0; i < want.length; i++) {
      const [k, t] = want[i], f0 = (i + .1) / want.length; say(f0, t); let b; if (k === 'corta') b = short(o); else { const d = await mixdown(k === 'inst' ? (x) => !isVoice(x) : isVoice); if (job !== me) return; b = (await master1(d, (p) => say(f0 + p * .8 / want.length, t))).buffer; } if (job !== me) return; files.push({ name: name + '/' + name + ' - ' + { inst: 'instrumental', acap: 'solo la voz', corta: 'corta' }[k] + '.wav', data: wavOf(b) });
    } files.push({ name: name + '/Créditos.txt', data: new TextEncoder().encode('\ufeff' + credits()) }); give(await X().zip(files), name + ' - entrega.zip');
  } catch (e) { if (job !== me) return; console.warn('[Estudio]', e); M.bad = 'No pude armar las versiones. Prueba con menos, o cierra otras pestañas.'; } M.pack = null; tell();
}
export const volDb = (id) => 20 * Math.log10(Math.max(1e-4, gainOf(at(id).vol)) / Math.max(1e-4, gainOf(M.st.tracks[id].vol)));
