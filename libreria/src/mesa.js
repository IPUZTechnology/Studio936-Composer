// La consola de DJ por dentro: dos platos, el ritmo, la mezcla, los efectos, la grabación y los controles MIDI. La pantalla está en Consola.jsx.
// El sonido de los platos sale de consola-worklet.js; aquí se cargan las canciones, se les busca el pulso y se conectan las perillas.
import { RATE, split, leftover } from '../../karaoke/src/canales.mjs';
import { plan } from '../../karaoke/src/archivos.mjs';
import { file } from './canales.js';
import { bands, small, fold, wavHead, FPS } from './onda.mjs';

const M = window.Studio936Library.motor, KEY = 's936_consola_v1', MIDI = 's936_consola_midi_v1', SIDES = ['A', 'B'];
const GROUP = { voz: 'voz', coros: 'voz', bateria: 'bateria', bajo: 'bajo', lider: 'guitarra', ritmica: 'guitarra', acustica: 'guitarra', electrica: 'guitarra', guitarra: 'guitarra' };
export const PARTS = { voz: ['Voz', 'voz'], bateria: ['Batería', 'bateria'], bajo: ['Bajo', 'bajo'], guitarra: ['Guitarra', 'guitarra'], resto: ['Lo demás', 'piano'] };
export const FX = { Filtro: ['Resonancia', 'Grave a agudo'], Eco: ['Cantidad', 'Tiempo'], Reverb: ['Cantidad', 'Tamaño'], 'Distorsión': ['Cantidad', 'Brillo'], Reversa: ['', 'Velocidad'], Corte: ['Cantidad', 'Velocidad'] };
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (_) { return {}; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
const empty = () => ({ song: null, status: 'vacio', say: '', on: false, pct: 0, hold: true, grid: null, fold: 1, dur: 0, parts: [], bands: null, trim: 1, cues: [null, null, null, null], cue: 0, loop: 0, sync: false, vol: 82, alto: 50, medio: 50, grave: 50, filtro: 50 });

export const S = { A: empty(), B: empty(), cross: 50, fx: 'Eco', to: 'Todo', stay: false, xy: [60, 40], fxOn: false, beat: null, beatVol: 70, beatBusy: false, rec: null, saving: false, tape: null, midi: null, learn: false, picked: '', heard: '' };
let watchers = new Set(), version = 0, ctx = null, node = null, tape = null, N = null, last = { d: [0, 1, 2].map(() => ({ at: 0, v: 0, on: false, len: 0 })), t: 0 }, saved = read(KEY), booting = null;
export const subscribe = (f) => { watchers.add(f); return () => watchers.delete(f); }, getVersion = () => version, bump = () => { version++; watchers.forEach((f) => f()); };
const tell = (m) => { if (!node) return; node.port.postMessage(m); if (ctx.state === 'suspended') { ctx.resume(); rest(); } }, idx = (side) => SIDES.indexOf(side), other = (side) => (side === 'A' ? 'B' : 'A'), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), glide = (p, v, t = .015) => p.setTargetAtTime(v, ctx.currentTime, t);
export const known = (id) => saved[id] || null;
function keep(side) { const d = S[side]; if (!d.song || !d.grid) return; const id = d.song.id; delete saved[id]; saved[id] = { bpm: d.grid.bpm, one: d.grid.one, weak: d.grid.weak, cues: d.cues, cue: d.cue }; const all = Object.keys(saved); all.slice(0, Math.max(0, all.length - 300)).forEach((k) => delete saved[k]); write(KEY, saved); }

