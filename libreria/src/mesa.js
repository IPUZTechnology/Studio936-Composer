// La consola de DJ por dentro: dos platos, el ritmo, la mezcla, los efectos, la grabación y los controles MIDI. La pantalla está en Consola.jsx.
// El sonido de los platos sale de consola-worklet.js; aquí se cargan las canciones, se les busca el pulso y se conectan las perillas.
import { RATE, split, leftover } from '../../karaoke/src/canales.mjs';
import { plan } from '../../karaoke/src/archivos.mjs';
import { file } from './canales.js';
import { bands, small, fold, wavHead, FPS } from './onda.mjs';
import { compare } from './retraso.mjs';
import * as B from './banda.mjs';
import { fromKaraoke, fromSong } from './letra.mjs';
import { seeAlbum } from './piezas.jsx';
import * as Z from './sesiones.js';
import { flac } from '../../js/separar-flac.js';

const M = window.Studio936Library.motor, KEY = 's936_consola_v1', MIDI = 's936_consola_midi_v1', SIDES = ['A', 'B'];
const GROUP = { voz: 'voz', coros: 'voz', bateria: 'bateria', bajo: 'bajo', lider: 'guitarra', ritmica: 'guitarra', acustica: 'guitarra', electrica: 'guitarra', guitarra: 'guitarra' };
export const PARTS = { voz: ['Voz', 'voz'], bateria: ['Batería', 'bateria'], bajo: ['Bajo', 'bajo'], guitarra: ['Guitarra', 'guitarra'], resto: ['Lo demás', 'piano'] };
export const FX = { Filtro: ['Resonancia', 'Grave a agudo'], Eco: ['Cantidad', 'Tiempo'], Reverb: ['Cantidad', 'Tamaño'], 'Distorsión': ['Cantidad', 'Brillo'], Reversa: ['', 'Velocidad'], Corte: ['Cantidad', 'Velocidad'] };
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (_) { return {}; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
const empty = () => ({ song: null, status: 'vacio', say: '', on: false, pct: 0, hold: true, grid: null, fold: 1, dur: 0, parts: [], bands: null, trim: 1, cues: [null, null, null, null], cue: 0, loop: 0, sync: false, vol: 82, alto: 50, medio: 50, grave: 50, filtro: 50, band: null, chords: null, heard: null, ear: null, hearing: false });

const VOZ = 's936_consola_voz_v1', MINE = read(VOZ), mine_ = () => write(VOZ, { me: S.me, vol: S.micVol, letra: S.letra, axFx: S.axFx, axVol: S.axVol, axHear: S.axHear });
export const S = { A: empty(), B: empty(), cross: 50, fx: 'Eco', to: 'Todo', stay: false, xy: [60, 40], fxOn: false, beat: null, beatVol: 70, beatBusy: false, rec: null, saving: false, tape: null, midi: null, learn: false, picked: '', heard: '', mic: null, gauge: null, me: MINE.me || 'no', micVol: MINE.vol ?? 80, ax: null, axFx: MINE.axFx || 'Guitarra limpia', axVol: MINE.axVol ?? 80, axHear: MINE.axHear !== false, words: 'auto', letra: MINE.letra !== false, live: false, queue: [], auto: false, cross8: 8 };
let watchers = new Set(), version = 0, ctx = null, node = null, tape = null, N = null, last = { d: [0, 1, 2].map(() => ({ at: 0, v: 0, on: false, len: 0 })), t: 0 }, saved = read(KEY), booting = null;
export const subscribe = (f) => { watchers.add(f); return () => watchers.delete(f); }, getVersion = () => version, bump = () => { version++; watchers.forEach((f) => f()); };
const tell = (m) => { if (!node) return; node.port.postMessage(m); if (ctx.state === 'suspended') { ctx.resume(); rest(); } }, idx = (side) => SIDES.indexOf(side), other = (side) => (side === 'A' ? 'B' : 'A'), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), glide = (p, v, t = .015) => p.setTargetAtTime(v, ctx.currentTime, t);
export const known = (id) => saved[id] || null;
function keep(side) { const d = S[side]; if (!d.song || !d.grid || d.band) return; const id = d.song.id; delete saved[id]; saved[id] = { bpm: d.grid.bpm, one: d.grid.one, weak: d.grid.weak, cues: d.cues, cue: d.cue, ...(d.chords && !d.chords.mine ? { ch: d.chords.half.join(' '), lead: d.chords.lead, bar: d.chords.bar } : {}), ...(d.heard ? { key: d.heard } : {}) }; const all = Object.keys(saved); all.slice(0, Math.max(0, all.length - 300)).forEach((k) => delete saved[k]); write(KEY, saved); }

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
    const line = [0, 1, 2, 3].map((k) => { const trim = G(), grave = F('lowshelf', 220), medio = F('peaking', 1100, .6), alto = F('highshelf', 3600), lp = F('lowpass', 20000), hp = F('highpass', 10), vol = G(), eye = c.createAnalyser(), side = G(), dry = G(), send = {}; eye.fftSize = 512; if (k < 3) w.connect(trim, k); row(trim, grave, medio, alto, lp, hp, vol, side, dry, master); vol.connect(eye); for (const f in fx) { send[f] = G(0); side.connect(send[f]); send[f].connect(fx[f].in); } return { trim, grave, medio, alto, lp, hp, vol, eye, side, dry, send, buf: new Float32Array(512), top: 0 }; });
    w.port.onmessage = ({ data }) => { last = data; let news = false; SIDES.forEach((s, i) => { const d = S[s]; if (d.on !== data.d[i].on && data.end?.includes(i)) { d.on = false; d.loop = 0; news = true; } }); if (news) { lead(); rest(); bump(); } };
    // La voz va directo a la salida, después de la cinta de la música: así se graba en su propio canal.
    const voz = { in: G(), eye: c.createAnalyser(), seca: G(), eco: G(0), sala: G(0), mix: G(), mon: G(0), top: 0 }; { voz.eye.fftSize = 512; voz.in.connect(voz.eye); voz.in.connect(voz.seca); voz.seca.connect(voz.mix); const d = c.createDelay(1), fb = G(.32), lp = F('lowpass', 3600), hp = F('highpass', 250); d.delayTime.value = .32; row(voz.in, voz.eco, d, lp, hp, voz.mix); hp.connect(fb); fb.connect(d); voz.d = d; const k = c.createConvolver(), pre = F('highpass', 220); k.buffer = room(c, 1.7); row(voz.in, voz.sala, pre, k, voz.mix); voz.mix.connect(voz.mon); voz.mon.connect(out);
      }
    // Tu guitarra o tu teclado con cable: igual que la voz, con los pedales del estudio.
    const ax = { in: G(), eye: c.createAnalyser(), mix: G(), mon: G(0), top: 0 }; ax.eye.fftSize = 512; ax.in.connect(ax.eye); ax.mix.connect(ax.mon); ax.mon.connect(out);
    // Cada cinta: a un lado como entra y al otro como se oye, sin lo que se está mezclando.
    [['mic', voz], ['ax', ax]].forEach(([k, v]) => { const two = c.createChannelMerger(2), one = G(); one.channelCount = 1; one.channelCountMode = 'explicit'; v.mix.connect(one); v.in.connect(two, 0, 0); one.connect(two, 0, 1); const n = new AudioWorkletNode(c, 's936-cinta', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' }), T = own[k] = { node: n, blobs: [], done: null }; two.connect(n); n.port.onmessage = ({ data }) => { if (disk) { const en = T.n; T.n += data.b.length; if (disk.own[k] && data.b.length) toDisk(k, en, data.b); if (data.last) T.done?.(); return; } T.blobs.push(new Blob([S.rec?.own[k] || S.gauge?.busy || data.last ? data.b : new Int16Array(data.b.length)])); if (data.last) T.done?.(); }; });
    ctx = c; N = { master, out, eye, fx, line, voz, ax, limit }; node = w; me(); board(); SIDES.forEach(knobs); mix(); loud(); })();
  try { await booting; } finally { booting = null; }
}
let sleep = 0; const rest = () => { clearTimeout(sleep); sleep = setTimeout(() => { if (!S.A.on && !S.B.on && !S.beat && !S.rec && !S.fxOn && !S.mic && !S.ax && !S.live) ctx?.suspend(); }, 6000); };
const wake = async () => { clearTimeout(sleep); await boot(); if (ctx.state !== 'running') await ctx.resume(); };
const db = (v) => (v <= 1 ? .0001 : 10 ** ((v < 50 ? (v - 50) * .56 : (v - 50) * .14) / 20)), decib = (v) => 20 * Math.log10(db(v));
function knobs(side) {
  if (!N) return; const d = S[side], l = N.line[idx(side)]; glide(l.trim.gain, d.trim); ['grave', 'medio', 'alto'].forEach((k) => glide(l[k].gain, Math.max(-40, decib(d[k])))); const f = (d.filtro - 50) / 50, on = Math.abs(f) > .03;
  glide(l.lp.frequency, on && f < 0 ? 20000 * (90 / 20000) ** ((-f - .03) / .97) : 20000); glide(l.hp.frequency, on && f > 0 ? 10 * (7000 / 10) ** ((f - .03) / .97) : 10); [l.lp, l.hp].forEach((b) => { b.Q.value = on ? 3 : .7; }); glide(l.vol.gain, (d.vol / 82) ** 2);
}
function mix() { if (!N) return; const x = S.cross / 50, a = Math.min(1, 2 - x), b = Math.min(1, x); glide(N.line[0].side.gain, Math.sin(a * Math.PI / 2)); glide(N.line[1].side.gain, Math.sin(b * Math.PI / 2)); glide(N.line[2].vol.gain, (S.beatVol / 82) ** 2 * .8); }
export const loud = () => { if (N) glide(N.out.gain, (M.volume / 100) ** 2 * 1.2); };
// Qué tan fuerte suena cada canal, con caída suave: 0 a 1.
export function level(side) { if (!N) return 0; const l = side === 'V' ? N.voz : side === 'X' ? N.ax : side === 'M' ? N : N.line[side === 'R' ? 2 : idx(side)], b = l.buf || (l.buf = new Float32Array(512)); l.eye.getFloatTimeDomainData(b); let t = 0; for (const v of b) t = Math.max(t, Math.abs(v)); l.top = Math.max(t, (l.top || 0) * .93); return Math.min(1, l.top); }

