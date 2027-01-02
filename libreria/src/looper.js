// El Looper por dentro: graba vueltas, las repite todas con el mismo reloj, y arma la canción. La pantalla está en Looper.jsx y las cuentas en vueltas.mjs.
// Todo suena en el audio del estudio (window.__studio936AudioCtx): así sirven sus instrumentos, su batería y las entradas de siempre.
import { PAD, guess, samples, lay, turn, peak, peaks, song, sections } from './vueltas.mjs';
import { CHORDS, lift, keyOf, shape, wrap, pad, noteName } from './canta.mjs';

const W = window, KEY = 's936_looper_v1', PEDAL = 's936_looper_pedal_v1', LATE = 's936_capas_gusto_v1', SONGS = 's936_looper_cancion_v1', HOW = 's936_looper_como_v1', CELLS = 192;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (_) { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };
const T = () => W.Studio936TrackRecorder, B = () => W.Studio936AppBridge, chart = () => W.Studio936SuiteProChart, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Los instrumentos: nombre, dibujo, sonido, cómo se toca por costumbre, canal del estudio y color.
export const INST = { bateria: ['Batería', 'bateria', '', 'toca', 'bateria', 'bateria', '#ff7d6b'], bajo: ['Bajo', 'bajo', 'bass', 'micro', 'bajo', 'bajo', '#ffc24b'], guitarra: ['Guitarra', 'guitarra', 'guitarElectric', 'micro', 'guitarra', 'guitarra', '#26e8e0'], rhodes: ['Rhodes', 'teclado', 'rhodes', 'toca', 'tecladomidi', 'teclas', '#a88bff'], voz: ['Voz', 'voz', '', 'micro', 'voz', 'voz', '#ff8fc4'], piano: ['Piano', 'piano', 'piano', 'toca', 'piano', 'piano', '#7fb8ff'], sinte: ['Sinte', 'teclado', 'synth', 'toca', 'sintetizador', 'teclas', '#c9ef6a'], cuerdas: ['Cuerdas', 'cuerdas', 'cuerdas', 'toca', 'violin', 'cuerdas', '#f0a878'], vientos: ['Vientos', 'trumpet', 'metales', 'toca', 'saxo', 'metales', '#ffd98a'], otro: ['Otro', 'otro', 'piano', 'micro', 'otro', 'otros', '#b9cbd0'] };
export const SOUNDS = { bajo: ['bass', 'contrabajo', 'bajoSub', 'bajoUrbano', 'bajoAcido', 'bajoReese', 'bajoWobble', 'bajo70', 'bajo80'], guitarra: ['guitarElectric', 'guitar', 'guitarSteel', 'lead', 'ukulele', 'banjo', 'tres', 'tipleSolo', 'tiple'], rhodes: ['rhodes', 'rhodes70', 'rhodesFase', 'clavi', 'cristal80', 'epiano', 'organ'], piano: ['piano', 'epiano'], sinte: ['synth', 'stab', 'pluck', 'colchon', 'metales80', 'lider80', 'campanas80', 'colchon80', 'cuerdas70'], cuerdas: ['cuerdas', 'violin', 'cello'], vientos: ['metales', 'trumpet', 'sordina', 'sordinaRecta', 'trombones', 'sax', 'acordeon', 'gaita', 'gaitaMacho', 'millo'], otro: ['piano', 'acordeon', 'organ'] };
export const soundName = (v) => [...(document.getElementById('instrumentSelect')?.options || [])].find((o) => o.value === v)?.textContent.trim() || v;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const track = (kind, list = []) => { const same = list.filter((t) => t.kind === kind).length, free = list.map((t) => t.c), c = INST[kind][6]; return { fit: 'suave', full: false, up: 0, own: false, id: 't' + uid(), kind, name: INST[kind][0] + (same ? ' ' + (same + 1) : ''), src: INST[kind][3], ch: 0, inst: INST[kind][2], c: free.includes(c) ? ['#7fb8ff', '#c9ef6a', '#f0a878', '#ffd98a', '#b9cbd0', '#ff8fc4'].find((x) => !free.includes(x)) || c : c, vol: .8, mute: false, turn: '', k: 1, layers: [], redo: [], buf: null, wave: null }; };
const fresh = () => { const l = []; ['bateria', 'bajo', 'guitarra', 'rhodes', 'voz'].forEach((k) => l.push(track(k, l))); return l; };

// Cómo se graba cada pista: 'canta' (con la boca), 'toca' (con un sonido del estudio) o 'micro' (tal como entra). Las dos primeras opciones necesitan un sonido; 'canta' y 'micro', el micrófono.
export const air = (t) => t.src !== 'toca', sung = (t) => t.layers.some((l) => l.heard), sings = (t) => t.src === 'canta', chordy = (t) => CHORDS.includes(t.kind);
export const S = { ready: false, tracks: fresh(), sel: '', L: 0, bars: 0, bpm: 0, mode: 'libre', want: { bpm: 95, bars: 4 }, song: null, click: false, on: false, state: '', count: 0, say: '', bad: false, scenes: [], scene: '', wait: '', midi: null, learn: '', keys: false, input: '', busy: '', rec: null, undo: null, brought: [], mix: {}, load: '', ofSong: false };
// slot: qué Looper está puesto ('' el de la Librería; si no, una parte de una canción). door: con qué se entró desde la práctica.
let slot = '', door = null, job = null; export const own = () => S.tracks.filter((t) => !t.song), max = () => (S.ofSong ? 10 : 8);
S.sel = S.tracks[2].id;
let watchers = new Set(), version = 0, open = false; export const subscribe = (f) => { watchers.add(f); return () => watchers.delete(f); }, getVersion = () => version, bump = () => { version++; watchers.forEach((f) => f()); };
const find = (id) => S.tracks.find((t) => t.id === id); export const now = () => find(S.sel), has = (t) => t.layers.length > 0, empty = () => !S.tracks.some(has);
let sayT = 0; export function tell(t, bad) { S.say = t; S.bad = !!bad; clearTimeout(sayT); if (t) sayT = setTimeout(() => { S.say = ''; bump(); }, bad ? 9000 : 5000); bump(); }