// ── El sonido ──
function room(c, sec) { const n = Math.round(sec * c.sampleRate), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += (.75 - .6 * t) * ((Math.random() * 2 - 1) * (1 - t) ** 3 - lp); d[i] = lp; } } return b; }
const curve = (amount) => { const c = new Float32Array(1025), k = 1 + amount * 40; for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } return c; };
async function boot() {
  if (node) return; if (booting) return booting; booting = (async () => {
    const c = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' }); await c.audioWorklet.addModule('karaoke/motor-worklet.js?v=2'); await c.audioWorklet.addModule('libreria/consola-worklet.js?v=1');
    const w = new AudioWorkletNode(c, 's936-consola', { numberOfInputs: 0, numberOfOutputs: 3, outputChannelCount: [2, 2, 2] }), G = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; }, F = (type, f, q) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; }, row = (...l) => { l.reduce((a, b) => (a.connect(b), b)); return l[l.length - 1]; };
    const master = G(), wet = G(), limit = c.createDynamicsCompressor(), out = G(), eye = c.createAnalyser(); limit.threshold.value = -5; limit.knee.value = 4; limit.ratio.value = 16; limit.attack.value = .002; limit.release.value = .12; wet.connect(master); row(master, limit, out, c.destination); limit.connect(eye); eye.fftSize = 512;
    tape = new AudioWorkletNode(c, 's936-cinta', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' }); limit.connect(tape); tape.port.onmessage = onTape;
    // Los efectos: cada uno con su entrada; de cada plato sale su línea directa y lo que va al efecto.
    const fx = {}; { const lp = F('lowpass', 20000), hp = F('highpass', 10), g = G(); row(lp, hp, g, wet); fx.Filtro = { in: lp, lp, hp }; }
    { const d = c.createDelay(2), damp = F('lowpass', 4200), cut = F('highpass', 160), fb = G(.4), g = G(.9), i = G(); row(i, d, damp, cut, fb, d); cut.connect(g); g.connect(wet); fx.Eco = { in: i, d, fb }; }
    { const i = G(), all = [.9, 2.2, 4.5].map((s) => { const k = c.createConvolver(), g = G(0); k.buffer = room(c, s); row(i, k, g, wet); return g; }); fx.Reverb = { in: i, all }; }
    { const i = G(), sh = c.createWaveShaper(), lp = F('lowpass', 8000), g = G(.6); sh.oversample = '2x'; sh.curve = curve(.5); row(i, sh, lp, g, wet); fx['Distorsión'] = { in: i, sh, lp, g }; }
    const line = [0, 1, 2].map((k) => { const trim = G(), grave = F('lowshelf', 220), medio = F('peaking', 1100, .6), alto = F('highshelf', 3600), lp = F('lowpass', 20000), hp = F('highpass', 10), vol = G(), eye = c.createAnalyser(), side = G(), dry = G(), send = {}; eye.fftSize = 512; w.connect(trim, k); row(trim, grave, medio, alto, lp, hp, vol, side, dry, master); vol.connect(eye); for (const f in fx) { send[f] = G(0); side.connect(send[f]); send[f].connect(fx[f].in); } return { trim, grave, medio, alto, lp, hp, vol, eye, side, dry, send, buf: new Float32Array(512), top: 0 }; });
    w.port.onmessage = ({ data }) => { last = data; let news = false; SIDES.forEach((s, i) => { const d = S[s]; if (d.on !== data.d[i].on && data.end?.includes(i)) { d.on = false; d.loop = 0; news = true; } }); if (news) { lead(); rest(); bump(); } };
    ctx = c; N = { master, out, eye, fx, line }; node = w; SIDES.forEach(knobs); mix(); loud(); })();
  try { await booting; } finally { booting = null; }
}
let sleep = 0; const rest = () => { clearTimeout(sleep); sleep = setTimeout(() => { if (!S.A.on && !S.B.on && !S.beat && !S.rec && !S.fxOn) ctx?.suspend(); }, 6000); };
const wake = async () => { clearTimeout(sleep); await boot(); if (ctx.state !== 'running') await ctx.resume(); };
const db = (v) => (v <= 1 ? .0001 : 10 ** ((v < 50 ? (v - 50) * .56 : (v - 50) * .14) / 20)), decib = (v) => 20 * Math.log10(db(v));
function knobs(side) {
  if (!N) return; const d = S[side], l = N.line[idx(side)]; glide(l.trim.gain, d.trim); ['grave', 'medio', 'alto'].forEach((k) => glide(l[k].gain, Math.max(-40, decib(d[k])))); const f = (d.filtro - 50) / 50, on = Math.abs(f) > .03;
  glide(l.lp.frequency, on && f < 0 ? 20000 * (90 / 20000) ** ((-f - .03) / .97) : 20000); glide(l.hp.frequency, on && f > 0 ? 10 * (7000 / 10) ** ((f - .03) / .97) : 10); [l.lp, l.hp].forEach((b) => { b.Q.value = on ? 3 : .7; }); glide(l.vol.gain, (d.vol / 82) ** 2);
}
function mix() { if (!N) return; const x = S.cross / 50, a = Math.min(1, 2 - x), b = Math.min(1, x); glide(N.line[0].side.gain, Math.sin(a * Math.PI / 2)); glide(N.line[1].side.gain, Math.sin(b * Math.PI / 2)); glide(N.line[2].vol.gain, (S.beatVol / 82) ** 2 * .8); }
export const loud = () => { if (N) glide(N.out.gain, (M.volume / 100) ** 2 * 1.2); };
// Qué tan fuerte suena cada canal, con caída suave: 0 a 1.
export function level(side) { if (!N) return 0; const l = side === 'M' ? N : N.line[side === 'R' ? 2 : idx(side)], b = l.buf || (l.buf = new Float32Array(512)); l.eye.getFloatTimeDomainData(b); let t = 0; for (const v of b) t = Math.max(t, Math.abs(v)); l.top = Math.max(t, (l.top || 0) * .93); return Math.min(1, l.top); }

