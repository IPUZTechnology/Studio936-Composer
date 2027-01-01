// El sonido, el reloj y lo que se guarda de la Caja de ritmos. La pantalla está en main.jsx; las cuentas, en patron.mjs.
import * as C from './patron.mjs';
const W = window, ctx = () => W.__studio936AudioCtx, chart = () => W.Studio936SuiteProChart, bridge = () => W.Studio936AppBridge || {}, T = () => W.Studio936TrackRecorder, BASE = 'js/baterias/', VER = '?v=1', DRAFT = 's936_caja_v1', LANE = 'bateria';
export const S = { open: false, d: C.blank(), sel: 0, keys: [], key: '', song: false, rec: false, on: false, solo: false, say: '', bad: false, undo: [], mine: [], sounds: [], force: .85, rolls: 1, all: false, hot: {}, at: null, busy: '', pick: null, mic: null, tick: 0 };
const subs = new Set(); export const bump = () => { S.tick++; subs.forEach((f) => f()); }; export const watch = (f) => { subs.add(f); return () => subs.delete(f); }; export const seen = () => S.tick;
export const tell = (t, bad) => { S.say = t; S.bad = !!bad; bump(); }, bpm = () => Number(chart()?.getCurrentChartBpm?.()) || Number(bridge().getBpm?.()) || 95, title = () => String(bridge().getTitle?.() || '');
export const part = () => S.keys.find((x) => x.key === S.key) || S.keys[0] || { key: '', label: 'esta parte', bars: 4 };
const copy = (o) => JSON.parse(JSON.stringify(o)), uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ── Lo guardado ── El ritmo empezado, en este navegador; los sonidos y las cajas propias, en su base.
function keep() { try { localStorage.setItem(DRAFT, JSON.stringify({ title: title(), d: S.d })); } catch (_) {} }
export function mark(what) { const l = S.undo[S.undo.length - 1]; if (what && l && l.what === what && Date.now() - l.at < 900) { l.at = Date.now(); return; } S.undo.push({ d: copy(S.d), what, at: Date.now() }); if (S.undo.length > 60) S.undo.shift(); }
export function set(d, words, what) { mark(what); S.d = d; keep(); if (words) tell(words); else bump(); warm(); }
export function undo() { const u = S.undo.pop(); if (!u) return; S.d = u.d; keep(); warm(); tell('Deshecho.'); }
export const pad = (k, v) => { const d = copy(S.d); d.pads[S.sel][k] = v; set(d, '', k + S.sel); };
let db = null; const base = () => db || (db = new Promise((ok, no) => { const r = indexedDB.open('s936_caja', 1); r.onupgradeneeded = () => ['sonidos', 'cajas'].forEach((n) => r.result.createObjectStore(n, { keyPath: 'id' })); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; }));
const store = async (n, how, fn) => { const b = await base(); return new Promise((ok, no) => { const t = b.transaction(n, how), q = fn(t.objectStore(n)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
async function shelf() { try { S.mine = (await store('cajas', 'readonly', (s) => s.getAll())).sort((a, b) => b.at - a.at); S.sounds = (await store('sonidos', 'readonly', (s) => s.getAll())).sort((a, b) => b.at - a.at).map((x) => ({ id: x.id, name: x.name })); } catch (_) {} bump(); }
// Lo que llega de otro equipo (js/respaldo.js).
W.Studio936CajaPropia = () => { Object.keys(own).forEach((k) => own[k].lost && delete own[k]); shelf().then(() => warm()); };
export async function saveBox(name) {
  name = name.trim().slice(0, 24); if (!name) return; const was = S.mine.find((x) => x.name.toLowerCase() === name.toLowerCase()), o = { id: was ? was.id : uid(), name, at: Date.now(), box: S.d.box, pads: copy(S.d.pads) };
  try { await store('cajas', 'readwrite', (s) => s.put(o)); await shelf(); tell('Guardé tu caja «' + name + '», con sus sonidos y sus perillas.'); W.Studio936Respaldo?.soon(); } catch (_) { tell('No pude guardarla: el navegador no tiene espacio.', true); }
}
export async function dropBox(o) { await store('cajas', 'readwrite', (s) => s.delete(o.id)).catch(() => {}); W.Studio936Respaldo?.gone('caja', o.id); await shelf(); tell('Quité la caja «' + o.name + '». Tus sonidos siguen guardados.'); }
export function useBox(o) { const d = copy(S.d); d.box = o.box; d.pads = C.clean({ box: o.box, pads: o.pads }).pads; set(d, 'Tu caja «' + o.name + '», con el mismo ritmo.'); }
export const setBox = (id) => set(C.swapBox(S.d, id), 'Caja ' + C.BOXES.find((b) => b[0] === id)[1] + ', con el mismo ritmo y tus perillas.');

// ── Los sonidos ── De fábrica: un archivo por caja y un mapa. Propios: guardados sin comprimir.
let map = null; const files = {}, own = {};
const getMap = () => map || (map = fetch(BASE + 'cajas.json' + VER).then((r) => { if (!r.ok) throw 0; return r.json(); }).catch((e) => { map = null; throw e; }));
export let names = {};
const decode = (c, a) => new Promise((ok, no) => { const p = c.decodeAudioData(a, ok, no); if (p && p.then) p.then(ok, no); });
function file(box) {
  return files[box] || (files[box] = Promise.all([getMap(), fetch(BASE + 'caja-' + box + '.mp3' + VER).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((a) => decode(ctx(), a))]).then(([m, buf]) => {
    const x = buf.getChannelData(0), sr = buf.sampleRate, o = {}; Object.entries(m[box]).forEach(([i, [name, at, dur, gain]]) => { let k = Math.max(0, Math.round((at - .05) * sr)); const end = Math.round((at + .1) * sr); while (k < end && Math.abs(x[k]) < .012) k++; const on = Math.max(0, k / sr - .001); o[i] = { buf, on, dur: Math.min(at + dur, buf.duration) - on, gain, name }; }); return (files[box].ok = o);
  }).catch((e) => { delete files[box]; throw e; }));
}
function ownSound(id) {
  return own[id] || (own[id] = store('sonidos', 'readonly', (s) => s.get(id)).then((r) => { if (!r?.x?.length) throw new Error('no está'); const b = ctx().createBuffer(1, r.x.length, r.rate); b.copyToChannel(r.x, 0); let top = 0; for (const v of r.x) top = Math.max(top, Math.abs(v)); return (own[id].ok = { buf: b, on: 0, dur: b.duration, gain: top > 0 ? .7 / top : 1, name: r.name }); }).catch((e) => { own[id].lost = true; throw e; }));
}
const smp = (s) => (!s ? null : Array.isArray(s) ? files[s[0]]?.ok?.[s[1]] || null : own[s.own]?.ok || null), need = (s) => (Array.isArray(s) ? file(s[0]) : ownSound(s.own));
export const nameOf = (s, i) => (!s ? 'Tu sonido' : Array.isArray(s) ? names[s[0]]?.[s[1]]?.[0] || 'Pad ' + (i + 1) : s.name), lost = (s) => !!(s && s.own && own[s.own]?.lost), sound = (i = S.sel) => smp(S.d.pads[i].s);
let failed = false;
async function warm() { const l = S.d.pads.filter((p) => p.s && !smp(p.s) && !lost(p.s)); if (!l.length) return; const r = await Promise.allSettled(l.map((p) => need(p.s))); const net = r.some((x, i) => x.status === 'rejected' && Array.isArray(l[i].s)); if (net && !failed) tell('Los sonidos no cargaron. Revisa el internet y prueba otra vez.', true); failed = net; bump(); }

// ── Un golpe ── El mismo camino en vivo y al hacer el audio.
const MIX = { bombo: 1, bajo: -1, caja: -1, plato: -11, raspa: -9, perc: -2, nota: -5, fx: -9, mio: -1 }, curves = {}, ALONE = ['bombo', 'bajo', 'mio', 'fx', 'nota'];
const curve = (k) => { k = Math.round(k * 40); if (!curves[k]) { const n = 1025, o = curves[k] = new Float32Array(n), g = 1 + (k / 40) ** 2 * 24; for (let i = 0; i < n; i++) o[i] = Math.tanh((i / 512 - 1) * g) / Math.tanh(g); } return curves[k]; };
function hit(c, out, live, i, p, vel, when) {
  const s = smp(p.s); if (!s) return; const kind = C.kindOf(p.s, i), a = s.on + p.in * s.dur, span = Math.max(.005, (p.out - p.in) * s.dur), rate = 2 ** (p.tone / 12), full = span / rate, src = c.createBufferSource(), env = c.createGain(), gate = c.createGain(); when = Math.max(when, c.currentTime);
  src.buffer = s.buf; src.playbackRate.value = rate; const long = p.len >= .995 ? full : Math.max(.025, full * p.len ** 2), g = s.gain * 10 ** (MIX[kind] / 20) * vel ** 1.25 * (p.vol / .8) ** 2 * (Array.isArray(p.s) ? 1 : .55);
  env.gain.setValueAtTime(g, when); if (long < full) env.gain.setTargetAtTime(0, when + long * .35, long * .22); else { env.gain.setValueAtTime(g, when + full * .96); env.gain.linearRampToValueAtTime(0, when + full); }
  src.connect(env); let end = env; if (p.drive > .01) { const pre = c.createGain(), w = c.createWaveShaper(), post = c.createGain(), k = 1.4; pre.gain.value = k; w.curve = curve(p.drive); w.oversample = '2x'; post.gain.value = .8 / k / (1 + p.drive * 1.1); end.connect(pre); pre.connect(w); w.connect(post); end = post; }
  if (p.cut < .995) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(c.sampleRate * .45, 90 * 2 ** (p.cut * 7.8)); f.Q.value = 1.1; end.connect(f); end = f; }
  if (Math.abs(p.pan) > .02 && c.createStereoPanner) { const n = c.createStereoPanner(); n.pan.value = p.pan; end.connect(n); end = n; } end.connect(gate); gate.connect(out); src.start(when, a, span); src.stop(when + Math.min(full, long * 2.6) + .02);
  // El pie cierra el platillo, y un bombo o un bajo largo no se monta sobre el siguiente.
  const group = kind === 'plato' && (i === 4 || i === 5) ? 'pie' : ALONE.includes(kind) ? 'p' + i : ''; if (group) { const was = live.get(group); if (was) { was.gate.gain.setTargetAtTime(0, when, .006); } live.set(group, { gate }); }
}
let N = null; const boot = () => { const c = ctx(); if (N && N.c === c) return N; const out = c.createGain(), eye = c.createAnalyser(); out.gain.value = .9; eye.fftSize = 1024; out.connect(eye); out.connect(W.__studio936MasterBus || c.destination); return (N = { c, out, eye, live: new Map(), b: new Float32Array(1024), top: 0 }); };
export function meter() { if (!N) return 0; N.eye.getFloatTimeDomainData(N.b); let p = 0; for (const v of N.b) p = Math.max(p, Math.abs(v)); return (N.top = Math.max(p, N.top * .9)); }
const flash = (i) => { S.hot[i] = performance.now(); };
const play1 = (i, vel, when) => hit(ctx(), boot().out, boot().live, i, S.d.pads[i], vel, when), quiet = (i) => S.d.pads[i].mute || (S.solo && i !== S.sel);

// ── Tocar ── held: los dedos puestos. Con «Repetir solo», mientras el dedo siga, el golpe se repite, pegado al reloj si está sonando.
const held = new Map(); let run = null, beat = null; const tickNow = () => (ctx().currentTime - run.t0) / run.step * C.STEP, when = (t) => run.t0 + (t / C.STEP + C.late(S.d.swing, ((t % C.vuelta()) + C.vuelta()) % C.vuelta())) * run.step;
export function press(i, vel = .85, id = 'x') {
  const c = ctx(); if (!c || S.pick) return; c.resume(); boot(); if (S.sel !== i) { S.sel = i; } const p = S.d.pads[i]; if (!p.s) { tell('Este pad está libre: grábale un sonido con el micrófono, sácalo de un MP3 o escoge uno.'); return; } if (lost(p.s)) { tell('El sonido «' + p.s.name + '» no está en este navegador. Escoge otro.', true); return; }
  if (!smp(p.s)) { warm(); bump(); return; } if (p.rep) { held.set(id, { i, vel, n: 0, t0: c.currentTime, next: run ? Math.ceil((tickNow() - 1) / p.rep) * p.rep : 0 }); repeat(); beat = beat || setInterval(repeat, 20); }
  else { play1(i, vel, c.currentTime); flash(i); if (S.rec && run && c.currentTime > run.t0 - .12) { const pos = tickNow() - Math.min(.2, c.outputLatency || 0) / run.step * C.STEP; put(i, C.nearest(S.d.swing, pos), vel); } } bump();
}
export const release = (id = 'x') => { held.delete(id); if (!held.size) { clearInterval(beat); beat = null; } }; const letGo = () => { held.clear(); clearInterval(beat); beat = null; };
function repeat() {
  const c = ctx(), to = c.currentTime + .09; held.forEach((h) => { const p = S.d.pads[h.i], rep = p.rep; if (!rep) return; const v = h.vel * (h.n % 2 ? .82 : 1);
    if (run) { while (when(h.next) < to) { const t = h.next; h.next += rep; h.n++; if (t < 0 && S.rec) continue; play1(h.i, v, when(t)); flash(h.i); if (S.rec) put(h.i, t, v); } }
    else { const s = 60 / bpm() / 4 / C.STEP; while (h.t0 + h.next * s < to) { play1(h.i, v, h.t0 + h.next * s); h.next += rep; h.n++; flash(h.i); } } });
}
// Escribir lo que se toca: cae en el ritmo que está sonando en ese compás, y esa vez no suena doble.
function put(i, tick, vel) { if (tick < 0) return; if (!run.pass) { mark(); run.pass = true; } const total = part().bars * C.vuelta(), at = tick % total; C.write(S.d, C.letterAt(S.d, Math.floor(at / C.vuelta())), i, at, vel); if (when(tick) > ctx().currentTime - .02 || tick >= run.i * C.STEP) run.skip.add(i + ':' + tick); keep(); bump(); }
function click(t, strong) { const c = ctx(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = strong ? 1500 : 1000; g.gain.setValueAtTime(.13, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); o.connect(g); g.connect(W.__studio936MasterBus || c.destination); o.start(t); o.stop(t + .06); }
const Co = () => W.Studio936Compas, pulsoDe = (k) => (Co() ? Co().clic(k) : k % 4 ? 0 : k ? 1 : 2);
function clock(t0) {
  const c = ctx(), r = run = { t0, step: 60 / bpm() / 4, i: 0, skip: new Set(), marks: [] }; boot(); S.on = true; r.timer = setInterval(go, 25); go(); requestAnimationFrame(follow); bump();
  function go() {
    if (run !== r) return; const all = part().bars * C.PASOS;
    while (r.t0 + r.i * r.step < c.currentTime + .13) {
      if (r.end && r.i >= r.end) break; const s = r.i % all, bar = Math.floor(s / C.PASOS), k = s % C.PASOS, base = r.i * C.STEP, letter = C.letterAt(S.d, bar);
      Object.entries(S.d.pats[letter]).forEach(([i, l]) => C.golpes(l, k).forEach(([t, v]) => { const abs = base + (t - k * C.STEP); if (r.skip.delete(i + ':' + abs) || quiet(+i)) return; play1(+i, v, when(abs)); r.marks.push([when(abs), +i]); }));
      const pulso = pulsoDe(k); if (S.rec && !S.song && pulso) click(r.t0 + r.i * r.step, pulso === 2); r.marks.push([r.t0 + r.i * r.step, -1, { bar, k, letter }]); r.i++;
    } r.marks.sort((a, b) => a[0] - b[0]);
  }
  function follow() { if (run !== r) return; const now = c.currentTime - (c.outputLatency || 0); let moved = false; while (r.marks.length && r.marks[0][0] <= now) { const m = r.marks.shift(); if (m[1] < 0) { S.at = m[2]; moved = true; } else flash(m[1]); } if (moved) bump(); requestAnimationFrame(follow); }
}
export async function play() {
  if (run) stop(); const c = ctx(); if (!c) return; c.resume(); boot(); await warm(); if (!S.open || run) return;
  if (S.song) {
    // Con la canción: la toca el Chart sin su batería ni la que ya esté en el canal, y este reloj se pega al suyo.
    const eng = chart()?.practice, P = part(); if (eng) { S.hush = eng.quiet(); eng.quiet({ ...S.hush, bateria: true }); T().skipLane(LANE); let began = 0; const on = () => { began = c.currentTime + .03; }; addEventListener('studio936:chart-practice-start', on, { once: true }); const ok = eng.start(P.key, true); removeEventListener('studio936:chart-practice-start', on);
      if (ok && began) { clock(began); run.end = P.bars * C.PASOS; S.loop = () => { if (!run) return; clearInterval(run.timer); clock(c.currentTime + .03); run.end = P.bars * C.PASOS; }; S.ended = () => { if (run) stop(true); }; addEventListener('studio936:chart-practice-loop', S.loop); addEventListener('studio936:chart-practice-stop', S.ended); return; } }
    stop(); tell('Abre el Chart y ponle acordes a ' + P.label + ' para oírla con la canción.', true); return;
  }
  if (S.rec) { const b = 60 / bpm(), t0 = c.currentTime + .1; const van = Co() ? Co().conteo() : [0, 1, 2, 3].map((en) => ({ en, fuerte: !en })), fin = C.PASOS === 12 ? Math.ceil((van[van.length - 1].en + .1) / 3) * 3 : 4; van.forEach((x) => click(t0 + x.en * b, x.fuerte)); clock(t0 + fin * b); tell('Cuenta ' + (van.length === 4 ? 'uno, dos, tres, cuatro' : van.length === 3 ? 'uno, dos, tres' : 'los golpes') + '… y toca. Cada golpe queda escrito, y cada vuelta puedes sumar más.'); return; } clock(c.currentTime + .06);
}
export function stop(silent) {
  if (run) clearInterval(run.timer); run = null; letGo(); S.on = false; S.at = null; if (S.loop) { removeEventListener('studio936:chart-practice-loop', S.loop); removeEventListener('studio936:chart-practice-stop', S.ended); S.loop = S.ended = null; }
  if (S.hush) { const q = S.hush; S.hush = null; if (!silent) chart()?.stopChartRhythmConsole?.({}); chart().practice.quiet({ tu: false, banda: false, bateria: false, ...q }); T().skipLane(null); } bump();
}
export function setSong(v) { const on = S.on; stop(); S.song = v; if (v) S.rec = false; bump(); if (on) play(); }
export function setPart(key) { const on = S.on; stop(); S.key = key; bump(); if (on) play(); }
export function setRec() { S.rec = !S.rec; if (S.rec) { S.song = false; play(); } else { stop(); tell('Listo. Afina lo que tocaste en los pasos de abajo.'); } }

export function beatOf(genre, variant) {
  const R = W.Studio936Ritmos, g = R.GENRES.find((x) => x.id === genre), q = R.preset(genre, variant), p = q && (R.medida ? R.medida(q, C.PASOS) : q); if (!p) return; const box = C.boxFor(genre); let d = C.fromBeat(S.d, p, g.name + ' · ' + variant, box || S.d.box); if (box && box !== d.box) d = C.swapBox(d, box); if (S.rec) { S.rec = false; stop(); }
  set(d, g.name + ', ' + variant.toLowerCase() + ', con la caja ' + C.BOXES.find((b) => b[0] === d.box)[1] + '. Cambia la caja, los sonidos o los pasos a tu gusto.'); if (!S.on) play();
}

// ── Ponerlo en el canal ──
export async function render(d, bars, tempo = bpm(), c = ctx()) {
  d = C.clean(d); await Promise.all(d.pads.map((p, i) => (p.s && !p.mute && C.LETTERS.some((l) => d.pats[l][i]) ? need(p.s).catch((e) => { if (Array.isArray(p.s)) throw e; }) : null))); const step = 60 / tempo / 4, off = new OfflineAudioContext(2, Math.round(bars * C.PASOS * step * c.sampleRate), c.sampleRate), out = off.createGain(), live = new Map(); out.gain.value = .9; out.connect(off.destination);
  C.expand(d, bars).forEach((h) => hit(off, out, live, h.pad, d.pads[h.pad], h.vel, h.at * step)); const b = await off.startRendering(); let top = 0; for (let k = 0; k < 2; k++) for (const v of b.getChannelData(k)) top = Math.max(top, Math.abs(v)); if (top < 1e-4) throw { says: 'Tu ritmo está vacío: pon golpes en los pasos o toca los pads.' };
  if (top > .94) for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); for (let i = 0; i < x.length; i++) x[i] *= .94 / top; } return b;
}
const family = (k) => k.replace(/__occ\d+$/, '').replace(/\d+$/, '');
export function places() { const P = part(), kin = S.keys.filter((x) => family(x.key) === family(P.key)), o = [['En ' + P.label, [P]]]; if (kin.length > 1) o.push(['En las ' + kin.length + ' partes como esta: ' + kin.map((x) => x.label).join(', '), kin]); if (S.keys.length > kin.length) o.push(['En toda la canción', S.keys]); return o; }
export async function toLane(list) {
  stop(); if (!list[0]?.key) return tell('Tu canción todavía no tiene partes.', true); S.busy = 'Poniendo la batería…'; bump(); const d = copy(S.d), beat2 = { ...C.toBeat(d), caja: d }; beat2.name = (d.name || 'Caja de ritmos').slice(0, 40);
  try { const made = {}; for (const x of list) made[x.bars] = made[x.bars] || await render(d, x.bars); await T().addDrums(list.map((x) => ({ key: x.key, bars: x.bars, buffer: made[x.bars], drums: beat2 })), beat2, d.name || 'Caja de ritmos'); S.busy = ''; close(); T().say?.('🥁 La batería quedó en ' + (list.length === 1 ? list[0].label : list.length + ' partes') + '. Ahí se calla la automática. Deshacer: Ctrl Z.'); }
  catch (e) { console.warn('[Caja]', e); S.busy = ''; tell(e?.says || 'No pude ponerla en el canal. Tu ritmo sigue aquí: prueba otra vez.', true); }
}

// ── Tus sonidos ──
const mono = (b) => { const o = new Float32Array(b.length); for (let k = 0; k < b.numberOfChannels; k++) { const x = b.getChannelData(k); for (let i = 0; i < o.length; i++) o[i] += x[i] / b.numberOfChannels; } return o; };
async function addSound(x, rate, name) {
  const id = uid(); await store('sonidos', 'readwrite', (s) => s.put({ id, name, rate, x, at: Date.now() })); W.Studio936Respaldo?.soon(); await ownSound(id); S.sounds.unshift({ id, name }); useSound({ own: id, name }, 'Quedó en el pad ' + (S.sel + 1) + '. Recórtalo con las líneas blancas o cámbiale el tono con las perillas.');
}
export function useSound(s, words) { const d = copy(S.d), p = d.pads[S.sel]; p.s = s; p.in = 0; p.out = 1; set(d, words || 'Ahora el pad ' + (S.sel + 1) + ' suena así.'); need(s).then(() => { if (S.open && !S.on) { play1(S.sel, .85, ctx().currentTime); flash(S.sel); } bump(); }).catch(() => {}); }
export async function preview(s) { ctx().resume(); try { await need(s); hit(ctx(), boot().out, boot().live, S.sel, { ...C.newPad('urbana', S.sel), s }, .85, ctx().currentTime); } catch (_) { tell('Ese sonido no cargó.', true); } }
export async function forget(id) { await store('sonidos', 'readwrite', (s) => s.delete(id)).catch(() => {}); W.Studio936Respaldo?.gone('sonido', id); S.sounds = S.sounds.filter((x) => x.id !== id); delete own[id]; const d = copy(S.d); let used = false; d.pads.forEach((p) => { if (p.s?.own === id) { p.s = null; used = true; } }); if (used) { S.d = d; keep(); } tell('Borré ese sonido.'); }
export async function micOn() {
  if (S.mic) return micOff(); if (T()?.isRecordingActive?.()) return tell('Hay otra grabación andando. Termínala primero.', true); stop(); const me = S.mic = { wait: true }; bump(); let stream = null;
  try { stream = await (W.Studio936Entrada ? W.Studio936Entrada.open({ title: '¿Por dónde entra tu sonido?', go: '● Grabar' }) : navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })); } catch (_) { if (S.mic === me) { S.mic = null; tell('No pude abrir el micrófono. Revisa el permiso del navegador.', true); } return; }
  if (!stream) { if (S.mic === me) { S.mic = null; bump(); } return; } if (S.mic !== me) { stream.getTracks().forEach((t) => t.stop()); return; }
  const c = ctx(); await c.resume(); const src = c.createMediaStreamSource(stream), eye = c.createAnalyser(), bits = [], rec = new MediaRecorder(stream); eye.fftSize = 1024; src.connect(eye); rec.ondataavailable = (e) => e.data.size && bits.push(e.data);
  Object.assign(me, { wait: false, at: performance.now(), eye, line: [], b: new Float32Array(1024), rec, end() { clearTimeout(me.t); try { src.disconnect(); } catch (_) {} stream.getTracks().forEach((t) => t.stop()); } }); me.t = setTimeout(micOff, 8000);
  rec.onstop = async () => { me.end(); if (me.off) return; try { const b = await decode(c, await new Blob(bits, { type: rec.mimeType }).arrayBuffer()), x = mono(b), t = C.trim(x, b.sampleRate); if (!t) { tell('No se oyó nada. Acércate al micrófono y prueba otra vez.', true); return; } await addSound(x.slice(...t), b.sampleRate, 'Grabado ' + (S.sounds.length + 1)); } catch (e) { console.warn('[Caja]', e); tell('No pude guardar esa grabación. Prueba otra vez.', true); } };
  rec.start(); tell('Grabando: haz el sonido y pulsa «Parar». Se recorta solo.');
}
export function micOff(cancel) { const m = S.mic; if (!m) return; S.mic = null; if (m.rec) { m.off = cancel === true; if (m.rec.state !== 'inactive') m.rec.stop(); } bump(); }
export function micLine() { const m = S.mic; if (!m?.eye) return null; m.eye.getFloatTimeDomainData(m.b); let p = 0; for (const v of m.b) p = Math.max(p, Math.abs(v)); m.line.push(p); return m.line; }
// Sacar un pedazo de un MP3. pick: { name, x, rate, from (ventana, seg), a, b (seg) }.
const VIEW = 6;
export async function openFile(f) {
  if (!f) return; if (f.size > 150e6) return tell('Ese archivo es muy grande. Prueba con uno de menos de 150 MB.', true); stop(); S.busy = 'Abriendo «' + f.name + '»…'; bump();
  try { const b = await decode(ctx(), await f.arrayBuffer()), x = mono(b), rate = b.sampleRate, t = C.trim(x, rate); if (!t) throw 0; const a = C.snap(x, rate, t[0] + .02 * rate) / rate; S.pick = { name: f.name.replace(/\.[^.]+$/, '').slice(0, 24), x, rate, sec: x.length / rate, view: Math.min(VIEW, x.length / rate), from: Math.max(0, Math.min(a - .3, x.length / rate - Math.min(VIEW, x.length / rate))), a, b: Math.min(x.length / rate, a + .6), buf: b }; }
  catch (_) { tell('No pude leer ese archivo. Prueba con un MP3, un WAV, un M4A o un MP4.', true); } S.busy = ''; bump();
}
export function pickMove(o, end) {
  const p = S.pick; if (!p) return; Object.assign(p, o); if (end === 'a') { const len = p.b - p.a; p.a = C.snap(p.x, p.rate, p.a * p.rate) / p.rate; if (o.keep) p.b = p.a + len; } delete p.keep; p.from = Math.max(0, Math.min(p.sec - p.view, p.from)); p.a = Math.max(0, Math.min(p.sec - .02, p.a)); p.b = Math.max(p.a + .02, Math.min(p.sec, p.a + 8, p.b)); bump();
}
let ear = null; export function pickHear(whole) { ear?.stop(); ear = null; const p = S.pick; if (!p) return; const c = ctx(); c.resume(); const s = ear = c.createBufferSource(); s.buffer = p.buf; s.connect(boot().out); s.start(0, whole ? p.from : p.a, whole ? p.view : p.b - p.a); }
export async function pickUse() { const p = S.pick; if (!p) return; pickClose(); const x = p.x.slice(Math.round(p.a * p.rate), Math.round(p.b * p.rate)), n = Math.min(x.length, Math.round(p.rate * .003)); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; try { await addSound(x, p.rate, p.name); } catch (_) { tell('No pude guardarlo: el navegador no tiene espacio.', true); } }
export function pickClose() { ear?.stop(); ear = null; S.pick = null; bump(); }