// ── El sonido ──
let N = null, t0 = 0, clock = 0, nextTick = 0; const ctx = () => W.__studio936AudioCtx, R = () => ctx().sampleRate, late = () => (Number(read(LATE, {}).late) || 0), outLate = () => ctx().outputLatency || ctx().baseLatency || 0;
// Los largos que caben en un tempo que el estudio acepta (60 a 160).
export const rate = () => R();
export const lengths = () => (S.L ? [1, 2, 3, 4, 6, 8, 12, 16, 24, 32].filter((b) => { const v = b * 240 * R() / S.L; return b === S.bars || (v >= 60 && v <= 160); }) : []);
export const nudge = () => late(); export function setNudge(ms) { const g = read(LATE, {}); g.late = clamp(Math.round(ms), -200, 200); write(LATE, g); S.tracks.forEach((t) => (sung(t) ? reshape(t) : t.layers.some((l) => l.mic) && render(t))); bump(); }
function boot() { const c = ctx(); if (N) return; const G = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; }; N = { out: G(), live: G(), eye: c.createAnalyser(), gains: new Map(), voices: new Map() }; N.eye.fftSize = 512; N.out.connect(W.__studio936MasterBus || c.destination); N.live.connect(N.out); }
const gainOf = (t) => { let g = N.gains.get(t.id); if (!g) { g = ctx().createGain(); g.gain.value = t.mute ? 0 : t.vol ** 2 * 1.4; g.connect(N.out); N.gains.set(t.id, g); } return g; };
const level = (t, at) => { if (N && !at) gainOf(t).gain.cancelScheduledValues(ctx().currentTime); if (N) gainOf(t).gain.setTargetAtTime(t.mute ? 0 : t.vol ** 2 * 1.4, at || ctx().currentTime, .008); };
// Dónde va la vuelta: 0 a 1; lap: cuántas van.
export function phase() { if (!S.on || !S.L || !N) return { p: 0, lap: 0, t: 0 }; const t = Math.max(0, ctx().currentTime - outLate() - t0) / (S.L / R()); return { p: t % 1, lap: Math.floor(t), t }; }
function hush(t, at) { const v = N?.voices.get(t.id); if (!v) return; N.voices.delete(t.id); const w = Math.max(at || 0, ctx().currentTime); v.edge.gain.cancelScheduledValues(w); v.edge.gain.setTargetAtTime(0, w, .004); try { v.src.stop(w + .04); } catch (_) {} }
function voice(t) {
  if (!S.on || !t.buf) return hush(t); const c = ctx(), at = Math.max(c.currentTime + .012, t0), src = c.createBufferSource(), edge = c.createGain(), n = t.buf.length; hush(t, at); src.buffer = t.buf; src.loop = true; src.loopStart = 0; src.loopEnd = t.buf.duration;
  edge.gain.setValueAtTime(at > t0 ? 0 : 1, at); if (at > t0) edge.gain.linearRampToValueAtTime(1, at + .008); src.connect(edge); edge.connect(gainOf(t)); src.start(at, (((at - t0) * R()) % n) / R()); N.voices.set(t.id, { src, edge });
}
// La vuelta de una pista, ya sumada. Los canales de la canción llegan hechos.
const lap = (t) => (t.song ? t.layers[0].x : turn(lay(t.layers, S.L * t.k, R(), (l) => (l.mic ? late() / 1000 : 0)), t.turn));
function render(t) {
  const n = S.L * t.k; if (!has(t) || !n) { t.buf = t.wave = null; if (N) hush(t); return; } const x = lap(t), b = ctx().createBuffer(1, x.length, R()); b.copyToChannel(x, 0); t.buf = b; t.wave = peaks(x, CELLS * Math.max(1, Math.round(x.length / S.L))); t.top = Math.max(.05, peak(t.wave)); if (N) voice(t);
}
// El dibujo de la vuelta que está sonando (una pista larga tiene varias).
export function waveNow(t, lap) { if (!t.wave) return null; const laps = t.wave.length / CELLS, a = (lap % laps) * CELLS; return t.wave.subarray(a, a + CELLS); }