// ── Dónde va cada plato ──
export function at(side) { const i = idx(side), x = last.d[i]; if (!ctx || !S[side].song) return 0; return clamp(x.at / RATE + (x.v ? (ctx.currentTime - last.t - (ctx.outputLatency || 0)) * x.v : 0), 0, S[side].dur); }
export const ringOf = (side) => { const r = S[side].song && last.d[idx(side)].ring; return r ? [r[0] / RATE, r[1] / RATE] : null; };
export const bpmOf = (side) => (S[side].grid ? S[side].grid.bpm * S[side].fold * (1 + S[side].pct / 100) : 0), beatOf = (side) => 60 / (S[side].grid.bpm * S[side].fold);
// Quién manda el tempo: el plato que suena y no está siguiendo al otro.
export const leader = () => SIDES.find((s) => S[s].on && !S[s].sync) || SIDES.find((s) => S[s].on) || SIDES.find((s) => S[s].grid) || null;
function lead() { const f = {}; SIDES.forEach((s, i) => { if (S[s].sync) f[i] = 1 - i; }); const L = leader(); if (L && S[L].on) f[2] = idx(L); tell({ follow: f }); tempoBeat(); }
function speed(side) { const d = S[side], r = 1 + d.pct / 100; tell({ i: idx(side), grid: d.grid ? { beat: beatOf(side) * RATE, one: d.grid.one * RATE } : { beat: 0, one: 0 }, speed: r, tone: d.hold ? 1 : r }); }
function chase(side) { const d = S[side], o = other(side); if (!d.sync || !d.grid || !S[o].grid) return; const to = bpmOf(o); d.fold = fold(d.grid.bpm, to); d.pct = (to / (d.grid.bpm * d.fold) - 1) * 100; speed(side); }
export function tempo(side, pct, mine = true) { const d = S[side]; if (!d.grid) return; if (mine) d.sync = false; d.pct = clamp(pct, -50, 50); speed(side); chase(other(side)); lead(); bump(); }
export function sync(side) { const d = S[side], o = S[other(side)]; if (!d.grid || !o.grid) return; d.sync = !d.sync; if (d.sync) { o.sync = false; chase(side); if (d.on && o.on) tell({ i: idx(side), match: idx(other(side)) }); } lead(); bump(); }
export function holdKey(side) { S[side].hold = !S[side].hold; speed(side); bump(); }
// Corregir el pulso cuando el oído del computador se equivoca.
export function grid(side, how) { const d = S[side], g = d.grid; if (!g) return; g.weak = false; const q = 60 / g.bpm; if (how === 'x2') g.bpm *= 2; if (how === '/2') g.bpm /= 2; if (how === 'antes') g.one -= .01; if (how === 'despues') g.one += .01; if (how === 'uno') g.one = at(side); if (typeof how === 'number') { const now = at(side), near = Math.round((now - g.one) / q) * q + g.one; g.bpm = how; g.one = near; } g.one = ((g.one % (240 / g.bpm)) + 240 / g.bpm) % (240 / g.bpm); if (d.sync) chase(side); else speed(side); chase(other(side)); lead(); keep(side); bump(); }
let taps = []; export function tap(side) { const t = performance.now(); if (taps.length && t - taps[taps.length - 1] > 2000) taps = []; taps.push(t); if (taps.length > 9) taps.shift(); if (taps.length > 3) { const b = 60000 / ((t - taps[0]) / (taps.length - 1)) / (1 + S[side].pct / 100); if (b > 40 && b < 220) grid(side, Math.round(b * 10) / 10); } bump(); return taps.length; }