// ── Dónde va cada plato ──
export function at(side) { const i = idx(side), x = last.d[i]; if (!ctx || !S[side].song) return 0; return clamp(x.at / RATE + (x.v ? (ctx.currentTime - last.t - (ctx.outputLatency || 0)) * x.v : 0), 0, S[side].dur); }
export const ringOf = (side) => { const r = S[side].song && last.d[idx(side)].ring; return r ? [r[0] / RATE, r[1] / RATE] : null; };
export const bpmOf = (side) => (S[side].grid ? S[side].grid.bpm * S[side].fold * (1 + S[side].pct / 100) : 0), beatOf = (side) => 60 / (S[side].grid.bpm * S[side].fold);
// Quién manda el tempo: el plato que suena y no está siguiendo al otro.
export const leader = () => SIDES.find((s) => S[s].on && !S[s].sync) || SIDES.find((s) => S[s].on) || SIDES.find((s) => S[s].grid) || null;
function lead() { const f = {}; SIDES.forEach((s, i) => { if (S[s].sync) f[i] = 1 - i; }); const L = leader(); if (L && S[L].on) f[2] = idx(L); tell({ follow: f }); tempoBeat(); }
function speed(side) { const d = S[side], r = 1 + d.pct / 100; tell({ i: idx(side), grid: d.grid ? { beat: beatOf(side) * RATE, one: d.grid.one * RATE } : { beat: 0, one: 0 }, speed: r, tone: d.hold && !d.band ? 1 : r }); }
function chase(side) { const d = S[side], o = other(side); if (!d.sync || !d.grid || !S[o].grid) return; const to = bpmOf(o); d.fold = fold(d.grid.bpm, to); d.pct = (to / (d.grid.bpm * d.fold) - 1) * 100; speed(side); }
export function tempo(side, pct, mine = true) { const d = S[side]; if (!d.grid) return; if (mine) d.sync = false; d.pct = clamp(pct, -50, 50); speed(side); chase(other(side)); lead(); bump(); }
export function sync(side) { const d = S[side], o = S[other(side)]; if (!d.grid || !o.grid) return; d.sync = !d.sync; if (d.sync) { o.sync = false; chase(side); if (d.on && o.on) tell({ i: idx(side), match: idx(other(side)) }); } lead(); bump(); }
export function holdKey(side) { S[side].hold = !S[side].hold; speed(side); bump(); }
// Corregir el pulso cuando el oído del computador se equivoca.
export function grid(side, how) { const d = S[side], g = d.grid; if (!g || d.band) return; if (d.chords && !d.chords.mine) { d.chords = null; if (saved[d.song.id]) delete saved[d.song.id].ch; } g.weak = false; const q = 60 / g.bpm; if (how === 'x2') g.bpm *= 2; if (how === '/2') g.bpm /= 2; if (how === 'antes') g.one -= .01; if (how === 'despues') g.one += .01; if (how === 'uno') g.one = at(side); if (typeof how === 'number') { const now = at(side), near = Math.round((now - g.one) / q) * q + g.one; g.bpm = how; g.one = near; } g.one = ((g.one % (240 / g.bpm)) + 240 / g.bpm) % (240 / g.bpm); if (d.sync) chase(side); else speed(side); chase(other(side)); lead(); keep(side); bump(); }
let taps = []; export function tap(side) { const t = performance.now(); if (taps.length && t - taps[taps.length - 1] > 2000) taps = []; taps.push(t); if (taps.length > 9) taps.shift(); if (taps.length > 3) { const b = 60000 / ((t - taps[0]) / (taps.length - 1)) / (1 + S[side].pct / 100); if (b > 40 && b < 220) grid(side, Math.round(b * 10) / 10); } bump(); return taps.length; }