function tick(when, strong) { const c = ctx(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = strong ? 1500 : 1000; g.gain.setValueAtTime(.2, when); g.gain.exponentialRampToValueAtTime(.001, when + .06); o.connect(g); g.connect(N.out); o.start(when); o.stop(when + .07); }
const beat = () => 60 / S.bpm, bar = () => 240 / S.bpm;
function loop() {
  if (!N) return; const c = ctx(), t = c.currentTime; if (S.on && S.bpm) { const b = beat(); while (t0 + nextTick * b < t + .12) { const at = t0 + nextTick * b, i = ((nextTick % 4) + 4) % 4; if (at > t && (S.click || nextTick < 0)) tick(at, i === 0); nextTick++; } const left = t0 - t; const n = left > 0 ? Math.min(4, Math.ceil(left / b)) : 0; if (n !== S.count) { S.count = n; bump(); } }
  const r = S.rec; if (r && r.free) { if (t - r.at > 60) stomp(); } else if (r) { early(r, t); if (!r.live && t >= r.at) { r.live = true; bump(); } if (t >= r.at + (r.j + 1) * r.n / R()) segment(); }
  if (S.wait && t >= S.wait.at) { const w = S.wait; S.wait = ''; S.scene = w.id; bump(); }
}
async function start(count) {
  const c = ctx(); await c.resume(); boot(); if (!S.on) { S.on = true; const from = count && S.bpm ? bar() : 0; t0 = c.currentTime + .08 + from; nextTick = from ? -4 : 0; S.tracks.forEach(voice); } bump();
}
export function stop() { if (S.rec) finish(ctx().currentTime); S.on = false; S.count = 0; if (S.wait) { S.scene = S.wait.id; S.wait = ''; } S.tracks.forEach((t) => hush(t)); bump(); }
export async function play() { if (S.on || S.rec) return stop(); if (empty() || S.load) return; await start(false); }

// ── Las orejas ── Siempre oyendo mientras el Looper está abierto: por eso al pisar Grabar no se pierde el primer golpe.
const ears = new Map(); let stream = null, src = null, opening = null;
async function ear(t) {
  const id = t.src === 'toca' ? 'toca' : 'mic' + t.ch; if (ears.has(id)) return ears.get(id); boot(); const c = ctx(), e = { id, chunks: [], off: null, node: c.createGain(), eye: c.createAnalyser() }; e.eye.fftSize = 512; e.node.channelCount = 1; e.node.channelCountMode = 'explicit'; ears.set(id, e);
  if (id === 'toca') N.live.connect(e.node); else if (!t.ch) src.connect(e.node); else { e.split = c.createChannelSplitter(2); src.connect(e.split); e.split.connect(e.node, Math.min(t.ch, src.channelCount || 2) - 1); } e.node.connect(e.eye);
  e.off = await W.Studio936Bloques.listen(c, e.node, (k) => { e.chunks.push(k); if (e.chunks.length > 900 && !(S.rec && S.rec.ear === e) && performance.now() > (e.hold || 0)) e.chunks.splice(0, e.chunks.length - 450); }); return e;
}
export function meter() { const t = now(), e = t && ears.get(t.src === 'toca' ? 'toca' : 'mic' + t.ch); if (!e) return 0; const b = e.b || (e.b = new Float32Array(512)); e.eye.getFloatTimeDomainData(b); e.top = Math.max(peak(b), (e.top || 0) * .92); return Math.min(1, e.top * 1.3); }
export const listening = () => !!stream;
function deaf(only) { for (const [id, e] of ears) { if (only && !id.startsWith(only)) continue; e.off?.(); try { e.node.disconnect(); e.split?.disconnect(); } catch (_) {} if (id === 'toca') try { N.live.disconnect(e.node); } catch (_) {} ears.delete(id); } if (only !== 'toca') { try { src?.disconnect(); } catch (_) {} stream?.getTracks().forEach((t) => t.stop()); stream = src = null; S.input = ''; } }
// Abre la entrada (el Flow 8, un cable o el micrófono). Devuelve si quedó oyendo.
export async function mic(again) {
  if (stream && !again) return true; if (opening) return opening; opening = (async () => { try {
    ctx().resume(); boot(); const En = W.Studio936Entrada, what = { title: '¿Por dónde entra el sonido?', go: 'Listo' }, s = again ? await En.ask(what) : await En.open(what); if (!s) return false; if (!open) { s.getTracks().forEach((t) => t.stop()); return false; } deaf('mic'); stream = s; src = ctx().createMediaStreamSource(s); S.input = En.name(s); S.stereo = (s.getAudioTracks()[0]?.getSettings?.().channelCount || src.channelCount || 1) > 1; s.getAudioTracks()[0].onended = () => { if (stream === s) { if (S.rec && air(S.rec.t)) drop(); deaf('mic'); tell('Se desconectó la entrada. Revisa el cable y vuelve a pisar Grabar.', true); } }; bump(); return true;
  } catch (e) { console.warn('[Looper]', e); tell('No se pudo abrir la entrada. Dale permiso al navegador y prueba otra vez.', true); return false; } finally { opening = null; } })(); return opening;
}

// ── Grabar ──
const inLate = (t) => (air(t) && stream ? W.Studio936Grabar.base(ctx(), stream) - outLate() : 0); // con la medida de «Conectar mi equipo» si la hay
const cut = (r, j, until) => { const x = W.Studio936Bloques.trim(r.ear.chunks, R(), r.at + j * r.n / R() + r.late - PAD, r.n / R() + 2 * PAD); if (until != null) { const e = Math.round((until + PAD) * R()), f = Math.round(.015 * R()); for (let i = Math.max(0, e - f); i < x.length; i++) x[i] *= i < e ? (e - i) / f : 0; } return x; };
// El pedal grande. at: el momento exacto en que se pisó.
let pressing = false;
export async function stomp(when) {
  if (pressing || S.load) return; const t = now(), r = S.rec; if (!t) return; const c = ctx(), at = when ? c.currentTime - clamp((performance.now() - when) / 1000, 0, .15) : c.currentTime;
  if (r) return r.free ? close(at) : at < r.at ? drop() : finish(at);
  pressing = true; try {
    if (sings(t)) warmUp(t).catch(() => {}); if (air(t) && !stream) { const ok = await mic(); if (ok) { await ear(t); tell(sings(t) ? 'Te estoy oyendo. Pisa Cantar cuando quieras. Con audífonos queda mejor.' : 'Te estoy oyendo. Pisa Grabar cuando quieras.'); } return; } // la primera vez hay que dar permiso: se graba en la siguiente pisada
    await c.resume(); boot(); const ready = ears.has(t.src === 'toca' ? 'toca' : 'mic' + t.ch), e = await ear(t); S.say = ''; S.undo = null; dropRedo(t); if (S.mode === 'mia' && empty() && !S.song) return tell('Escoge primero una parte de tu canción.', true);
    if (S.mode === 'libre' && empty()) { S.L = 0; S.on = false; t.k = 1; S.rec = { t, ear: e, free: true, at: ready ? at : c.currentTime + .02, live: true, n: 0, late: inLate(t), j: 0 }; return bump(); }
    if (empty()) { const w = S.mode === 'mia' ? S.song : S.want; S.bars = w.bars; S.bpm = w.bpm; S.L = samples(w.bars, w.bpm, R()); }
    const go = !S.on; if (go) await start(true); const n = S.L * t.k, a = go ? t0 : ready ? at : c.currentTime + .02, pos = Math.round((a - t0) * R()); S.rec = { t, ear: e, at: a, live: !go, n, pos: ((pos % n) + n) % n, late: outLate() + inLate(t), j: 0, more: has(t) }; bump();
  } finally { pressing = false; }
}
// La primera vuelta libre: la segunda pisada dice cuánto dura, y de ahí sale el tempo.
function close(at) {
  const r = S.rec, sec = at - r.at; if (sec < 1.2) { drop(); return tell('Muy corta para una vuelta. Pisa Grabar, toca, y pisa otra vez justo donde vuelve a empezar.', true); }
  const g = guess(sec); S.bars = g.bars; S.bpm = g.bpm; S.L = r.n = Math.round(sec * R()); r.pos = 0; const raw = cut(r, 0); if (peak(raw) < .003) { S.L = S.bars = S.bpm = 0; drop(); return tell(air(r.t) ? 'No llegó sonido. Revisa el micrófono o la entrada del Flow 8.' : 'No tocaste nada en esa vuelta.', true); }
  t0 = at - outLate(); nextTick = Math.ceil((ctx().currentTime - t0) / beat()); S.on = true; S.rec = null; commit(r, 0, raw); bump();
}
function segment() { // se cerró una vuelta completa
  const r = S.rec, j = r.j, x = cut(r, j), quiet = peak(x) < (j || r.more ? .008 : .003); if (r.more) { r.j++; if (!quiet) commit(r, j, x); const keep = r.at + r.j * r.n / R() - 3 * PAD - .5; setTimeout(() => { if (r.ear.chunks[0]?.t < keep) r.ear.chunks = r.ear.chunks.filter((c) => c.t > keep); }, 900); return bump(); }
  S.rec = null; if (quiet) return tell(air(r.t) ? 'No llegó sonido. Revisa el micrófono o la entrada del Flow 8.' : 'No tocaste nada en esta vuelta.', true); commit(r, j, x); bump();
}
function finish(at) { const r = S.rec; if (!r) return; if (r.free) return at - r.at > 1.2 ? close(at) : drop(); const until = at - r.at - r.j * r.n / R(); S.rec = null; if (until > .12) { const x = cut(r, r.j, until + .02); if (peak(x) > .006) commit(r, r.j, x, until + .02); } bump(); }
function drop() { const r = S.rec; S.rec = null; if (r && !S.L) S.on = false; bump(); }
export const cancel = () => { if (S.rec) { const alone = empty(); drop(); if (alone && S.on) { S.on = false; S.count = 0; } bump(); } };
// La vuelta suena de una vez; un instante después llega completa (con su borde) y queda guardada.
function commit(r, j, x, until) {
  const l = { id: 'lazo' + uid(), x, pos: (r.pos + j * r.n) % (r.n || 1), mic: r.t.src === 'micro' }, t = r.t, voice2 = sings(t); if (voice2) { l.x = r.pre?.[j] || new Float32Array(x.length); l.wait = true; l.turnOf = r; l.j = j; } if (!S.tracks.includes(t)) return; r.ear.hold = performance.now() + 1500; if (t.turn) bake(t); const sc = S.scenes.find((s) => s.id === S.scene); if (sc && !t.mute && !sc.on.includes(t.id)) sc.on.push(t.id); /* lo que se graba con una escena prendida es de esa escena */ t.layers.push(l); t.redo = []; render(t);
  setTimeout(async () => { if (voice2) return hearing(l, t, cut(r, j, until), until); l.x = cut(r, j, until); if (S.tracks.includes(t) && t.layers.includes(l)) render(t); bump(); const ok = await store(l); if (!ok) tell('«' + t.name + '» suena, pero no quedó guardada: el navegador no tiene espacio.', true); save(); }, (PAD + r.late + .12) * 1000); save();
}
// Con un efecto puesto, lo de antes queda como suena y lo nuevo entra normal.
function bake(t) { const n = S.L * t.k, x = turn(lay(t.layers, n, R(), (l) => (l.mic ? late() / 1000 : 0)), t.turn), k = x.length / S.L; if (k > 8) { t.turn = ''; return; } t.k = Math.max(t.k, k); const m = S.L * t.k, p = Math.round(PAD * R()), y = new Float32Array(m + 2 * p); for (let i = 0; i < y.length; i++) y[i] = x[(((i - p) % x.length) + x.length) % x.length]; const old = t.layers, l = { id: 'lazo' + uid(), x: y, pos: 0, mic: false }; t.layers = [l]; t.turn = ''; old.forEach(toss); store(l).then(save); }
const wavOf = (x) => { const b = ctx().createBuffer(1, x.length, R()); b.copyToChannel(x, 0); return T().wav(b); }, store = (l) => T().keepAudio(l.id, wavOf(l.x)).catch(() => false);
const toss = (l) => { T().forgetAudio(l.id); if (l.raw) T().forgetAudio(l.raw); };
function dropRedo(t) { t.redo.forEach(toss); t.redo = []; }

// ── Arreglar ──
export function undo() { if (S.rec) return cancel(); const t = now(); if (!t || !has(t)) return; t.redo.push(t.layers.pop()); render(t); if (!has(t)) t.turn = ''; if (empty()) { S.on = false; } save(); bump(); }
export function redo(t = now()) { if (!t?.redo.length || S.rec) return; t.layers.push(t.redo.pop()); render(t); save(); bump(); }
export function pick(id) { if (find(id).song) return mute(id); if (S.rec && S.rec.t.id !== id) finish(ctx().currentTime); S.sel = id; const t = find(id); if (N && (t.src === 'toca' || stream)) ear(t).catch(() => {}); if (t.src !== 'micro') warm(t); save(); bump(); }
export const next = () => { const l = own(), i = l.findIndex((t) => t.id === S.sel); pick(l[(i + 1) % l.length].id); };
export function mute(id) { const t = find(id); t.mute = !t.mute; level(t); S.scene = ''; save(); bump(); }
export function volume(id, v) { const t = find(id); t.vol = clamp(v, 0, 1); level(t); save(); bump(); }
export function spin(how) { const t = now(); if (!has(t) || S.rec) return; t.turn = t.turn === how ? '' : how; render(t); save(); bump(); }
export function change(id, o) { const t = find(id); if (S.rec?.t === t) return; if ('k' in o && has(t)) return; Object.assign(t, o); if (t.src !== 'micro') warm(t); if (sung(t) && ['inst', 'fit', 'full', 'up', 'own'].some((k) => k in o)) reshape(t); if (N && (t.src === 'toca' || stream)) ear(t).catch(() => {}); save(); bump(); }
export function add(kind) { if (S.tracks.length >= max()) return; const t = door ? Object.assign(mineFor(Object.keys(KIND).find((k) => KIND[k] === kind) || kind), { mine: true }) : track(kind, S.tracks); if (t.kind !== 'voz' && read(HOW, {}).canta) t.src = 'canta'; S.tracks.push(t); pick(t.id); }
export function clear(id) { const t = find(id); if (S.rec?.t === t) cancel(); const was = t.layers, turned = t.turn; if (!was.length) return; t.layers = []; t.turn = ''; render(t); if (empty()) S.on = false; offer('Vaciaste «' + t.name + '».', () => { t.layers = was; t.turn = turned; render(t); }, () => was.forEach(toss)); }
export function remove(id) { if (own().length < 2) return; const t = find(id), i = S.tracks.indexOf(t); if (S.rec?.t === t) cancel(); hush2(t); S.tracks.splice(i, 1); if (S.sel === id) S.sel = (find(S.tracks[Math.min(i, S.tracks.length - 1)].id).song ? own()[0] : S.tracks[Math.min(i, S.tracks.length - 1)]).id; if (empty()) S.on = false; offer('Quitaste «' + t.name + '».', () => { S.tracks.splice(i, 0, t); render(t); }, () => [...t.layers, ...t.redo].forEach(toss)); }
const hush2 = (t) => { if (N) hush(t); };
export function reset() { cancel(); if (S.on) stop(); const was = { tracks: S.tracks, sel: S.sel, L: S.L, bars: S.bars, bpm: S.bpm, scenes: S.scenes, scene: S.scene, mode: S.mode, song: S.song, click: S.click }; S.tracks.forEach(hush2); if (S.ofSong) { S.tracks = S.tracks.filter((t) => t.song); [door.inst, 'voz'].forEach((k, i) => { if (!i || kindFor(door.inst) !== 'voz') S.tracks.push(Object.assign(mineFor(k), { mine: true })); }); Object.assign(S, { scenes: [], scene: '' }); S.sel = own()[0].id; } else { Object.assign(S, { tracks: fresh(), L: 0, bars: 0, bpm: 0, scenes: [], scene: '', mode: 'libre', song: null, click: false }); S.sel = S.tracks[2].id; } offer('Empezaste de nuevo.', () => { S.tracks.forEach(hush2); Object.assign(S, was); S.tracks.forEach(render); }, () => was.tracks.forEach((t) => { if (!t.song) [...t.layers, ...t.redo].forEach(toss); })); }
function offer(say, back, end) { S.undo?.end(); const u = { say, back() { S.undo = null; clearTimeout(u.t); back(); save(); bump(); }, end() { clearTimeout(u.t); if (S.undo === u) S.undo = null; end(); } }; u.t = setTimeout(() => { u.end(); bump(); }, 12000); S.undo = u; save(); bump(); }
export function mode(m) { if (!empty() || S.rec) return; S.mode = m; S.click = m !== 'libre'; if (m === 'mia') { const l = parts(); if (!S.song || !l.some((p) => p.key === S.song.key)) S.song = l[0] ? part(l[0].key) : null; } save(); bump(); }
export function want(o) { S.want = { bpm: clamp(Math.round(o.bpm ?? S.want.bpm), 60, 160), bars: o.bars ?? S.want.bars }; save(); bump(); }
export function recount(bars) { if (!S.L || S.mode !== 'libre' || S.rec) return; S.bars = bars; S.bpm = bars * 240 * R() / S.L; if (S.on) nextTick = Math.ceil((ctx().currentTime - t0) / beat()); save(); bump(); } // «son 8 compases, no 4»
export function setClick() { S.click = !S.click; save(); bump(); }

// ── La canción abierta ──
export const parts = () => { try { return W.Studio936Repetir.list().filter((p) => p.bars > 0 && p.bars <= 32); } catch (_) { return []; } };
function part(key) { const p = parts().find((x) => x.key === key); if (!p) return null; let chords = []; try { const s = chart().practice.steps(key); chords = Array.from({ length: p.bars }, (_, b) => [...new Set(s.filter((x) => x.bar === b).map((x) => x.chord).filter(Boolean))]); } catch (_) {} return { key, label: p.label, bars: p.bars, bpm: Number(chart().getCurrentChartBpm()) || 95, chords, title: B()?.getTitle?.() || '' }; }
export function setPart(key) { if (!empty()) return; S.song = part(key); save(); bump(); }

// ── Escenas ── Qué pistas suenan. Con la vuelta andando, el cambio entra en el próximo compás.
const NAMES = ['Verso', 'Coro', 'Puente', 'Pre-coro', 'Intro', 'Final'];
export function keepScene() { if (S.scenes.length >= 6 || empty()) return; const name = NAMES.find((n) => !S.scenes.some((s) => s.name === n)), s = { id: 'e' + uid(), name, on: S.tracks.filter((t) => has(t) && !t.mute).map((t) => t.id) }; if (!s.on.length) return tell('Deja sonando al menos una pista para guardar la escena.', true); S.scenes.push(s); S.scene = s.id; save(); bump(); }
export function dropScene(id) { S.scenes = S.scenes.filter((s) => s.id !== id); if (S.scene === id) S.scene = ''; save(); bump(); }
export function scene(id) { const s = S.scenes.find((x) => x.id === id); if (!s) return; let at = 0; if (S.on && S.bpm && N) { const t = ctx().currentTime, k = Math.ceil((t + .03 - t0) / bar()); at = t0 + Math.max(0, k) * bar(); } S.tracks.forEach((t) => { if (!has(t)) return; t.mute = !s.on.includes(t.id); if (N) { gainOf(t).gain.cancelScheduledValues(ctx().currentTime); level(t, at); } }); if (at) { S.wait = { id, at }; S.scene = ''; } else S.scene = id; save(); bump(); }

// ── Tocar ── En la pantalla, con el teclado del computador o con el teclado MIDI.
export const NOTE = () => W.Studio936Ritmos.NOTE; export const PADS = [['kick', 'Bombo'], ['snare', 'Redoblante'], ['hatClosed', 'Hi-hat'], ['hatOpen', 'Abierto'], ['tomHigh', 'Tom alto'], ['tomLow', 'Tom de piso'], ['crash', 'Crash'], ['ride', 'Ride']];
function warm(t) { try { if (t.kind === 'bateria') W.Studio936Tambores.load('studio').then(() => { if (!open) return; boot(); W.Studio936Bateria?.hit(ctx(), N.live, 'snare', { vel: .1, volume: 0, roomOut: N.live, kit: 'studio' }); }).catch(() => {}); /* un golpe mudo deja lista la sala: así el primero de verdad no sale tarde */ else B()?.warmInstrument?.(t.inst); } catch (_) {} }
export const held = new Set(), playing = new Map();
export function strike(id, vel = .85) { const t = now(); if (!t || t.src !== 'toca') return; const c = ctx(); c.resume(); boot(); W.Studio936Tambores.hit(c, N.live, id, vel, c.currentTime, 'studio'); held.add(id); bump(); setTimeout(() => { held.delete(id); bump(); }, 130); }
export function press(m, vel = .75) { const t = now(); if (!t || t.src !== 'toca') return; if (t.kind === 'bateria') { const p = NOTE()[m]; if (p) strike(p, Math.max(.2, vel)); return; } if (held.has(m)) return; boot(); held.add(m); playing.get(m)?.stop(); playing.set(m, B().playNoteTo(N.live, t.inst, m, 4, 0, vel * .5)); bump(); }
export function release(m) { if (!held.delete(m)) return; playing.get(m)?.stop(); playing.delete(m); bump(); }
export const letGo = () => { [...held].forEach((m) => (typeof m === 'number' ? release(m) : held.delete(m))); };
export function showKeys(v = !S.keys) { S.keys = v; if (!v) letGo(); bump(); }
export const genres = () => W.Studio936Ritmos.GENRES;
// Un ritmo ya hecho en la batería. Sin nada grabado, él pone el tempo.
export async function groove(genre) {
  const t = now(); if (S.busy || S.rec || t.kind !== 'bateria') return; S.busy = 'Armando el ritmo'; bump(); try {
    await ctx().resume(); boot(); if (empty()) { const w = S.mode === 'mia' && S.song ? S.song : S.want; S.bars = w.bars; S.bpm = w.bpm; S.L = samples(w.bars, w.bpm, R()); } const G = genres().find((g) => g.id === genre), v = G.variants.includes('Normal') ? 'Normal' : G.variants[0], b = await W.Studio936Tambores.render(W.Studio936Ritmos.preset(genre, v), S.bars, S.bpm, ctx()), n = S.L * t.k, p = Math.round(PAD * R()), a = b.getChannelData(0), z = b.getChannelData(1), x = new Float32Array(n + 2 * p); for (let i = 0; i < x.length; i++) { const q = (((i - p) % S.L) + S.L) % S.L; x[i] = ((a[q] || 0) + (z[q] || 0)) / 2; }
    if (t.turn) bake(t); const l = { id: 'lazo' + uid(), x, pos: 0, mic: false }; dropRedo(t); t.layers.push(l); render(t); store(l).then(save); if (!S.on) await start(false); save();
  } catch (e) { console.warn('[Looper]', e); if (empty()) { S.L = S.bars = S.bpm = 0; } tell('No se pudo armar el ritmo. Prueba otra vez.', true); } finally { S.busy = ''; bump(); }
}

// ── Cántalo ── Se canta (o se hace la batería con la boca) y la vuelta siguiente ya suena con el instrumento. La voz original queda guardada.
let ear2 = null, asks = 0; const waits = new Map(), D = () => W.CantaloDetector;
const detector = () => (D() ? Promise.resolve() : (detector.p ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'cantalo/detector.js?v=8'; s.onload = ok; s.onerror = () => { detector.p = null; no(new Error('detector')); }; document.head.append(s); })));
function listen2(x, drums) {
  if (!ear2) { ear2 = new Worker('js/oido-canta.js?v=1'); ear2.onmessage = ({ data }) => { const w = waits.get(data.id); waits.delete(data.id); if (w) data.error ? w[1](new Error(data.error)) : w[0](data.notes); }; ear2.onerror = () => { ear2 = null; [...waits.values()].forEach((w) => w[1](new Error('oido'))); waits.clear(); }; }
  return new Promise((ok, no) => { const id = ++asks; waits.set(id, [ok, no]); ear2.postMessage({ id, x, rate: R(), drums }); });
}
const warmUp = async (t) => { listen2(new Float32Array(1600), true).catch(() => {}); await detector(); if (t.kind === 'bateria') await W.Studio936Tambores.load('studio'); else if (!await W.Studio936SampleEngine.load(ctx(), t.inst)) throw new Error('sonido'); };
const words = () => (S.mode === 'mia' && S.song?.chords?.length ? S.song.chords.map((b) => b.map((c) => W.Studio936Orquesta?.pcs(c) || []).filter((c) => c.length)) : []);
// Toca las notas sin que se oigan y devuelve la capa hecha. n: muestras de la pista donde cae.
function notesOf(t, heard, pos, n, bpm) {
  const drums = t.kind === 'bateria', first = t.layers.find((l) => l.heard)?.heard || heard, chords = drums ? [] : words(), all = own().filter((x) => x.kind !== 'bateria').flatMap((x) => x.layers.flatMap((l) => l.heard || [])), sec = n / R();
  return shape(D(), heard.map((q) => ({ ...q, start: q.start - late() / 1000 })), { sec, pos: pos / R(), bpm, fit: t.fit, drums, full: t.full && chordy(t), key: drums ? null : keyOf(D(), chords, all.includes(heard[0]) ? all : [...all, ...heard]), up: lift(first, t.kind, t.inst) + 12 * t.up, chords });
}
async function play2(t, heard, pos, n, bpm) {
  await warmUp(t); const drums = t.kind === 'bateria', sec = n / R(), notes = notesOf(t, heard, pos, n, bpm); if (!notes.length) return null;
  const off = new OfflineAudioContext(1, n + Math.round(2.5 * R()), R()), out = off.createGain(); out.connect(off.destination); off.resume = () => Promise.resolve();
  notes.forEach((q) => { if (drums) W.Studio936Tambores.hit(off, out, NOTE()[q.midi] || 'snare', q.vel, q.at, 'studio'); else W.Studio936SampleEngine.playSampledNote(off, out, t.inst, q.midi, Math.max(.08, q.dur), .15 + q.vel * .65, q.at); });
  const x = wrap((await off.startRendering()).getChannelData(0), n), top = peak(x), g = top > 1e-4 ? (drums ? .7 : .5) / top : 1; for (let i = 0; i < n; i++) x[i] *= g; return { x: pad(x, Math.round(PAD * R())), notes, sec };
}
// Un poco antes de cerrar la vuelta ya se oyó casi todo: se prepara, para que el instrumento entre sin hueco.
function early(r, t) {
  if (!sings(r.t) || !r.n || r.pres === r.j) return; const sec = r.n / R(), end = r.at + (r.j + 1) * sec, ahead = Math.min(1.3, sec * .35); if (t < end - ahead) return; r.pres = r.j; const j = r.j, x = cut(r, j), pos = (r.pos + j * r.n) % r.n; if (peak(x) < .003) return;
  const from = performance.now(); listen2(x, r.t.kind === 'bateria').then((h) => { const last = sec - ahead - r.late - .15; return play2(r.t, h.map((q) => ({ ...q, start: q.start - PAD })).filter((q) => q.start < last), pos, r.n, S.bpm); }).then((g) => { if (g) { (r.pre ||= {})[j] = g.x; const l = r.t.layers.find((q) => q.wait && q.turnOf === r && q.j === j); if (l) { l.x = g.x; render(r.t); } } r.took = performance.now() - from; }).catch(() => {});
}
async function hearing(l, t, raw, until) {
  const fail = (text) => { const i = t.layers.indexOf(l); if (i >= 0) t.layers.splice(i, 1); render(t); if (empty()) { S.on = false; } save(); tell(text, true); };
  try {
    const n = S.L * t.k, heard = (await listen2(raw, t.kind === 'bateria')).map((q) => ({ start: +(q.start - PAD).toFixed(3), dur: +q.dur.toFixed(3), pitch: +q.pitch.toFixed(2), vel: q.vel })).filter((q) => until == null || q.start < until); if (!t.layers.includes(l)) return;
    const g = heard.length ? await play2(t, heard, l.pos, n, S.bpm) : null; if (!t.layers.includes(l)) return; if (!g) return fail(t.kind === 'bateria' ? 'No oí golpes. Prueba con «pum», «ts» y «ka», más cerca del micrófono.' : 'No pude oír notas claras. Canta con «la» o «ta», una nota a la vez, y con audífonos.');
    const raw2 = 'boca' + uid(); Object.assign(l, { heard, raw: raw2, bpm: S.bpm, len: n, notes: g.notes, x: t.own ? raw : g.x, wait: false }); render(t); bump(); const o = [await T().keepAudio(raw2, wavOf(raw)).catch(() => false), await store({ id: l.id, x: g.x })]; if (o.includes(false)) tell('«' + t.name + '» suena, pero no quedó guardada: el navegador no tiene espacio.', true); else { const k = heard.length; tell(t.kind === 'bateria' ? 'Oí ' + k + (k === 1 ? ' golpe' : ' golpes') + ' y ya suenan en la batería.' : 'Oí ' + k + (k === 1 ? ' nota' : ' notas') + ' y ya suena' + (k === 1 ? '' : 'n') + ' en ' + soundName(t.inst) + '.'); } save();
  } catch (e) { console.warn('[Looper]', e); if (t.layers.includes(l)) fail(e?.message === 'sonido' ? 'No pude cargar el sonido de «' + t.name + '». Revisa el internet y prueba otra vez.' : 'No pude convertir lo que cantaste. Prueba otra vez.'); }
}
// Otro sonido, otra octava u otro ajuste para lo que ya se cantó. No hay que volver a cantar.
async function reshape(t) {
  const me = t.shaping = {}; bump(); try { for (const l of [...t.layers]) {
    if (!l.heard) continue; let x; if (t.own) { const b = await T().getTakeBuffer({ id: l.raw, savedLocal: true }).catch(() => null); x = b?.getChannelData(0).slice(); if (!x) { t.own = false; tell('Tu voz original ya no está en este equipo.', true); } }
    const g = x ? null : await play2(t, l.heard, l.pos, l.len, l.bpm); if (t.shaping !== me) return; if (g) { x = g.x; l.notes = g.notes; } if (!x || !t.layers.includes(l)) continue; const was = l.id; l.x = x; l.id = 'lazo' + uid(); T().forgetAudio(was); store(l).then(save);
  } } catch (e) { console.warn('[Looper]', e); if (t.shaping === me) tell('No pude cargar ese sonido. Revisa el internet y prueba otra vez.', true); } if (t.shaping === me) { t.shaping = null; render(t); save(); } bump();
}
// Desde la tarjeta. La primera vez que se escoge cantar, todas las pistas vacías quedan para cantarlas (menos la voz).
export function how(id, src) {
  const t = find(id), all = src === 'canta' && !own().some(has) && !own().some(sings); change(id, { src }); write(HOW, { canta: src === 'canta' }); if (src === 'canta') { if (all) { own().forEach((x) => { if (x !== t && x.kind !== 'voz') x.src = 'canta'; }); tell('Todas las pistas quedan para cantarlas. Tu voz sigue normal.'); } showKeys(false); warmUp(t).catch(() => {}); } else if (src === 'toca') showKeys(true); else showKeys(false); save(); bump();
}
// La nota que se está cantando en este momento.
export function singing() {
  const r = S.rec, e = r?.ear; if (!e || !sings(r.t) || !r.live) return ''; if (r.t.kind === 'bateria') return meter() > .12 ? 'golpe' : ''; if (!D()) return ''; const n = Math.round(R() * .1), x = new Float32Array(n); let at = n; for (let i = e.chunks.length - 1; i >= 0 && at > 0; i--) { const c = e.chunks[i].x, k = Math.min(at, c.length); x.set(c.subarray(c.length - k), at - k); at -= k; }
  const v = D().live(x, R()); return v.midi ? noteName(v.midi) : '';
}