// ── Poner una canción ──
const pause0 = () => new Promise((r) => setTimeout(r));
const turn = { A: 0, B: 0 };
async function stemsOf(x, say, alive) {
  const decode = async (b) => split(await ctx.decodeAudioData(await b.arrayBuffer()));
  if (x.kind !== 'karaokes') { const url = x.audio && await M.audioUrl(x.audio.id); if (!url) throw { says: 'El audio de esta canción no está en este equipo.' }; say('Abriendo'); return [['todo', await decode(await (await fetch(url)).blob())]]; }
  const roles = x.item.stems.map((s) => s.role), p = plan(roles), got = [], out = {}; let whole = null;
  for (const [n, i] of [...p.use, ...(p.rest >= 0 ? [p.rest] : [])].entries()) { say('Abriendo sus canales', n / roles.length); const b = await file(x.id + '/' + i); if (!alive()) return null; if (!b) throw { says: 'El audio de este karaoke ya no está en este equipo.' }; const ch = await decode(b); if (i === p.rest) whole = ch; else got.push([roles.length === 1 ? 'todo' : GROUP[roles[i]] || 'resto', ch]); }
  if (whole) { const r = leftover(whole, got.map((g) => g[1])); if (r) got.push(['resto', r]); }
  // Los del mismo grupo (voz y coros, varias guitarras) van juntos: menos botones y menos memoria.
  for (const [g, ch] of got) { const o = out[g]; if (!o) { out[g] = ch; continue; } const n = Math.max(o[0].length, ch[0].length), two = o.length > 1 || ch.length > 1; out[g] = Array.from({ length: two ? 2 : 1 }, (_, c) => { const a = o[c] || o[0], b = ch[c] || ch[0], z = new Int16Array(n); for (let i = 0; i < n; i++) z[i] = clamp((a[i] || 0) + (b[i] || 0), -32768, 32767); return z; }); await pause0(); }
  const list = Object.keys(PARTS).filter((k) => out[k]).map((k) => [k, out[k]]); return list.length ? list : got.slice(0, 1);
}
export async function load(side, x) {
  const mine = ++turn[side], alive = () => turn[side] === mine, i = idx(side), d = S[side], k = { vol: d.vol, alto: d.alto, medio: d.medio, grave: d.grave, filtro: d.filtro, hold: d.hold }, say = (t, part) => { if (alive()) { S[side].say = t; S[side].part = part; bump(); } };
  S[side] = { ...empty(), ...k, song: x, status: 'cargando', say: 'Abriendo' }; if (S[other(side)].sync) S[other(side)].sync = false; bump();
  try {
    await wake(); tell({ i, load: true }); lead(); const list = await stemsOf(x, say, alive); if (!alive() || !list) return false; say('Buscando el pulso', .8); await pause0();
    const all = [], n = Math.max(...list.map((s) => s[1][0].length)); let power = 0; for (const [id, ch] of list) { const b = bands(ch); all.push({ id, on: true, bands: b.bands }); power += b.power; await pause0(); }
    const was = saved[x.id], own = x.kind === 'compositions' && x.audio?.made === x.id && x.item.project?.bpm; let g = was ? { bpm: was.bpm, one: was.one, weak: was.weak } : own ? { bpm: Number(own), one: 0 } : null;
    if (!g) { const K = window.Studio936KaraokeDaw, pick = (ids) => { const l = list.filter((s) => ids.includes(s[0])), use = l.length ? l : list, m = small(use[0][1]); use.slice(1).forEach((s) => { const y = small(s[1]); for (let q = 0; q < Math.min(m.length, y.length); q++) m[q] += y[q]; }); return m; }, a = K.onsets(pick(['bateria'])); await pause0(); const lo = K.onsets(pick(['bateria', 'bajo']), true); await pause0(); const p = K.pulse(a, lo, x.item.bpm || x.audio?.bpm || 0); if (p) g = { bpm: p.bpm, one: p.one % (240 / p.bpm), weak: p.force < .12 }; }
    if (!alive()) return false; const e = S[side]; e.dur = n / RATE; e.parts = all; e.grid = g; e.trim = clamp(.13 / Math.sqrt(Math.max(power, 1e-6)), .5, 2.2); e.cues = was?.cues || e.cues; e.cue = was?.cue ?? g?.one ?? 0; e.status = 'listo'; e.say = '';
    list.forEach(([, ch]) => node.port.postMessage({ i, stem: ch }, ch.map((c) => c.buffer))); speed(side); tell({ i, seek: e.cue * RATE }); last.d[i] = { at: e.cue * RATE, v: 0, on: false }; knobs(side); keep(side); lead(); rest(); bump(); return true;
  } catch (err) { if (!alive()) return false; if (!err?.says) console.warn('consola', err); S[side] = { ...empty(), ...k, song: x, status: 'error', say: err?.says || 'No pude abrir esta canción. Prueba con otra.' }; bump(); return false; }
}
// Dónde ponerla cuando no dicen en cuál plato: el vacío, y si no, el que está quieto.
export const freeSide = () => SIDES.find((s) => !S[s].song) || SIDES.find((s) => !S[s].on) || 'B';