// ── Poner una canción ──
const pause0 = () => new Promise((r) => setTimeout(r));
const turn = { A: 0, B: 0 };
async function stemsOf(x, say, alive) {
  const decode = async (b) => split(await ctx.decodeAudioData(await b.arrayBuffer()));
  if (x.kind !== 'karaokes') { const url = x.audio && await M.audioUrl(x.audio.id); if (!url) throw { says: 'El audio de esta canción no está en este equipo.' }; say('Abriendo'); return [['todo', await decode(await (await fetch(url)).blob())]]; }
  const roles = x.item.stems.map((s) => s.role), p = plan(roles), got = [], out = {}; let whole = null;
  for (const [n, i] of [...p.use, ...(p.rest >= 0 ? [p.rest] : [])].entries()) { say('Abriendo sus canales', n / roles.length); const b = await file(x.id + '/' + i); if (!alive()) return null; if (!b) throw { says: 'El audio de este karaoke no está en este equipo. Si lo tienes en tu nube, revisa el internet.' }; const ch = await decode(b); if (i === p.rest) whole = ch; else got.push([roles.length === 1 ? 'todo' : GROUP[roles[i]] || 'resto', ch]); }
  if (whole) { const r = leftover(whole, got.map((g) => g[1])); if (r) got.push(['resto', r]); }
  // Los del mismo grupo (voz y coros, varias guitarras) van juntos: menos botones y menos memoria.
  for (const [g, ch] of got) { const o = out[g]; if (!o) { out[g] = ch; continue; } const n = Math.max(o[0].length, ch[0].length), two = o.length > 1 || ch.length > 1; out[g] = Array.from({ length: two ? 2 : 1 }, (_, c) => { const a = o[c] || o[0], b = ch[c] || ch[0], z = new Int16Array(n); for (let i = 0; i < n; i++) z[i] = clamp((a[i] || 0) + (b[i] || 0), -32768, 32767); return z; }); await pause0(); }
  const list = Object.keys(PARTS).filter((k) => out[k]).map((k) => [k, out[k]]); return list.length ? list : got.slice(0, 1);
}
export async function load(side, x, only) {
  if (x.item?.disk && x.item.dur > Z.LARGA) { S[side] = { ...empty(), status: 'error', say: 'Es una sesión de más de una hora: escúchala en Sesiones.' }; return bump(); }
  if (x.kind === 'banda') return loadBand(side, x.style); quietBand(side); const mine = ++turn[side], alive = () => turn[side] === mine, i = idx(side), d = S[side], k = { vol: d.vol, alto: d.alto, medio: d.medio, grave: d.grave, filtro: d.filtro, hold: d.hold }, say = (t, part) => { if (alive()) { S[side].say = t; S[side].part = part; bump(); } };
  S[side] = { ...empty(), ...k, song: x, status: 'cargando', say: 'Abriendo' }; if (S[other(side)].sync) S[other(side)].sync = false; bump();
  try {
    await wake(); tell({ i, load: true }); lead(); const list = await stemsOf(x, say, alive); if (!alive() || !list) return false; say('Buscando el pulso', .8); await pause0();
    const all = [], n = Math.max(...list.map((s) => s[1][0].length)); let power = 0; for (const [id, ch] of list) { const b = bands(ch); all.push({ id, on: true, bands: b.bands }); power += b.power; await pause0(); }
    const ear = list.filter(([id]) => id !== 'voz' && id !== 'bateria').map(([id, ch]) => ({ x: small(ch), kind: id === 'bajo' ? 'bajo' : id === 'todo' ? 'todo' : 'armonia' }));
    const was = saved[x.id], own = x.kind === 'compositions' && x.audio?.made === x.id && x.item.project?.bpm; let g = was ? { bpm: was.bpm, one: was.one, weak: was.weak } : own ? { bpm: Number(own), one: 0 } : null;
    if (!g) { const K = window.Studio936KaraokeDaw, pick = (ids) => { const l = list.filter((s) => ids.includes(s[0])), use = l.length ? l : list, m = small(use[0][1]); use.slice(1).forEach((s) => { const y = small(s[1]); for (let q = 0; q < Math.min(m.length, y.length); q++) m[q] += y[q]; }); return m; }, a = K.onsets(pick(['bateria'])); await pause0(); const lo = K.onsets(pick(['bateria', 'bajo']), true); await pause0(); const p = K.pulse(a, lo, x.item.bpm || x.audio?.bpm || 0); if (p) g = { bpm: p.bpm, one: p.one % (240 / p.bpm), weak: p.force < .12 }; }
    if (!alive()) return false; const e = S[side]; e.dur = n / RATE; e.parts = all; e.grid = g; e.trim = clamp(.13 / Math.sqrt(Math.max(power, 1e-6)), .5, 2.2); e.cues = was?.cues || e.cues; e.cue = was?.cue ?? g?.one ?? 0; e.ear = ear.some((k) => k.kind !== 'bajo') ? ear : null; e.heard = was?.key || null; e.chords = chordsOf(x, g) || (was?.ch ? { half: was.ch.split(' '), lead: was.lead, bar: was.bar } : null); if (only?.length) e.parts = e.parts.map((p) => ({ ...p, on: only.includes(p.id) })); e.status = 'listo'; e.say = '';
    list.forEach(([, ch]) => node.port.postMessage({ i, stem: ch }, ch.map((c) => c.buffer))); speed(side); if (only?.length) tell({ i, gains: e.parts.map((p) => (p.on ? 1 : 0)) }); tell({ i, seek: e.cue * RATE }); last.d[i] = { at: e.cue * RATE, v: 0, on: false }; knobs(side); keep(side); lead(); rest(); if (S[other(side)].band || (S.letra && words(side).length)) hearChords(side); bump(); return true;
  } catch (err) { if (!alive()) return false; if (!err?.says) console.warn('consola', err); S[side] = { ...empty(), ...k, song: x, status: 'error', say: err?.says || 'No pude abrir esta canción. Prueba con otra.' }; bump(); return false; }
}
// Dónde ponerla cuando no dicen en cuál plato: el vacío, y si no, el que está quieto.
export const freeSide = () => SIDES.find((s) => !S[s].song) || SIDES.find((s) => !S[s].on) || 'B';