// ── El teclado y el pedal MIDI ──
let access = null, ports = [], map = read(PEDAL, {}); export const ACTS = { rec: 'Grabar', play: 'Parar o tocar', undo: 'Deshacer', next: 'Siguiente pista' };
const names = () => [...access.inputs.values()].filter((p) => p.state !== 'disconnected' && !/through/i.test(p.name || ''));
function hook() { ports.forEach((p) => p.removeEventListener('midimessage', onMidi)); ports = open ? names() : []; ports.forEach((p) => p.addEventListener('midimessage', onMidi)); S.midi = { ports: ports.map((p) => p.name || 'MIDI') }; bump(); }
export async function midi() { if (!navigator.requestMIDIAccess) { S.midi = { no: 'Este navegador no recibe MIDI. Usa Chrome o Edge en el computador.' }; return bump(); } try { access = await navigator.requestMIDIAccess(); access.onstatechange = hook; hook(); } catch (_) { S.midi = { no: 'Falta el permiso para el MIDI: ábrelo en el candado de la dirección.' }; bump(); } }
export const act = (id, when) => ({ rec: () => stomp(when), play, undo, next }[id] || (() => { const s = S.scenes[Number(id.slice(1)) - 1]; if (s) scene(s.id); }))();
let downs = {};
export function onMidi(e) {
  const [st, n, v] = e.data, kind = st >> 4, off = kind === 8 || (kind === 9 && !v); if (![8, 9, 11, 12].includes(kind)) return; const key = (kind === 8 ? 9 : kind) + ':' + (st & 15) + ':' + n, down = kind === 12 || (kind === 11 ? v >= 64 : !off), was = downs[key]; downs[key] = kind === 12 ? false : down;
  if (S.learn) { if (down) { for (const k in map) if (map[k] === S.learn) delete map[k]; map[key] = S.learn; write(PEDAL, map); S.learn = ''; bump(); } return; } if (map[key]) { if (down && !was) act(map[key], e.timeStamp); return; } if (kind === 9 && !off) press(n, .3 + v / 127 * .7); else if (off) release(n);
}
export const taught = (id) => Object.values(map).includes(id), pedal = () => Object.keys(map).length > 0, teach = (id) => { S.learn = S.learn === id ? '' : id; bump(); }, forget = () => { map = {}; write(PEDAL, map); bump(); };