// ── Tocar ──
export async function toggle(side) {
  const d = S[side], i = idx(side), o = S[other(side)]; if (d.status !== 'listo') return; if (d.on) { d.on = false; tell({ i, on: false }); lead(); rest(); return bump(); }
  await wake(); if (at(side) >= d.dur - .05) tell({ i, seek: 0 }); d.on = true; const m = [{ i, on: true }]; if (d.sync && o.on) m.push({ i, match: 1 - i }); else if (S.beat && !o.on && d.grid) m.push({ i, match: 2 }); tell(m); lead(); bump();
}
export function cue(side) { const d = S[side], i = idx(side); if (d.status !== 'listo') return; if (d.on) { d.on = false; d.loop = 0; tell([{ i, on: false }, { i, loop: 0 }, { i, seek: d.cue * RATE }]); lead(); rest(); } else if (Math.abs(at(side) - d.cue) > .03) { d.cue = at(side); keep(side); } bump(); }
export function seek(side, t) { const d = S[side]; if (d.status !== 'listo') return; t = clamp(t, 0, d.dur); d.loop = 0; tell([{ i: idx(side), loop: 0 }, { i: idx(side), jump: t * RATE, keep: true }]); bump(); }
export function loop(side, n) { const d = S[side]; if (!d.grid || d.status !== 'listo') return; d.loop = d.loop === n ? 0 : n; tell({ i: idx(side), loop: d.loop }); bump(); }
export function pad(side, n) { const d = S[side]; if (d.status !== 'listo') return; if (d.cues[n] == null) { let t = at(side); if (d.grid) { const q = beatOf(side); t = Math.max(0, Math.round((t - d.grid.one) / q) * q + d.grid.one); } d.cues = d.cues.map((c, k) => (k === n ? t : c)); keep(side); } else { const r = ringOf(side); if (r && (d.cues[n] < r[0] || d.cues[n] >= r[1])) d.loop = 0; tell({ i: idx(side), jump: d.cues[n] * RATE, keep: true }); } bump(); }
export function unpad(side, n) { const d = S[side]; d.cues = d.cues.map((c, k) => (k === n ? null : c)); keep(side); bump(); }
export function part(side, id) { const d = S[side]; d.parts = d.parts.map((p) => (p.id === id ? { ...p, on: !p.on } : p)); tell({ i: idx(side), gains: d.parts.map((p) => (p.on ? 1 : 0)) }); bump(); }
export const hand = { async grab(side) { if (S[side].status !== 'listo') return false; await wake(); tell({ i: idx(side), grab: true }); return true; }, turn: (side, sec) => tell({ i: idx(side), turn: sec * RATE }), drop: (side) => { tell({ i: idx(side), drop: true }); rest(); } };
export function knob(side, what, v) { S[side][what] = clamp(v, 0, 100); knobs(side); bump(); }
export function cross(v) { S.cross = clamp(v, 0, 100); mix(); bump(); }