// ── Tocar ──
export async function toggle(side) {
  const d = S[side], i = idx(side), o = S[other(side)]; if (d.status !== 'listo') return; if (d.on) { d.on = false; tell({ i, on: false }); quietBand(side); lead(); rest(); return bump(); }
  await wake(); if (d.band) { bandStart(side); tell({ i, seek: 0 }); } else if (at(side) >= d.dur - .05) tell({ i, seek: 0 }); d.on = true; const m = [{ i, on: true }]; if (d.sync && o.on) m.push({ i, match: 1 - i }); else if (S.beat && !o.on && d.grid) m.push({ i, match: 2 }); if (d.band) m.push({ i, loop: 16 * d.fold }); tell(m); lead(); bump();
}
export function cue(side) { const d = S[side], i = idx(side); if (d.status !== 'listo' || d.band) return; if (d.on) { d.on = false; d.loop = 0; tell([{ i, on: false }, { i, loop: 0 }, { i, seek: d.cue * RATE }]); lead(); rest(); } else if (Math.abs(at(side) - d.cue) > .03) { d.cue = at(side); keep(side); } bump(); }
export function seek(side, t) { const d = S[side]; if (d.status !== 'listo' || d.band) return; t = clamp(t, 0, d.dur); d.loop = 0; tell([{ i: idx(side), loop: 0 }, { i: idx(side), jump: t * RATE, keep: true }]); bump(); }
export function loop(side, n) { const d = S[side]; if (!d.grid || d.status !== 'listo' || d.band) return; d.loop = d.loop === n ? 0 : n; tell({ i: idx(side), loop: d.loop }); bump(); }
export function pad(side, n) { const d = S[side]; if (d.status !== 'listo') return; if (d.band) return bandAsk(side, B.ACTS[n]); if (d.cues[n] == null) { let t = at(side); if (d.grid) { const q = beatOf(side); t = Math.max(0, Math.round((t - d.grid.one) / q) * q + d.grid.one); } d.cues = d.cues.map((c, k) => (k === n ? t : c)); keep(side); } else { const r = ringOf(side); if (r && (d.cues[n] < r[0] || d.cues[n] >= r[1])) d.loop = 0; tell({ i: idx(side), jump: d.cues[n] * RATE, keep: true }); } bump(); }
export function unpad(side, n) { const d = S[side]; d.cues = d.cues.map((c, k) => (k === n ? null : c)); keep(side); bump(); }
export function part(side, id) { const d = S[side]; if (d.band) { d.band.off = { ...d.band.off, [id]: !d.band.off[id] }; crew[side]?.level(d.band.live, d.band.off); return bump(); } d.parts = d.parts.map((p) => (p.id === id ? { ...p, on: !p.on } : p)); tell({ i: idx(side), gains: d.parts.map((p) => (p.on ? 1 : 0)) }); bump(); }
export const hand = { async grab(side) { if (S[side].status !== 'listo' || S[side].band) return false; await wake(); tell({ i: idx(side), grab: true }); return true; }, turn: (side, sec) => tell({ i: idx(side), turn: sec * RATE }), drop: (side) => { tell({ i: idx(side), drop: true }); rest(); } };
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
  [0, 1].forEach((k) => { const r = who(k) && S[SIDES[k]].on && !S[SIDES[k]].band ? rev : 0; if (r || revOn[k]) m.push({ i: k, reverse: r }); revOn[k] = !!r; }); [0, 1, 2].forEach((k) => m.push({ i: k, gate: who(k) ? gate : null })); SIDES.forEach((s, k) => { if (S[s].band) S[s].band.gate = who(k) ? gate : null; }); tell(m);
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
const MAX = 3600; let blobs = [], piece = [], frames = 0, done = null; const own = {};
// En la aplicación de Windows y Mac la sesión va al disco segundo a segundo (sesiones.js): no llena la memoria, no tiene tope y se recupera si se va la luz.
let disk = null; const AX = () => (S.axFx === TECLADO ? 'teclas' : 'guitarra');
function toDisk(pista, en, b) { const d = disk, k = own[pista]; if (k && S[pista]?.on) { k.late = Math.round(lateness(pista) * RATE); k.role = pista === 'mic' ? 'voz' : AX(); } d.go = d.go.then(() => (d.bad ? null : Z.disco().escribe({ id: d.id, pista, en: en / 2, datos: b.buffer, papel: k?.role, tarde: k?.late }))).catch((e) => { console.warn('sesión', e); d.bad = e?.code || 'disco'; if (S.rec) record(); }); }
function onTape({ data }) { if (disk) { const en = frames * 2; frames += data.b.length / 2; if (data.b.length) toDisk('musica', en, data.b); if (data.last) done?.(); return; } piece.push(data.b); frames += data.b.length / 2; if (piece.length >= 20 || data.last) { blobs.push(new Blob(piece)); piece = []; } if (data.last) done?.(); else if (frames > MAX * RATE && S.rec) record(); }
const guard = (e) => { e.preventDefault(); e.returnValue = ''; };
export const recTime = () => (S.rec ? frames / RATE : 0);
export async function record() {
  if (S.saving || S.gauge?.busy) return null; if (!S.rec) { if (Z.disco()) { S.saving = true; bump(); try { await wake(); disk = { id: (await Z.disco().empieza()).id, go: Promise.resolve(), bad: '', own: null }; } catch (e) { console.warn('sesión', e); S.saving = false; await M.confirm('No pude empezar a grabar en tu disco. Revisa que tenga espacio libre.'); rest(); bump(); return null; } S.saving = false; Object.values(own).forEach((o) => { o.n = 0; o.late = 0; }); Z.look(); } else await wake(); blobs = []; piece = []; frames = 0; Object.values(own).forEach((o) => { o.blobs = []; }); S.rec = { since: Date.now(), own: { mic: !!S.mic?.on, ax: !!S.ax?.on } }; if (disk) disk.own = S.rec.own; tape.port.postMessage({ on: true }); Object.values(own).forEach((o) => o.node.port.postMessage({ on: true })); addEventListener('beforeunload', guard); bump(); return null; }
  const who = S.rec.own, late = { mic: lateness('mic'), ax: lateness('ax') }, axRole = AX(); S.rec = null; S.saving = true; bump(); const end = Promise.all([new Promise((r) => { done = r; }), ...Object.values(own).map((o) => new Promise((r) => { o.done = r; }))]); tape.port.postMessage({ on: false }); Object.values(own).forEach((o) => o.node.port.postMessage({ on: false })); await end; removeEventListener('beforeunload', guard); if (disk) return diskEnd();
  let three = null; const mine = ['mic', 'ax'].filter((k) => who[k]); if (mine.length && frames > RATE) try { three = await together(new Blob(blobs), mine.map((k) => ({ role: k === 'mic' ? 'voz' : axRole, blob: new Blob(own[k].blobs), late: Math.round(late[k] * RATE) }))); } catch (e) { console.warn('canales', e); } Object.values(own).forEach((o) => { o.blobs = []; });
  const blob = new Blob([wavHead(frames), ...(three ? three.mix : blobs)], { type: 'audio/wav' }), when = new Date(), L = leader(), dur = frames / RATE; blobs = []; if (dur < 1) { S.saving = false; bump(); return null; }
  const title = 'Mezcla del ' + when.toLocaleDateString('es', { day: 'numeric', month: 'long' }) + ', ' + when.toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' }), bpm = L && S[L].grid ? Math.round(bpmOf(L) * 100) / 100 : undefined, r = await M.addAudio({ title, blob, dur, bpm, mix: true }); if (three) try { await keepApart(r.id, title, three, dur, bpm, L ? keyOf(L) : null); } catch (e) { console.warn('voz', e); }
  S.tape = { id: r.id, title, apart: !!three }; S.saving = false; rest(); bump(); return r.id;
}