// ── Guardar ── Todo queda como se dejó.
const slim = (t) => ({ id: t.id, mine: !!t.mine, kind: t.kind, name: t.name, src: t.src, ch: t.ch, inst: t.inst, c: t.c, vol: t.vol, mute: t.mute, turn: t.turn, k: t.k, fit: t.fit, full: t.full, up: t.up, own: t.own, layers: t.layers.filter((l) => !l.wait).map((l) => ({ id: l.id, pos: l.pos, mic: l.mic, ...(l.heard ? { raw: l.raw, bpm: l.bpm, len: l.len / R(), heard: l.heard } : {}) })) });
let saveT = 0; function save() { clearTimeout(saveT); saveT = setTimeout(flush, 250); } const flush = () => { clearTimeout(saveT); if (S.ready) put({ rate: R(), mix: { ...S.mix, ...Object.fromEntries(S.tracks.filter((t) => t.song).map((t) => [t.id, { vol: t.vol, mute: t.mute }])) }, L: S.L, bars: S.bars, bpm: S.bpm, mode: S.mode, want: S.want, song: S.song, click: S.click, sel: S.sel, scenes: S.scenes, scene: S.scene, brought: S.brought, tracks: own().map(slim) }); };
// Las partes de canciones con algo grabado se quedan siempre; de las que no, solo las últimas.
function put(d) { if (!slot) return write(KEY, d); const l = (read(SONGS, null)?.list || []).filter((x) => x.slot !== slot), full = (x) => x.d.tracks.some((t) => t.layers.length), light = l.filter((x) => !full(x)).slice(0, 20); return write(SONGS, { list: [{ slot, d }, ...l.filter((x) => full(x) || light.includes(x))] }); }
const take = () => (slot ? (read(SONGS, null)?.list || []).find((x) => x.slot === slot)?.d : read(KEY, null));
async function restore() {
  const d = take(); if (!d || !Array.isArray(d.tracks) || !d.tracks.length) return; let lost = 0; const list = [];
  for (const t of d.tracks.slice(0, 10)) { if (!INST[t.kind]) continue; const o = { ...track(t.kind), ...t, c: /^#[0-9a-f]{6}$/i.test(t.c) ? t.c : INST[t.kind][6], vol: clamp(Number(t.vol) || 0, 0, 1), k: clamp(Math.round(t.k) || 1, 1, 8), layers: [], redo: [] }; for (const l of t.layers || []) { const b = await T().getTakeBuffer({ id: l.id, savedLocal: true }).catch(() => null); if (!b) { lost++; continue; } o.layers.push({ ...l, x: b.getChannelData(0).slice(), pos: Math.round((l.pos || 0) * R() / d.rate), ...(l.heard ? { len: Math.round(l.len * R()) } : {}) }); } list.push(o); }
  if (!list.length) return; Object.assign(S, { tracks: list, sel: list.some((t) => t.id === d.sel) ? d.sel : list[0].id, L: Math.round((d.L || 0) * R() / d.rate), bars: d.bars || 0, bpm: d.bpm || 0, mode: d.mode || 'libre', want: d.want || S.want, song: d.song || null, click: !!d.click, scenes: d.scenes || [], scene: d.scene || '', brought: d.brought || [], mix: d.mix || {} }); if (empty()) { S.L = S.bars = S.bpm = 0; } S.tracks.forEach(render); if (own().some(sung)) detector().then(() => { own().forEach((t) => t.layers.forEach((l) => { if (l.heard && !l.notes) l.notes = notesOf(t, l.heard, l.pos, l.len, l.bpm); })); bump(); }).catch(() => {}); if (lost) tell(lost === 1 ? 'Una capa ya no está en este equipo.' : lost + ' capas ya no están en este equipo.', true);
}
// Dos puertas. Desde la Librería: un Looper propio, desde cero. Desde la práctica: llega cargado con los canales de la parte que se practica, y cada parte guarda lo suyo aparte.
export async function enter(from) {
  open = true; clearInterval(clock); clock = setInterval(loop, 20); door = from?.practice && from.parts?.length ? from : null;
  if (door) await bring(door.parts, door.layers || []); else if (slot || !S.ready) await swap(''); if (!open) return; if (now()?.src === 'toca') { warm(now()); if (ctx().state === 'running') { boot(); ear(now()).catch(() => {}); } }
  try { if ((await navigator.permissions.query({ name: 'midi' })).state === 'granted') await midi(); } catch (_) {} bump();
}
async function swap(to) { cancel(); if (S.on) stop(); S.undo?.end(); if (S.ready) flush(); S.tracks.forEach(hush2); Object.assign(S, { ready: false, tracks: fresh(), L: 0, bars: 0, bpm: 0, mode: 'libre', song: null, click: false, scenes: [], scene: '', wait: '', brought: [], mix: {}, say: '' }); S.sel = S.tracks[2].id; slot = to; await restore(); S.ready = true; }
const KIND = { piano: 'piano', guitarra: 'guitarra', bajo: 'bajo', violin: 'cuerdas', saxo: 'vientos', tecladomidi: 'rhodes', sintetizador: 'sinte', setelectronico: 'sinte', bateria: 'bateria', drums: 'bateria', voz: 'voz', organo: 'rhodes', sinteAncho: 'sinte', pad: 'sinte', contrabajo: 'bajo' };
const kindFor = (id) => { const k = String(id || '').replace(/\d+$/, ''); return KIND[k] || Object.keys(SOUNDS).find((x) => SOUNDS[x].includes(id)) || 'otro'; };
const mineFor = (id) => { const kind = kindFor(id), t = track(kind, S.tracks); if (SOUNDS[kind]?.includes(id)) t.inst = id; t.name = 'Tu ' + INST[kind][0].toLowerCase() + (own().some((x) => x.kind === kind) ? ' ' + (own().filter((x) => x.kind === kind).length + 1) : ''); return t; };
export const sections2 = () => { try { return W.Studio936Repetir.list(); } catch (_) { return []; } };
// Otra parte de la canción, sin salir.
export async function go(key) { const p = sections2().find((x) => x.key === key); if (!p || !door || S.rec) return; await bring([{ key, label: p.label, from: 0, bars: Math.min(32, p.bars), total: p.bars }], []); if (open && now()?.src === 'toca') warm(now()); bump(); }
async function bring(parts, layers) {
  if (job) { job.off = true; job.stop?.(); } const me = job = {}, bpm = chart().songExport.bpm(), song = W.Studio936Library.getCurrentOpenCompositionId() || B()?.getTitle?.() || '', to = [song, ...parts.map((p) => p.key + ':' + p.from + ':' + p.bars), Math.round(bpm * 1000)].join('|'), label = parts.length > 1 ? parts[0].label + ' a ' + parts[parts.length - 1].label : parts[0].label + (parts[0].bars < parts[0].total ? ' · compases ' + (parts[0].from + 1) + ' a ' + (parts[0].from + parts[0].bars) : '');
  S.load = 'Abriendo la parte'; bump(); if (to !== slot || !S.ready) await swap(to); if (job !== me) return; if (S.on) stop();
  const hear = new Map(door.hear || []); let got = null; try { got = await W.Studio936Exportar.piece(parts, (id) => (hear.get(id) ?? null), me, (_, name) => { if (job === me) { S.load = name; bump(); } }); } catch (e) { if (job === me && open) { console.warn('[Looper]', e); tell('No pude traer los canales de esta parte. Puedes grabar con su tempo y sus acordes.', true); } } if (job !== me || !open) return;
  const bars = parts.reduce((n, p) => n + p.bars, 0), L = samples(bars, bpm, R()), rest = own(); S.tracks = []; for (const t of few(got?.tracks || [])) { const kind = kindFor(t.sound), id = 's:' + t.id, was = S.mix[id]; S.tracks.push({ ...track(kind, S.tracks), id, song: true, name: t.name, vol: was ? was.vol : clamp(Math.sqrt(t.vol / 1.4), 0, 1), mute: was ? was.mute : t.mute, layers: [{ id: '', x: t.x, pos: 0, mic: false }] }); }
  S.ofSong = S.tracks.length > 0; const drums = S.tracks.some((t) => t.kind === 'bateria' && !t.mute); S.mode = 'mia'; S.song = { key: parts[0].key, from: parts[0].from, label, bars, bpm, chords: got?.chords || [], title: got?.title || B()?.getTitle?.() || '', many: parts.length > 1 };
  if (rest.some((t) => t.mine)) S.tracks.push(...rest); else { S.click = !drums; S.scenes = []; S.tracks.push(mineFor(door.inst)); if (kindFor(door.inst) !== 'voz') S.tracks.push(mineFor('voz')); S.tracks.forEach((t) => { if (!t.song) t.mine = true; }); }
  // Lo que se grabó en la barra de la práctica, encima de esta misma parte.
  for (const c of layers) { if (S.brought.includes(c.id) || c.mute || c.zone.length !== 1 || Math.abs(c.bpm - bpm) > .01 || Math.abs(c.sec - bars * 240 / bpm) > .05) continue; const b = await T().getTakeBuffer({ id: c.id, savedLocal: true }).catch(() => null); if (job !== me) return; if (!b) continue; const kind = kindFor(c.lane); let t = own().find((x) => x.kind === kind); if (!t) { if (S.tracks.length >= max()) continue; t = Object.assign(mineFor(c.lane), { mine: true }); S.tracks.push(t); } const x = b.getChannelData(0).slice(); for (let i = 0; i < x.length; i++) x[i] *= c.vol ?? 1; const l = { id: 'lazo' + uid(), x, pos: 0, mic: !!c.mic }; t.layers.push(l); S.brought.push(c.id); store(l).then(save); }
  if (S.ofSong || !empty()) { S.L = L; S.bars = bars; S.bpm = bpm; } if (!own().some((t) => t.id === S.sel)) S.sel = own()[0].id; S.load = ''; job = null; S.tracks.forEach((t) => { render(t); if (N) level(t); }); save(); bump();
}
// Hasta seis canales de la canción: si hay más, los últimos van juntos.
function few(list) { const order = ['bateria', 'bajo', 'guitarra', 'piano', 'rhodes', 'sinte', 'cuerdas', 'vientos', 'otro', 'voz'], l = [...list].sort((a, b) => order.indexOf(kindFor(a.sound)) - order.indexOf(kindFor(b.sound)) || (a.id === 'banda:perc') - (b.id === 'banda:perc')); if (l.length <= 6) return l; const last = l.filter((t) => kindFor(t.sound) !== 'voz').slice(-(l.length - 5)), x = new Float32Array(last[0].x.length); last.forEach((t) => { if (!t.mute) for (let i = 0; i < x.length; i++) x[i] += t.x[i] * t.vol; }); return [...l.filter((t) => !last.includes(t)), { id: 'juntos', name: 'Lo demás', sound: 'otro', x, vol: 1, mute: false }]; }
export function leave() { open = false; if (job) { job.off = true; job.stop?.(); job = null; } S.load = ''; cancel(); if (S.on) stop(); letGo(); clearInterval(clock); S.undo?.end(); S.learn = ''; S.keys = false; ear2?.terminate(); ear2 = null; waits.clear(); if (access) { ports.forEach((p) => p.removeEventListener('midimessage', onMidi)); ports = []; } deaf(); flush(); W.Studio936Respaldo?.soon(); }

// ── Hacer la canción ──
const loops = () => S.tracks.filter(has).map((t) => ({ t, id: t.id, x: lap(t) }));
const buffer = (x) => { const p = peak(x), b = ctx().createBuffer(1, x.length, R()); if (p > .98) for (let i = 0; i < x.length; i++) x[i] *= .98 / p; b.copyToChannel(x, 0); return b; };
export const step = () => Math.max(1, S.bars); export const lapsOf = (on) => Math.max(1, ...S.tracks.filter((t) => has(t) && on.includes(t.id)).map((t) => t.k * (t.turn === 'media' ? 2 : 1)));
// line: [{ name, bars, on }]. Cada pista llega completa a su canal, cortada por secciones.
export async function toSong(line, title, tell2) {
  tell2('Juntando las vueltas'); if (S.on) stop(); const all = song(line, loops(), S.L / S.bars), stems = []; for (const s of all) { if (!s.any) continue; const t = find(s.id); stems.push({ role: INST[t.kind][5], name: t.name, volume: Math.min(1, t.vol), blob: T().wav(buffer(s.x)) }); await new Promise((r) => setTimeout(r)); }
  return W.Studio936KaraokeDaw.open('lazo' + uid(), (text) => tell2(text), { title, author: '', bpm: Math.round(S.bpm * 1000) / 1000, stems, cut: sections(line) });
}
export async function toDesk(line, title) {
  if (S.on) stop(); const all = song(line, loops(), S.L / S.bars), o = new Float32Array(all[0].x.length); all.forEach((s) => { const v = find(s.id).vol ** 2 * 1.4; for (let i = 0; i < o.length; i++) o[i] += s.x[i] * v; }); const got = await W.Studio936Library.importFiles([new File([T().wav(buffer(o))], title.replace(/[\\/:*?"<>|]+/g, ' ') + '.wav', { type: 'audio/wav' })]); if (!got?.[0]) return null; got[0].bpm = Math.round(S.bpm * 100) / 100; W.Studio936Library.motor.saved(); return got[0];
}
// A la parte de la canción abierta, encima de lo que ya tenga: solo lo grabado aquí.
export async function toPart() {
  const p = S.song; if (S.on) stop(); if (!sections2().some((x) => x.key === p.key)) throw { says: 'Esa parte ya no está en la canción abierta.' }; const job = T().beginImport(); try { for (const { t, x } of loops()) { if (t.mute || t.song) continue; const n = Math.round(p.bars * 240 / p.bpm * R()), y = new Float32Array(n), v = t.vol; for (let i = 0; i < n; i++) y[i] = x[i % x.length] * v; await job.add(INST[t.kind][4] === 'voz' ? T().nextVoice() : INST[t.kind][4], { key: p.key, from: p.from || 0, bars: p.bars }, buffer(y), 0, 'Looper: ' + t.name, true); } } catch (e) { job.end(); T().undoTracks(); throw e; } job.end();
}
W.addEventListener('pagehide', () => { if (open) flush(); });
// Para js/respaldo.js: no tocar lo que está abierto, y leer otra vez lo que llegó de otro equipo.
W.Studio936LooperAl = { busy: () => open, fresh() { if (!open) S.ready = false; } };