// ── Los efectos ──
let revOn = [];
function effect() {
  if (!N) return; const [x, y] = S.xy, a = x / 100, b = 1 - y / 100, on = S.fxOn, who = (k) => S.to === 'Todo' || k === idx(S.to), f = S.fx, kill = f === 'Filtro' || f === 'Distorsión';
  N.line.forEach((l, k) => { const mine = on && who(k); glide(l.dry.gain, mine && kill ? 0 : 1, .008); for (const n in l.send) glide(l.send[n].gain, mine && n === f ? (n === 'Eco' || n === 'Reverb' ? .25 + b * .9 : 1) : 0, .008); });
  const E = N.fx, L = leader(), beat = L && bpmOf(L) ? 60 / bpmOf(L) : .5;
  if (f === 'Filtro') { const v = a * 2 - 1; glide(E.Filtro.lp.frequency, v < 0 ? 18000 * (110 / 18000) ** -v : 20000); glide(E.Filtro.hp.frequency, v > 0 ? 20 * (6500 / 20) ** v : 10); E.Filtro.lp.Q.value = E.Filtro.hp.Q.value = .7 + b * 13; }
  if (f === 'Eco') { const q = [.25, .375, .5, .75, 1][Math.min(4, Math.floor(a * 5))]; E.Eco.d.delayTime.setTargetAtTime(Math.min(1.95, beat * q), ctx.currentTime, .03); glide(E.Eco.fb.gain, .3 + b * .45); }
  if (f === 'Reverb') { const p = a * 2; E.Reverb.all.forEach((g, k) => glide(g.gain, Math.max(0, 1 - Math.abs(p - k)) * [1.6, 1.1, .8][k])); }
  if (f === 'Distorsión') { const n = Math.round(b * 12) / 12; if (E[f].n !== n) { E[f].n = n; E[f].sh.curve = curve(n); } glide(E[f].lp.frequency, 700 * (16000 / 700) ** a); glide(E[f].g.gain, .42 - b * .22); }
  const rev = on && f === 'Reversa' ? .5 + a * 1.5 : 0, gate = on && f === 'Corte' ? { size: [1, .5, .25, .125][Math.min(3, Math.floor(a * 4))], deep: .25 + b * .75 } : null, m = [];
  [0, 1].forEach((k) => { const r = who(k) && S[SIDES[k]].on ? rev : 0; if (r || revOn[k]) m.push({ i: k, reverse: r }); revOn[k] = !!r; }); [0, 1, 2].forEach((k) => m.push({ i: k, gate: who(k) ? gate : null })); tell(m);
}
export const touch = { async down(x, y) { await wake(); S.fxOn = true; S.xy = [x, y]; effect(); bump(); }, move(x, y) { S.xy = [x, y]; effect(); bump(); }, up() { if (S.stay) return; S.fxOn = false; effect(); rest(); bump(); } };
export function setFx(o) { const was = S.fxOn; if (was) { S.fxOn = false; effect(); } Object.assign(S, o); if ('stay' in o) S.fxOn = o.stay; else S.fxOn = was && S.stay; if (S.fxOn) wake().then(effect); bump(); }