// ── Teclado y MIDI ── Las teclas tienen la forma de los pads: abajo Z X C V, arriba 1 2 3 4. En un controlador, del Do1 (36) para arriba, como en casi todos.
export const KEYS = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'Digit1', 'Digit2', 'Digit3', 'Digit4'];
let midi = null; const onMidi = (e) => { const [st, m, v] = e.data, i = m - 36, k = st & 240; if (i < 0 || i > 15 || !S.open || document.visibilityState !== 'visible') return; if (k === 144 && v) press(i, Math.max(.15, v / 127), 'm' + m); else if (k === 128 || k === 144) release('m' + m); };
const hook = () => midi.inputs.forEach((x) => { x.removeEventListener('midimessage', onMidi); if (S.open) x.addEventListener('midimessage', onMidi); });
async function midiOn() { try { midi = midi || await navigator.requestMIDIAccess?.(); } catch (_) {} if (!midi || !S.open) return; midi.onstatechange = hook; hook(); if (midi.inputs.size) tell('Tu controlador MIDI ya toca los pads.'); }

export async function open(o = {}) {
  if (S.open) return; C.compas(W.Studio936Compas?.pasos() || 16, W.Studio936Compas?.ahora().pulso); try { S.keys = W.Studio936Pentagram.parts(); } catch (_) { S.keys = []; } bridge().stopPlayback?.(); chart()?.stopChartRhythmConsole?.({});
  Object.assign(S, { open: true, sel: 0, key: S.keys.some((x) => x.key === o.key) ? o.key : S.keys[0]?.key || '', song: false, rec: false, solo: false, all: false, undo: [], bad: false, pick: null, mic: null, busy: '', say: 'Escoge un ritmo, toca los pads o arma el tuyo en los pasos de abajo.', was: document.activeElement });
  const kept = o.take?.drums?.caja; if (kept) { S.d = C.clean(kept); S.say = 'Esta es la batería que tienes puesta. Cámbiala y vuelve a ponerla.'; } else { let d = null; try { const k = JSON.parse(localStorage.getItem(DRAFT) || 'null'); if (k && k.title === title()) d = C.clean(k.d); } catch (_) {} if (d) { S.d = d; if (C.total(d)) S.say = 'Aquí está el ritmo que dejaste empezado.'; } else S.d = C.blank(); }
  bump(); getMap().then((m) => { names = m; bump(); }, () => {}); shelf(); warm(); midiOn();
}
export function close() { if (!S.open) return; micOff(true); pickClose(); stop(); S.open = false; if (midi) hook(); try { N?.out.disconnect(); N?.eye.disconnect(); } catch (_) {} N = null; bump(); S.was?.isConnected && S.was.focus({ preventScroll: true }); }
export function toDrums() { const key = S.key; close(); W.Studio936Tambores.open({ key, stay: true }); }
export const pattern = () => copy(S.d);