async function diskEnd() {
  const d = disk, L = leader(), dur = frames / RATE, bpm = L && S[L].grid ? Math.round(bpmOf(L) * 100) / 100 : undefined; await d.go; disk = null; if (dur < 1) { S.saving = false; rest(); bump(); return null; }
  try { const { a, away } = await Z.keep(d.id, Z.nameFor(new Date()), { bpm, key: L ? keyOf(L) || undefined : undefined }); S.tape = { id: a.id, title: a.title, far: a.dur > Z.LARGA };
    Z.T.fresh = { id: a.id, say: d.bad ? (d.bad === 'ENOSPC' ? 'Se llenó el disco y la grabación paró ahí. Lo que alcanzó a entrar está completo.' : 'El disco dejó de responder y la grabación paró ahí. Lo que alcanzó a entrar está guardado.') : away ? 'No pude usar la carpeta que escogiste. La sesión quedó en la carpeta propia del programa; con «Ver en la carpeta» la encuentras.' : '' };
  } catch (e) { console.warn('sesión', e); await Z.look(); await M.confirm('La sesión está en tu disco, pero no pude terminar de guardarla. Libera espacio y guárdala desde Librería, Sesiones.'); }
  S.saving = false; rest(); bump(); return S.tape?.id || null;
}
// Para abrir una sesión en el DAW con sus canales: se arman con lo que quedó por separado en el disco.
export async function apart(a) {
  const one = await Promise.all(a.apart.map(async (role, i) => { const b = await Z.disco().aparte(a.disk.id, i), mono = role !== 'musica', x = new Int16Array(await b.slice(80, b.size).arrayBuffer()), n = mono ? x.length : x.length / 2, f = flac(RATE, n), step = RATE * 5; for (let p = 0; p < n; p += step) { const k = Math.min(step, n - p), L = new Int16Array(k), R = mono ? L : new Int16Array(k); for (let q = 0; q < k; q++) { L[q] = mono ? x[p + q] : x[2 * (p + q)]; if (!mono) R[q] = x[2 * (p + q) + 1]; } f.add(L, R); await pause0(); } return { role, blob: f.end() }; }));
  await keepApart(a.id, a.title, { stems: one }, a.dur, a.bpm, a.key || null);
}
// Junta la música con lo que entró por cable o micrófono. Eso llega tarde lo que tarda el sonido en salir y volver a entrar: se corre a su sitio.
async function together(music, list) {
  const n = music.size / 4, step = RATE * 5, mix = [], a = flac(RATE, n), out = list.map(() => flac(RATE, n)), read = async (f, from) => { const o = new Int16Array(step * 2), x = new Int16Array(await f.slice(Math.max(0, from) * 4, Math.max(0, from + step) * 4).arrayBuffer()); o.set(x, Math.max(0, -from) * 2); return o; };
  for (let p = 0; p < n; p += step) {
    const k = Math.min(step, n - p), m = await read(music, p), v = await Promise.all(list.map((l) => read(l.blob, p + l.late))), o = new Int16Array(k * 2), L = new Int16Array(k), R = new Int16Array(k), solo = list.map(() => new Int16Array(k));
    for (let i = 0; i < k; i++) { L[i] = m[2 * i]; R[i] = m[2 * i + 1]; let sum = 0; v.forEach((x, q) => { solo[q][i] = x[2 * i]; sum += x[2 * i + 1]; }); for (const c of [0, 1]) { const y = (m[2 * i + c] + sum) / 32768, z = Math.abs(y); o[2 * i + c] = (z < .8 ? y : Math.sign(y) * (.8 + .2 * Math.tanh((z - .8) / .2))) * 32767; } }
    mix.push(new Blob([o])); a.add(L, R); out.forEach((f, q) => f.add(solo[q], solo[q])); await pause0();
  }
  return { mix, stems: [{ role: 'musica', blob: a.end() }, ...out.map((f, q) => ({ role: list[q].role, blob: f.end() }))] };
}
// La misma mezcla, con cada cosa separada: queda en Karaokes y es la que se abre en el DAW con sus canales.
async function keepApart(from, title, t, dur, bpm, key) {
  const db = await new Promise((ok, no) => { const r = indexedDB.open('s936_karaoke', 1); r.onupgradeneeded = () => { r.result.createObjectStore('songs', { keyPath: 'id' }); r.result.createObjectStore('audio'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), id = 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), x = db.transaction(['songs', 'audio'], 'readwrite');
  t.stems.forEach((q, i) => x.objectStore('audio').put(q.blob, id + '/' + i)); x.objectStore('songs').put({ id, from, title, artist: '', cover: '', dur, bpm: bpm || null, key: key || null, used: Date.now(), stems: t.stems.map((q) => ({ role: q.role })), vols: {}, tone: 0, speed: 1, lang: '', sheet: '', heard: [], lines: [] });
  await new Promise((ok, no) => { x.oncomplete = ok; x.onerror = x.onabort = () => no(x.error); }); db.close(); window.Studio936Library.karaokesChanged?.();
}

// ── La voz de quien canta ──
const lateOf = (track) => (ctx ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) : 0) + (track?.getSettings?.().latency || .01);
function me() { if (!N) return; const v = N.voz, on = S.mic?.on ? 1 : 0; glide(v.in.gain, (S.micVol / 80) ** 2); glide(v.eco.gain, S.me === 'eco' ? .55 : 0); glide(v.sala.gain, S.me === 'sala' ? 1.1 : 0); glide(v.mon.gain, on && S.me !== 'no' ? 1 : 0); const L = leader(); v.d.delayTime.value = Math.min(.9, (L && bpmOf(L) ? 60 / bpmOf(L) : .5) * .75); }
// El retraso medido en este equipo, por entrada. Si después cambia la salida (otros audífonos), se corrige con lo que el navegador diga que cambió.
const DELAY = 's936_consola_retraso_v1', outNow = () => (ctx?.outputLatency || 0) + (ctx?.baseLatency || 0);
export const measured = (k) => { const m = S[k]?.on && read(DELAY)[S[k].name || 'mic']; return m ? Math.max(0, m.late + outNow() - m.out) : null; };
const lateness = (k) => measured(k) ?? S[k]?.late ?? lateOf(null);
// Suenan ocho barridos cortos, entran otra vez por el micrófono y se compara dónde quedó cada uno en las dos cintas de la grabación.
export async function gauge() {
  if (!S.mic?.on || S.rec || S.saving || S.gauge?.busy) return; if (last.d.some((d) => d.on)) { S.gauge = { no: 'Pausa la música para medir' }; return bump(); }
  S.gauge = { busy: true }; bump(); await wake(); const n = Math.round(.03 * RATE), buf = ctx.createBuffer(1, n, RATE), x = buf.getChannelData(0), T = own.mic; for (let i = 0; i < n; i++) { const t = i / RATE; x[i] = .7 * Math.sin(2 * Math.PI * (900 * t + 70000 * t * t)) * Math.sin(Math.PI * i / n) ** 2; }
  try {
    blobs = []; piece = []; frames = 0; T.blobs = []; tape.port.postMessage({ on: true }); T.node.port.postMessage({ on: true }); const g = ctx.createGain(); g.connect(N.limit); for (let k = 0; k < 8; k++) { const q = ctx.createBufferSource(); q.buffer = buf; q.connect(g); q.start(ctx.currentTime + .3 + k * .6); }
    await new Promise((ok) => setTimeout(ok, 5600)); const end = Promise.all([new Promise((ok) => { done = ok; }), new Promise((ok) => { T.done = ok; })]); tape.port.postMessage({ on: false }); T.node.port.postMessage({ on: false }); await end; g.disconnect();
    const late = compare(new Int16Array(await new Blob(blobs).arrayBuffer()), new Int16Array(await new Blob(T.blobs).arrayBuffer()), x); if (late == null) S.gauge = { no: 'No oí los golpes. Acerca los audífonos al micrófono' }; else { localStorage.setItem(DELAY, JSON.stringify({ ...read(DELAY), [S.mic?.name || 'mic']: { late: late / RATE, out: outNow() } })); S.gauge = null; }
  } catch (e) { console.warn('retraso', e); S.gauge = { no: 'No pude medir. Prueba otra vez' }; }
  blobs = []; T.blobs = []; bump();
}

// Abre o cierra una entrada: 'mic' es la voz y 'ax' lo que se toca.
async function plug(k, to, title, no) {
  const was = S[k]; if (was?.busy) return; if (was?.on) { was.src.disconnect(); was.stream.getTracks().forEach((t) => t.stop()); S[k] = null; me(); board(); rest(); return bump(); }
  S[k] = { busy: true }; bump(); let stream = null;
  try { await wake(); const way = window.Studio936Entrada, open = k === 'ax' || S.ax?.on ? way.ask : way.open; stream = await open({ title, go: 'Usar esta' }); if (stream) { const src = ctx.createMediaStreamSource(stream), t = stream.getAudioTracks()[0]; src.connect(N[to].in); S[k] = { on: true, src, stream, name: way.name(stream), late: lateOf(t) }; S.gauge = null; if (S.rec) S.rec.own[k] = true; t.onended = () => { if (S[k]?.stream === stream) plug(k); }; } else S[k] = null; }
  catch (e) { console.warn(title, e); stream?.getTracks().forEach((t) => t.stop()); S[k] = { no }; } me(); board(); bump();
}
export const mic = () => plug('mic', 'voz', '¿Por dónde entra tu voz?', 'No pude abrir el micrófono. Revisa el permiso en el candado de la dirección.');
export const cable = () => plug('ax', 'ax', '¿Por dónde entra tu instrumento?', 'No pude abrir esa entrada. Revisa el cable y el permiso.');
// Con qué suena lo que entra por cable: los pedales del estudio, o tal cual si es un teclado.
const TECLADO = 'Teclado'; export const SONIDOS = () => ['Guitarra limpia', ...window.Studio936Pedales.names('guitarra').filter((n) => n !== 'Limpia'), TECLADO, 'Sin efectos'];
function board() { if (!N) return; const a = N.ax, on = S.ax?.on, L = leader(), bpm = Math.round((L && bpmOf(L)) || 110), name = S.axFx === 'Guitarra limpia' ? 'Limpia' : S.axFx, P = window.Studio936Pedales; glide(a.in.gain, (S.axVol / 80) ** 2); glide(a.mon.gain, on && S.axHear ? 1 : 0); if (a.now === name) return; a.now = name; if (a.to) { a.in.disconnect(a.to); const old = a.end; glide(old.gain, 0); setTimeout(() => old.disconnect(), 300); } a.end = ctx.createGain(); a.end.connect(a.mix); a.to = [TECLADO, 'Sin efectos'].includes(name) ? a.end : P.offline(ctx, 'guitarra', P.preset('guitarra', name), bpm, a.end); a.in.connect(a.to); }
export function axFx(v) { S.axFx = v; mine_(); board(); bump(); }
export function axVol(v) { S.axVol = clamp(v, 0, 100); mine_(); board(); bump(); }
export function axHear() { S.axHear = !S.axHear; mine_(); board(); bump(); }
export function hearMe(v) { S.me = v; mine_(); me(); bump(); }
export function micVol(v) { S.micVol = clamp(v, 0, 100); mine_(); me(); bump(); }
export function showWords(v) { S.letra = v; mine_(); bump(); }
export function wordsFrom(v) { S.words = v; bump(); }

// La letra de lo que está puesto en un plato, si la tiene.
const texts = new WeakMap();
export function words(side) {
  const x = S[side].song; if (!x || S[side].band || S[side].status !== 'listo') return []; if (texts.has(x)) return texts.get(x); let l = [];
  if (x.kind === 'karaokes') l = fromKaraoke(x.item.lines); else { const k = x.kind === 'audios' ? M.karaokeOf?.(x.item) : null; if (k?.lines?.length) l = fromKaraoke(k.lines); else if (x.kind === 'compositions') l = fromSong(x.item.project, x.parts); }
  texts.set(x, l); return l;
}
export function wordSide() { const has = SIDES.filter((s) => words(s).length); if (has.includes(S.words)) return S.words; const L = leader(); return has.includes(L) ? L : has.find((s) => S[s].on) || has[0] || null; }

// ── La banda en un plato ──
// Es un plato como los otros, con una pista en silencio que lleva la cuenta: por eso se iguala, se frena y se mezcla igual. Los músicos tocan encima (banda.mjs).
const crew = {}; let ticking = 0; const O = () => window.Studio936Orquesta, R = () => window.Studio936Ritmos, LOUD = { afrobeats: 1.19, ballad: 1.36, blues: 1.3, bolero: 1.18, bossa: 1.36, cumbia: 1.26, deephouse: 1.17, dembow: 1.1, despecho: 1.2, dnb: .81, dubstep: .95, electro: .89, eurotrance: .76, funk: 1.36, house: 1.12, jazz: 1.36, metal: .79, nortena: 1.3, pop: 1.36, reggae: 1.4, rock: 1.23, salsa: .93, techno: 1.1, trance: .97 }; // medidos, para que todas suenen igual de fuerte que una canción
export const itemKey = (x) => { if (!x || x.kind === 'banda') return null; const c = x.kind === 'compositions' && x.item.project?.clave; return c && Number.isFinite(c.root) ? { pc: c.root, minor: !!c.minor } : x.kind !== 'compositions' && x.item.key?.pc !== undefined ? { pc: ((x.item.key.pc % 12) + 12) % 12, minor: !!x.item.key.minor } : null; };
export const songKey = (side) => (S[side].song && !S[side].band ? itemKey(S[side].song) || S[side].heard : null);
// La clave de un plato. La banda usa la de la canción del otro plato, o la que se le escoja.
export function keyOf(side) { const d = S[side]; return d.band ? (d.band.src === 'song' && songKey(other(side))) || d.band.key : songKey(side); }
export const follows = (side) => { const d = S[side], o = S[other(side)]; return !!d.band && d.band.src === 'song' && !!o.song && !o.band; };
function chordsOf(x, g) {
  const born = x.kind === 'compositions' ? (x.audio?.made === x.id ? x.item : null) : window.Studio936Library.bornFrom(x.kind === 'karaokes' ? 'karaoke' : 'audio', x.id), p = born?.project, half = p && B.written(p); if (!half || !p.bpm) return null;
  const t = born === x.item ? null : Object.values(p.canales?.takes || {}).flat().filter(Boolean).sort((a, b) => a.groupIndex - b.groupIndex)[0]; return { half, mine: true, bar: 240 / p.bpm, lead: t ? Math.max(0, t.startSec - t.clips[0].startSec) : 0 };
}
// Oye los acordes de la canción con el mismo oído del estudio. Una sola vez: quedan guardados.
export async function hearChords(side) {
  const d = S[side]; if (!d.grid || d.band || d.chords || d.hearing || !d.ear) return; d.hearing = true; bump(); const bar = 240 / d.grid.bpm, one = d.grid.one % bar, lead = one < .02 ? 0 : bar - one;
  try { const r = await window.Studio936Oido.hear({ parts: d.ear, voice: null, words: [], lang: 'es', grid: { lead, bar, bars: Math.ceil((lead + d.dur) / bar - .02) }, key: itemKey(d.song), waltz: null }); if (S[side] !== d) return; if (r.half) { const half = B.fill(r.half.map((c) => c?.name || '')); if (half.some(Boolean)) d.chords = { half, lead, bar }; } if (r.key) d.heard = { pc: ((r.key.pc % 12) + 12) % 12, minor: !!r.key.minor }; keep(side); } catch (e) { console.warn('acordes', e); d.ear = null; }
  d.hearing = false; bump();
}
const quietBand = (side) => crew[side]?.hush();
export const bandCast = (style) => O().castFor(style, 'drums', O().dump().styles?.[style]);
export async function loadBand(side, style) {
  const d = S[side], o = S[other(side)], i = idx(side); if (d.band) { if (d.band.style === style) return; const mine = d.band.want = style; d.band.busy = true; bump(); await prepare(style); if (S[side] !== d || d.band.want !== mine) return; Object.assign(d.band, { style, busy: false }); d.song = bandSong(style); if (!d.on) dress(d.band); return bump(); } // cambia de ritmo sin parar: entra en el compás que viene
  const mine = ++turn[side], k = { vol: d.vol, alto: d.alto, medio: d.medio, grave: d.grave, filtro: d.filtro }; S[side] = { ...empty(), ...k, hold: false, song: bandSong(style), status: 'cargando', say: 'Llamando a los músicos', band: { style, live: style, force: 1, off: {}, src: 'song', loop: 0, key: { pc: 9, minor: true }, now: null, bar: 0 } }; bump();
  try {
    await wake(); tell({ i, load: true }); lead(); await prepare(style); if (turn[side] !== mine) return; const e = S[side], to = bpmOf(other(side)), own = B.bpmFor(style); crew[side] = crew[side] || B.group(ctx, N.line[i].trim); dress(e.band);
    // Se cuenta al tempo de la canción; si está muy lejos de su ritmo, al doble o a la mitad.
    e.grid = { bpm: to ? to * fold(to, own) : own, one: 0 }; e.dur = 64 * 60 / e.grid.bpm; e.trim = LOUD[style] || 1; e.status = 'listo'; e.say = ''; node.port.postMessage({ i, stem: [new Int16Array(Math.ceil(e.dur * RATE) + 4)] }); if (to) { e.sync = true; o.sync = false; chase(side); } speed(side); last.d[i] = { at: 0, v: 0, on: false }; knobs(side); lead(); rest(); hearChords(other(side));
  } catch (err) { console.warn('banda', err); if (turn[side] === mine) S[side] = { ...empty(), ...k, status: 'error', say: 'No pude traer a la banda. Prueba otra vez.' }; } bump();
}
const bandSong = (style) => ({ ...seeAlbum({ id: 'banda-' + style, name: B.nameOf(style) }), kind: 'banda', id: 'banda-' + style, style, title: B.nameOf(style), sub: 'Banda del estudio, en vivo', item: {} });
const prepare = (style) => Promise.all([B.tune(ctx, Object.values(bandCast(style))), B.kits(ctx, style, R())]);
function dress(b) { b.live = b.style; b.off = {}; b.act = null; b.cast = bandCast(b.style); b.players = B.players(b.style, b.cast, O()); b.mem = {}; }
function bandStart(side) { const b = S[side].band; b.n = null; b.bar = 0; b.mem = {}; b.act = null; b.over = false; b.live = b.style; clearInterval(ticking); ticking = setInterval(tick, 25); }
export function bandAsk(side, kind) { const b = S[side].band; if (!b || !S[side].on) return; b.act = b.act?.kind === kind ? null : B.ask(kind, b.bar, b.s || 0); bump(); }
export function bandForce(side, n) { S[side].band.force = n; bump(); }
// De dónde salen los acordes: la canción del otro plato, o una vuelta fija.
export function bandChords(side) { const b = S[side].band, song = !!S[other(side)].song && !S[other(side)].band; if (b.src === 'song' && song) { b.src = 'loop'; b.key = songKey(other(side)) || b.key; b.loop = 0; } else { b.src = 'loop'; b.loop++; if (b.loop >= B.LOOPS) { b.loop = 0; if (song) b.src = 'song'; } } bump(); }
export function bandKey(side, key) { S[side].band.key = key; bump(); }
// La onda que se dibuja de la banda, y desde qué compás.
export function look(side) { const b = S[side].band, k = b.live + b.force + JSON.stringify(b.off); if (b.seen !== k) { b.seen = k; b.wave = B.look(b, O(), R()); } return b.wave; }
const place = (i, t) => last.d[i].at / RATE + (t - last.t) * last.d[i].v;
function chordNow(side, t, bar, s) {
  const b = S[side].band, o = S[other(side)], j = idx(other(side)), v = last.d[idx(side)].v || 1, six = 15 / S[side].grid.bpm / v; if (follows(side) && o.chords && o.on && last.d[j].v > 0) return B.place(o.chords, place(j, t), six * last.d[j].v);
  const L = B.loop(keyOf(side), b.src === 'loop' ? b.loop : 0), k = bar % 4; return { chord: L[k], next: L[(k + 1) % 4], left: 16 - s, since: s };
}
// Lo que se muestra: ocho compases, con el que suena.
export function chart(side) {
  const b = S[side].band, o = S[other(side)]; if (follows(side) && o.chords) { const C = o.chords, k = Math.max(0, Math.floor((at(other(side)) + C.lead) / C.bar + .03)), from = Math.floor(k / 8) * 8; return { list: Array.from({ length: 8 }, (_, i) => { const a = C.half[(from + i) * 2], z = C.half[(from + i) * 2 + 1]; return a ? [a, z && z !== a ? z : ''] : null; }), at: k - from }; }
  const L = B.loop(keyOf(side), b.src === 'loop' ? b.loop : 0); return { list: [...L, ...L].map((x) => [x, '']), at: S[side].on ? b.shown % 8 : 0 };
}
function tick() {
  let any = false; SIDES.forEach((side) => {
    const d = S[side], b = d.band, i = idx(side), x = last.d[i]; if (!b || !d.on) return; any = true; if (!x.on || !(x.v > 0) || x.hand) return; const v = x.v, six = 15 / d.grid.bpm, all = 256, now = ctx.currentTime, pos = place(i, now) / six, far = document.hidden ? 1.4 : .14, near = (n) => { const q = (((n - pos) % all) + all) % all; return q > all / 2 ? q - all : q; };
    if (b.n == null || Math.abs(near(b.n)) > 24 + far * v / six) { b.n = ((Math.ceil(pos - .2) % all) + all) % all; }
    for (let guard = 0; guard < 40; guard++) {
      const gap = near(b.n) * six / v; if (gap > far) break; const s = b.n % 16, when = now + Math.max(0, gap); if (!s) { if (b.started) b.bar++; b.started = true; if (b.live !== b.style) { dress(b); crew[side].hush(); knobs(side); d.trim = LOUD[b.style] || 1; } } b.s = s; const c = chordNow(side, when, b.bar, s);
      if (gap > -.05) { const list = B.play({ ...b, style: b.live, get act() { return b.act; }, set act(a) { b.act = a; }, set force(f) { b.force = f; }, get force() { return b.force; }, set over(o) { b.over = o; }, set back(q) { b.back = q; }, get back() { return b.back; } }, b.bar, s, c, O(), R()); crew[side].play(b.live, list, s, when, six / v, b.off, 15 / (six / v)); crew[side].chop(b.gate, s, when, six / v); }
      if (!s) { const bar = b.bar, act = b.act; setTimeout(() => { b.shown = bar; bump(); }, Math.max(0, gap * 1000)); if (act !== b.act) bump(); } b.n = (b.n + 1) % all;
      if (b.over) { b.over = false; b.act = null; setTimeout(() => { if (S[side] === d && d.on) toggle(side); }, Math.max(0, gap * 1000)); break; }
    }
  }); if (!any) { clearInterval(ticking); ticking = 0; }
}

// ── Tocar en vivo encima ──
const held = new Map(); export const LIVE = [['sinteAncho', 'Sinte ancho', 60], ['stab', 'Golpe', 60], ['pluck', 'Notas con eco', 60], ['bajoSub', 'Bajo profundo', 36], ['colchon', 'Colchón', 57], ['rhodes70', 'Rhodes 70', 57], ['metales80', 'Metales 80', 60], ['lider80', 'Líder 80', 72], ['piano', 'Piano', 57], ['acordeon', 'Acordeón', 60], ['trombones', 'Trompetas', 60]];
S.sound = 'sinteAncho'; S.how = 'acordes'; S.liveVol = 70;
export const liveKey = () => { const L = leader(); return (L && keyOf(L)) || SIDES.map((s) => S[s].song && keyOf(s)).find(Boolean) || { pc: 9, minor: true }; };
export const liveSteps = () => B.steps(liveKey(), LIVE.find((l) => l[0] === S.sound)[2]);
export async function live(on) { S.live = on; if (on) { await wake(); glide(N.line[3].vol.gain, (S.liveVol / 82) ** 2); B.tune(ctx, LIVE.map((l) => l[0])); const L = leader(); if (L && !S[L].band && !songKey(L)) hearChords(L); } else { [...held.keys()].forEach(release); rest(); } bump(); }
export function sound(id) { S.sound = id; bump(); }
export function how(v) { S.how = v; bump(); }
export function liveVol(v) { S.liveVol = clamp(v, 0, 100); if (N) glide(N.line[3].vol.gain, (S.liveVol / 82) ** 2); bump(); }
export function press(id, notes, vel = .8) { if (!N || held.has(id)) return; if (ctx.state !== 'running') ctx.resume(); const L = leader(), v = vel * (notes.length > 1 ? .62 : .9); held.set(id, notes.map((n) => B.note(ctx, N.line[3].trim, N.line[3].trim, S.sound, n, 12, v, ctx.currentTime, L ? bpmOf(L) : 110))); bump(); }
export function release(id) { const l = held.get(id); if (!l) return; held.delete(id); l.forEach((h) => h?.stop(ctx.currentTime + .02)); bump(); }
export const isHeld = (id) => held.has(id);
export const pressStep = (k) => { const x = liveSteps()[k]; if (x) press('k' + k, S.how === 'acordes' && S.sound !== 'bajoSub' ? x.notes : [x.one]); };

// ── La cola ──
let serial = 0, moving = null, watch = 0;
export function partsOf(x) { if (x.kind !== 'karaokes') return []; const p = plan(x.item.stems.map((s) => s.role)), l = [...new Set([...p.use.map((i) => GROUP[x.item.stems[i].role] || 'resto'), ...(p.rest >= 0 ? ['resto'] : [])])]; return l.length > 1 ? Object.keys(PARTS).filter((k) => l.includes(k)) : []; }
export const bandItem = (style) => bandSong(style);
export function enqueue(x) { S.queue = [...S.queue, { n: ++serial, x, off: [] }]; if (S.auto) guardQueue(); bump(); }
export function dequeue(n) { S.queue = S.queue.filter((q) => q.n !== n); bump(); }
export function queuePart(n, id) { S.queue = S.queue.map((q) => { if (q.n !== n) return q; const off = q.off.includes(id) ? q.off.filter((o) => o !== id) : [...q.off, id]; return off.length < partsOf(q.x).length ? { ...q, off } : q; }); bump(); }
export function queueUp(n) { const k = S.queue.findIndex((q) => q.n === n); if (k > 0) { const l = [...S.queue]; [l[k - 1], l[k]] = [l[k], l[k - 1]]; S.queue = l; bump(); } }
export function auto(v) { S.auto = v; if (v) guardQueue(); bump(); }
export function crossBars(v) { S.cross8 = v; bump(); }
export const isMoving = () => moving;
// La que sigue entra en el plato libre, igualada y en el uno. pass: además se pasa sola de un plato al otro en `pass` compases.
export async function enter(n, pass) {
  const q = S.queue.find((k) => k.n === n); if (!q || moving) return; const was = leader() && S[leader()].on ? leader() : null, side = was ? other(was) : S.cross > 50 ? 'B' : 'A'; moving = { n, side }; bump();
  try {
    if (S[side].on) await toggle(side); const only = q.off.length ? [...partsOf(q.x).filter((p) => !q.off.includes(p)), ...(q.off.includes('resto') ? [] : ['resto'])] : null; if (S[side].band && q.x.kind !== 'banda') { quietBand(side); S[side].band = null; } await load(side, q.x, only); const d = S[side]; if (d.status !== 'listo') return; dequeue(n);
    if (was && S[was].on) { if (d.grid && S[was].grid && !d.sync) sync(side); if (pass) cross(was === 'A' ? 0 : 100); await toBar(was); } else if (pass) cross(side === 'A' ? 0 : 100); if (S[side] !== d || d.on) return; await toggle(side);
    if (was && pass) await slide(was, side, pass);
  } finally { moving = null; bump(); }
}
const barsLeft = (side) => { const d = S[side]; if (!d.grid) return (d.dur - at(side)) / 2; return d.band ? 32 - d.band.bar : (d.dur - at(side)) / (beatOf(side) * 4); };
const toBar = (side) => new Promise((ok) => { const go = () => { const d = S[side]; if (!d.on || !d.grid) return ok(); const q = beatOf(side) * 4, left = (q - ((((at(side) - d.grid.one) % q) + q) % q)) / (1 + d.pct / 100); if (left < .05) return ok(); setTimeout(left < .3 ? ok : go, left < .3 ? left * 1000 - 12 : 100); }; go(); });
function slide(from, to, bars) { return new Promise((ok) => { const a = from === 'A' ? 0 : 100, sec = bars * 240 / (bpmOf(from) || bpmOf(to) || 110), t0 = performance.now(); let own = a; const go = async () => { const k = Math.min(1, (performance.now() - t0) / 1000 / sec); if (Math.abs(S.cross - own) > 1.5) return ok(); // la persona tomó el control: manda ella
  own = a + (100 - 2 * a) * k; cross(own); if (k < 1 && S[from].on) return setTimeout(go, 40); cross(100 - a); own = 100 - a; if (S[from].on) await toggle(from); if (S[to].sync) { S[to].sync = false; lead(); } ok(); }; go(); }); }
function guardQueue() { clearInterval(watch); watch = setInterval(() => { if (!S.auto) return clearInterval(watch); const q = S.queue[0], L = leader(); if (!q || moving) return; if (!L || !S[L].on) { if (!S.A.on && !S.B.on) enter(q.n, S.cross8); } else if (!S[other(L)].on && barsLeft(L) <= S.cross8 + 2) enter(q.n, S.cross8); }, 250); }

// ── Teclados y controles MIDI ── Se tocan los de la pantalla y después el del aparato: quedan juntos y se guardan en este equipo.
let access = null, map = read(MIDI), ports = [];
const names = () => (access ? [...access.inputs.values()].filter((p) => p.state !== 'disconnected' && !/through/i.test(p.name || '')) : []);
function hook() { ports.forEach((p) => p.removeEventListener('midimessage', onMidi)); ports = names(); ports.forEach((p) => p.addEventListener('midimessage', onMidi)); S.midi = { ports: ports.map((p) => p.name || 'MIDI') }; bump(); }
export async function midi() { if (!navigator.requestMIDIAccess) { S.midi = { no: 'Este navegador no recibe MIDI. Usa Chrome o Edge en el computador.' }; return bump(); } try { access = await navigator.requestMIDIAccess(); access.onstatechange = hook; hook(); } catch (_) { S.midi = { no: 'Falta el permiso para el MIDI: ábrelo en el candado de la dirección.' }; bump(); } }
export async function midiIfAllowed() { try { if ((await navigator.permissions.query({ name: 'midi' })).state === 'granted') await midi(); } catch (_) {} }
export function onMidi({ data }) {
  const [st, n, v] = data, kind = st >> 4, off = kind === 8 || (kind === 9 && !v); if (![8, 9, 11, 14].includes(kind)) return; const key = (kind === 8 ? 9 : kind) + ':' + (st & 15) + (kind === 14 ? '' : ':' + n), val = kind === 14 ? ((v << 7) + n) / 16383 : v / 127;
  if (S.learn) { if (S.picked && !off) { for (const k in map) if (map[k] === S.picked) delete map[k]; map[key] = S.picked; write(MIDI, map); S.heard = S.picked; S.picked = ''; bump(); } return; } if (map[key]) act(map[key], val, kind === 11 ? 'cc' : kind === 14 ? 'cc' : off ? 'off' : 'on'); else if (kind < 10 && S.live) off ? release('m' + n) : press('m' + n, [n], .35 + val * .65);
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
export async function leave() { S.auto = false; if (S.rec) await record(); if (S.mic?.on) mic(); if (S.ax?.on) cable(); live(false); SIDES.forEach((s, i) => { if (S[s].on) { S[s].on = false; tell({ i, on: false }); } quietBand(s); }); S.stay = false; if (S.fxOn) { S.fxOn = false; effect(); } if (S.beat) { beatTurn++; S.beat = null; tell({ i: 2, on: false }); } if (S.learn) teach(false); rest(); bump(); }
export function free() { SIDES.forEach((s, i) => { turn[s]++; tell({ i, load: true }); S[s] = { ...empty() }; }); bump(); }
export { FPS };