// ── El ritmo ──
let made = null, beatTurn = 0;
const wantBpm = () => { const L = leader(); return (L && bpmOf(L)) || made?.bpm || 110; };
function tempoBeat() { if (!S.beat || !made) return; const r = wantBpm() / made.bpm; if (r < .9 || r > 1.12) { clearTimeout(made.again); made.again = setTimeout(() => S.beat && beat(S.beat.id, S.beat.variant, true), 250); return; } tell({ i: 2, speed: r, tone: r }); }
export async function beat(id, variant, again) {
  if (!again && S.beat && S.beat.id === id && S.beat.variant === variant) { beatTurn++; S.beat = null; S.beatBusy = false; tell({ i: 2, on: false }); rest(); return bump(); }
  const mine = ++beatTurn, g = window.Studio936Ritmos.GENRES.find((x) => x.id === id); variant = variant || (g.variants.includes('Normal') ? 'Normal' : g.variants[0]); S.beat = { id, variant, name: g.name }; S.beatBusy = true; bump();
  try {
    await wake(); const p = window.Studio936Ritmos.preset(id, variant), bpm = wantBpm(), b = await window.Studio936Tambores.render(p, p.bars * 2, bpm, ctx); if (mine !== beatTurn) return;
    // Se arman dos vueltas y se usa la segunda: así la cola de los platillos queda en el empalme.
    const half = Math.floor(b.length / 2), ch = [0, 1].map((c) => { const x = b.getChannelData(c), o = new Int16Array(half + 512); for (let i = 0; i < o.length; i++) o[i] = clamp(x[half + i % half], -1, 1) * 32767; return o; }), q = 60 / bpm * RATE, L = leader();
    let pow = 0; for (let i = 0; i < half; i += 5) pow += (ch[0][i] / 32768) ** 2; glide(N.line[2].trim.gain, clamp(.1 / Math.sqrt(pow / (half / 5) || 1), .5, 5));
    made = { bpm }; tell({ i: 2, load: true }); node.port.postMessage({ i: 2, stem: ch }, ch.map((c) => c.buffer)); tell([{ i: 2, grid: { beat: q, one: 0 }, speed: 1, tone: 1 }, { i: 2, on: true }, { i: 2, loop: p.bars }]); lead(); if (L && S[L].on) tell({ i: 2, match: idx(L) });
  } catch (e) { console.warn('ritmo', e); if (mine === beatTurn) S.beat = null; } if (mine === beatTurn) { S.beatBusy = false; bump(); }
}
export function beatVol(v) { S.beatVol = clamp(v, 0, 100); mix(); bump(); }

// ── Grabar la mezcla ──
const MAX = 3600; let blobs = [], piece = [], frames = 0, done = null;
function onTape({ data }) { piece.push(data.b); frames += data.b.length / 2; if (piece.length >= 20 || data.last) { blobs.push(new Blob(piece)); piece = []; } if (data.last) done?.(); else if (frames > MAX * RATE && S.rec) record(); }
const guard = (e) => { e.preventDefault(); e.returnValue = ''; };
export const recTime = () => (S.rec ? frames / RATE : 0);
export async function record() {
  if (S.saving) return null; if (!S.rec) { await wake(); blobs = []; piece = []; frames = 0; S.rec = { since: Date.now() }; tape.port.postMessage({ on: true }); addEventListener('beforeunload', guard); bump(); return null; }
  S.rec = null; S.saving = true; bump(); const end = new Promise((r) => { done = r; }); tape.port.postMessage({ on: false }); await end; removeEventListener('beforeunload', guard);
  const blob = new Blob([wavHead(frames), ...blobs], { type: 'audio/wav' }), when = new Date(), L = leader(), dur = frames / RATE; blobs = []; if (dur < 1) { S.saving = false; bump(); return null; }
  const title = 'Mezcla del ' + when.toLocaleDateString('es', { day: 'numeric', month: 'long' }) + ', ' + when.toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' }), bpm = L && S[L].grid ? Math.round(bpmOf(L) * 100) / 100 : undefined, r = await M.addAudio({ title, blob, dur, bpm, mix: true }); S.tape = { id: r.id, title }; S.saving = false; rest(); bump(); return r.id;
}

// ── Teclados y controles MIDI ── Se tocan los de la pantalla y después el del aparato: quedan juntos y se guardan en este equipo.
let access = null, map = read(MIDI), ports = [];
const names = () => (access ? [...access.inputs.values()].filter((p) => p.state !== 'disconnected' && !/through/i.test(p.name || '')) : []);
function hook() { ports.forEach((p) => p.removeEventListener('midimessage', onMidi)); ports = names(); ports.forEach((p) => p.addEventListener('midimessage', onMidi)); S.midi = { ports: ports.map((p) => p.name || 'MIDI') }; bump(); }
export async function midi() { if (!navigator.requestMIDIAccess) { S.midi = { no: 'Este navegador no recibe MIDI. Usa Chrome o Edge en el computador.' }; return bump(); } try { access = await navigator.requestMIDIAccess(); access.onstatechange = hook; hook(); } catch (_) { S.midi = { no: 'Falta el permiso para el MIDI: ábrelo en el candado de la dirección.' }; bump(); } }
export async function midiIfAllowed() { try { if ((await navigator.permissions.query({ name: 'midi' })).state === 'granted') await midi(); } catch (_) {} }
export function onMidi({ data }) {
  const [st, n, v] = data, kind = st >> 4, off = kind === 8 || (kind === 9 && !v); if (![8, 9, 11, 14].includes(kind)) return; const key = (kind === 8 ? 9 : kind) + ':' + (st & 15) + (kind === 14 ? '' : ':' + n), val = kind === 14 ? ((v << 7) + n) / 16383 : v / 127;
  if (S.learn) { if (S.picked && !off) { for (const k in map) if (map[k] === S.picked) delete map[k]; map[key] = S.picked; write(MIDI, map); S.heard = S.picked; S.picked = ''; bump(); } return; } if (map[key]) act(map[key], val, kind === 11 ? 'cc' : kind === 14 ? 'cc' : off ? 'off' : 'on');
}
export const learned = (id) => Object.values(map).includes(id), forget = () => { map = {}; write(MIDI, map); bump(); }, learnedCount = () => Object.keys(map).length;
export function teach(on) { S.learn = on; S.picked = S.heard = ''; bump(); }
export function pick(id) { S.picked = id; S.heard = ''; bump(); }
const pressed = {};
export function act(id, v, how) {
  const [side, what, n] = id.split('.'), two = SIDES.includes(side); if (two && ['vol', 'alto', 'medio', 'grave', 'filtro'].includes(what)) return knob(side, what, v * 100); if (two && what === 'tempo') return tempo(side, (v - .5) * 16); if (id === 'cross') return cross(v * 100); if (id === 'beatvol') return beatVol(v * 100);
  if (how === 'cc') { const down = v >= .5, was = pressed[id]; pressed[id] = down; if (!down || was) return; } if (how === 'off') return; if (!two) return; ({ play: toggle, cue, sync, pad: (s) => pad(s, +n), loop: (s) => loop(s, +n), part: (s) => part(s, n) })[what]?.(side);
}

// Al salir de la consola todo se calla; al cerrar la Librería se suelta la memoria.
export async function leave() { SIDES.forEach((s, i) => { if (S[s].on) { S[s].on = false; tell({ i, on: false }); } }); S.stay = false; if (S.fxOn) { S.fxOn = false; effect(); } if (S.beat) { beatTurn++; S.beat = null; tell({ i: 2, on: false }); } if (S.learn) teach(false); if (S.rec) await record(); rest(); bump(); }
export function free() { SIDES.forEach((s, i) => { turn[s]++; tell({ i, load: true }); S[s] = { ...empty() }; }); bump(); }
export { FPS };
