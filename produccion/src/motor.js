// El motor del Estudio: arma los canales, los limpia, los hace sonar con la mezcla y saca el máster. Lo que se oye y lo que se descarga salen de la misma mesa.
import { useSyncExternalStore } from 'react';
import { asStudio, boost, canon, cleanFix, family, firstMix, folded, gainOf, heardIn, leadOf, mark as seal, moveIn, partIds, printOf, rideAt, rideGain, settle, TONES, trimOf } from './mezcla.mjs';
import { needs, suggest } from './preparar.mjs';
import * as Pro from './pro.js';
import * as Sala from './sala.js';
import * as Cinta from './cinta.mjs';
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
const { ask } = crew('js/master-trabajo.js?v=1'), prep = crew('js/preparar-trabajo.js?v=2');
const copy = (b) => Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i).slice());

// ── El lugar ── Un eco hecho siempre igual, para que el máster suene como la mezcla. n: cuánto dura; pre: qué tan lejos está la pared; k: qué tan rápido se apaga; dark: cuánto brillo pierde.
const ROOMS = { cabina: { n: .45, pre: .006, k: 15, dark: 3 }, sala: { n: 1.7, pre: .014, k: 4, dark: 2.2 }, teatro: { n: 3.2, pre: .03, k: 2.1, dark: 1.5 }, iglesia: { n: 5.5, pre: .045, k: 1.15, dark: .9 } }, rooms = new Map();
const TAIL = 3, tailOf = (st) => ({ iglesia: 5 }[st.place] || TAIL); // lo mismo que traen los canales después del último compás (js/exportar.js)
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
    const even = g(), force = g(0), room1 = c.createBiquadFilter(), give = g(0), hole = g(), holeBy = g(0), vol = g(0), ride = g(), main = g(), raw = g(0), dry = g(), air = c.createBiquadFilter(), pan = c.createStereoPanner(), send = g(0); room1.type = 'peaking'; room1.frequency.value = 2400; room1.Q.value = .6; air.type = 'lowpass'; air.frequency.value = 20000; air.Q.value = .5;
    [...f, room1, air].forEach((n) => { try { n.gain.automationRate = n.frequency.automationRate = 'k-rate'; } catch (_) {} }); // muestra por muestra saldría cinco veces más lento
    main.connect(f[0]); raw.connect(f[0]); f.forEach((n, i) => n.connect(f[i + 1] || even)); even.connect(room1); room1.connect(hole); hole.connect(vol); vol.connect(ride); ride.connect(air); air.connect(pan); pan.connect(dry); dry.connect(out); pan.connect(send); send.connect(cut); force.connect(even.gain); give.connect(room1.gain); holeBy.connect(hole.gain);
    let ear = null; if (live) { ear = c.createAnalyser(); ear.fftSize = 1024; ride.connect(ear); } return { t, f, force, give, holeBy, vol, dry, air, pan, send, ear, main, raw, ride, knobs: [...f.map((n) => n.gain), force.gain, vol.gain, pan.pan, dry.gain, send.gain, air.frequency, give.gain, holeBy.gain, main.gain, raw.gain] };
  });
  // En qué queda cada perilla en una parte. El orden es el de knobs.
  function values(st, test, part) {
    const gone = folded(st), lead = leadOf(list.filter((t) => !gone.has(t.id))), k0 = lead && heardIn(st, lead.id, part), heard = (id, k) => !k.mute && !gone.has(id) && (!test || test(id)), duck = st.open && lead && heard(lead.id, k0) && k0.vol > 3;
    return lines.map((l) => { const k = heardIn(st, l.t.id, part), d = k.d, on = duck && l.t !== lead ? 1 : 0, bare = live && M.raw === l.t.id, two = bare && l.t.base && l.t.base.buffer !== l.t.buffer; return [...k.eq.map((v) => (bare ? 0 : boost(v))), bare ? 0 : k.force / 100, heard(l.t.id, k) ? gainOf(k.vol) * trimOf(two ? l.t.base.lufs : l.t.lufs) : 0, k.p, 1 - d * .42, .02 + Math.pow(d, 1.3) * .5, 20000 * Math.pow(.32, d), on * -3.5, on * -.13, two ? 0 : 1, two ? 1 : 0]; });
  }
  function apply(hard) {
    const [st, test] = last, own = Object.keys(st.parts).length > 0, now = c.currentTime, pos = origin == null ? 0 : Math.max(0, now - origin), at = Math.max(0, song.spans.findLastIndex((s) => s.at <= pos + .001)), here = values(st, test, own && song.ids[at]), later = own && origin != null ? song.spans.map((s, i) => (i > at ? [s.at, values(st, test, song.ids[i])] : null)).filter(Boolean) : [];
    if (place !== st.place) { place = st.place; wet.buffer = room(c.sampleRate, place); }
    lines.forEach((l, i) => l.knobs.forEach((p, j) => { let v = here[i][j]; if (live) { p.cancelScheduledValues(now); hard ? p.setValueAtTime(v, now) : p.setTargetAtTime(v, now, .025); } else p.setValueAtTime(v, 0); for (const [t, all] of later) if (all[i][j] !== v) { v = all[i][j]; p.setTargetAtTime(v, origin + t, .03); } }));
  }
  // La línea de volumen dibujada: desde aquí hasta el final.
  function rides() { const st = last[0], now = c.currentTime, from = origin == null ? 0 : Math.max(0, now - origin); lines.forEach((l) => { const p = l.ride.gain, r = st.ride[l.t.id], bare = live && M.raw === l.t.id; p.cancelScheduledValues(now); if (!r || bare) { p.setValueAtTime(1, now); return; } p.setValueAtTime(rideGain(rideAt(r, from)), now); if (origin != null) for (let i = 0; i < r.length; i++) { const [t, y] = r[i]; if (t <= from) continue; const a = i ? Math.max(from, r[i - 1][0]) : from, y0 = rideAt(r, a), n = Math.abs(y - y0) < 1 ? 1 : 6; for (let k = 1; k <= n; k++) p.linearRampToValueAtTime(rideGain(y0 + (y - y0) * k / n), origin + a + (t - a) * k / n); } }); }
  return {
    lines, rides, set(st, test) { last = [st, test]; if (live || origin != null) apply(false); },
    start(at, from) { origin = at - from; apply(true); rides(); const gone = folded(last[0]), lead = leadOf(list.filter((t) => !gone.has(t.id))), src = (buffer, to) => { if (!buffer || from >= buffer.duration) return; const s = c.createBufferSource(); s.buffer = buffer; to.forEach((n) => s.connect(n)); s.start(at, from); playing.push(s); }; lines.forEach((l) => { if (gone.has(l.t.id)) return; src(l.t.buffer, [l.main]); src(l.t.even, [l.force]); if (live && l.t.base && l.t.base.buffer !== l.t.buffer) src(l.t.base.buffer, [l.raw]); }); if (lead) src(lead.sings, lines.filter((l) => l.t !== lead).flatMap((l) => [l.give, l.holeBy])); },
    stop() { origin = null; playing.forEach((s) => { try { s.stop(); } catch (_) {} s.disconnect(); }); playing = []; }, off() { this.stop(); try { wet.disconnect(); lines.forEach((l) => l.dry.disconnect()); } catch (_) {} }
  };
}

// ── Lo que se ve ──
export const M = {
  phase: '', part: 0, what: '', bad: '', notes: [], song: null, st: null, solo: null, sel: null, step: 'mezclar', piece: '', view: '', reels: [], reel: null, home: null, old: null, landed: '', plan: null, rels: null, raw: null, desk: 'banda', win: -1, clip: null, note: null, hint: '', blind: null, pro: null, playing: false, pos: 0, past: [], ear: 'master', where: 'sala', mix: null, out: null, ref: null, making: 0, gone: false, inv: false, style: '', out3: { inst: true, acap: false, corta: false }, pack: null
};
let job = null, table = null, exit = null, base = 0, hot = null, keep = 0, wait = 0, mixPrint = '', outPrint = '', lab = null, needles = null, busy = null, saveAt = 0, row = Promise.resolve();
// La canción que está abierta en el DAW.
const lib = () => W.Studio936Library, homeNow = () => { let p = {}; try { p = W.Studio936AppBridge.getProjectSnapshot() || {}; } catch (_) {} return { id: lib()?.openSong?.() || null, title: p.title || W.Studio936AppBridge?.getTitle?.() || 'Canción', author: p.author || '', style: p.style || '', print: lib()?.printNow?.() || '', old: lib()?.printNow?.(true) || '', copia: copyOf() }; };
// La canción que se pasó sin guardar lleva anotada cuál es su copia: cuando después se guarda sola y recibe su número, sigue siendo la misma y no se pierde la mezcla.
const copyOf = () => { try { return JSON.parse(localStorage.getItem(KEY))?.copia || ''; } catch (_) { return ''; } };
const fits = (m, h) => m.print === h.print || (!!h.old && m.print === h.old);
const matches = (m, h) => (m.song || h.id ? m.song === h.id || (!m.song && (h.copia === m.id || (m.title === h.title && fits(m, h)))) : m.title === h.title), isHome = (m) => !!m && !!M.home && matches(m, M.home);
const words = () => (M.song ? canFix().map((t) => t.name) : []);
const keepSt = () => { if (!M.st || !M.reel) return; const m = { ...M.reel, st: M.st, todo: lanes().every((t) => t.found) ? words() : M.reel.todo }; M.reel = m; M.reels = M.reels.map((x) => (x.id === m.id ? m : x)); Sala.note(m); if (isHome(m)) try { localStorage.setItem(KEY, JSON.stringify({ ...M.st, copia: m.id })); } catch (_) {} }; // con la canción abierta, su producción también viaja en ella
const save = () => { clearTimeout(saveAt); saveAt = setTimeout(keepSt, 250); };
const saveNow = () => { clearTimeout(saveAt); keepSt(); };
export const dur = () => M.song?.len || 0;
const BAD = { vacia: 'La canción todavía no tiene acordes ni partes. Compón algo y vuelve.', muda: 'No hay nada sonando: revisa que no esté todo apagado en los canales.', perdida: 'Ya no está el sonido de esta copia. Pasa la canción otra vez desde el DAW: tu mezcla se conserva.' }, NOROOM = 'Puede que falte memoria en este equipo: cierra otras pestañas y prueba otra vez.';

export const lanes = () => (M.song ? M.song.tracks.filter((t) => t.lane) : []);
export const track = (id) => M.song?.tracks.find((t) => t.id === id);
const lone = (rate, chans) => { const b = ctx().createBuffer(chans.length, chans[0].length, rate); chans.forEach((x, i) => b.copyToChannel(x, i)); return b; }, sound = (b) => ({ rate: b.sampleRate, chans: Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)) });
// ── Lo ya hecho ── Lo que toma tiempo queda en el equipo, un rato después de terminarlo. Al volver se usa si salió de lo mismo.
// HECHO: subirlo cuando cambien las cuentas de limpiar, afinar, mezclar o masterizar; si no, sonaría lo viejo.
const HECHO = '1', chansOf = (b) => Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), pend = new Map(); let diskAt = 0, disk = Promise.resolve();
const origin = (s = M.song) => (s.print = s.print || seal(canon([s.tune || 0, s.spans, s.key || 0, s.bpm]))), tagIn = (s, ...x) => seal(HECHO + canon(x)) + origin(s), tagOf = (...x) => tagIn(M.song, ...x);
function hold(name, w, facts, sounds) { if (!M.reel || M.reel.loose) return; pend.set(name, [M.reel, name, w, facts, sounds]); clearTimeout(diskAt); diskAt = setTimeout(flush, 3000); }
function flush() { clearTimeout(diskAt); const l = [...pend.values()]; pend.clear(); l.forEach((a) => { disk = disk.then(() => Sala.keep(...a)); }); }
const dress = ({ lufs, even, sings }) => [{ lufs, sings: !!sings }, [even, ...(sings ? [sings] : [])].map((b) => b.getChannelData(0))], undress = (r) => ({ lufs: r.facts.lufs, even: curve(r.sounds[0]), sings: r.facts.sings && curve(r.sounds[1]) });
const holdBase = (t) => { const [f, l] = dress(t.base); hold('b:' + t.id, tagOf(t.sound, t.plays || 0), { ...f, rate: t.base.buffer.sampleRate }, [...l, ...(t.pass ? chansOf(t.base.buffer) : [])]); }, holdDone = (t) => { const [f, l] = dress(t.done); hold('d:' + t.id, tagOf(t.sound, t.done.want, t.plays || 0), { ...f, rate: t.done.buffer.sampleRate }, [...l, ...chansOf(t.done.buffer)]); };
const revive = async (m, name, w, own) => { const r = await Sala.kept(m, name, w); if (!r) return null; const l = r.sounds.slice(r.facts.sings ? 2 : 1); return { ...undress(r), buffer: l.length ? lone(r.facts.rate, l) : own }; };
const holdMix = (name, w, { buffer, ...rest }) => hold(name, w, { ...rest, rate: buffer.sampleRate }, chansOf(buffer)), reviveMix = async (name, w) => { const r = await Sala.kept(M.reel, name, w); if (!r) return null; const { rate, ...rest } = r.facts; return { ...rest, buffer: lone(rate, r.sounds) }; };
const measure = async (t, buffer) => { const x = copy(buffer), r = await ask({ op: 'canal', chans: x, rate: buffer.sampleRate, voice: leadOf([t]) === t }, x.map((c) => c.buffer)); return { buffer, lufs: r.lufs > -69 ? r.lufs : -20, even: curve(r.even), sings: r.sings && curve(r.sings) }; };

// ── La puerta y la sala ──
const hushAll = async () => { M.gone = false; clearTimeout(keep); W.Studio936SuiteProChart?.stopChartRhythmConsole?.({}); W.Studio936AppBridge?.stopPlayback?.(); lib()?.hush?.(); try { await ctx()?.resume(); } catch (_) {} };
const list = async () => { M.reels = await Sala.list(); if (M.reel) M.reels = M.reels.map((m) => (m.id === M.reel.id ? M.reel : m)); };
// Sin copia o con la canción cambiada, pregunta; si no cambió nada, entra derecho a su cabina.
export async function open() { await hushAll(); M.bad = ''; M.home = homeNow(); await list(); const m = M.reels.find((x) => matches(x, M.home)); if (m && !m.song && M.home.id) { m.song = M.home.id; Sala.note(m); } if (m && fits(m, M.home)) { if (m.print !== M.home.print) { m.print = M.home.print; Sala.note(m); } return m.far ? rebuild(m, true) : enter(m); } askPass(m); }
function askPass(m) { halt(); M.old = m || null; M.plan = null; try { M.plan = X().channels(); } catch (e) { M.bad = BAD[e.message] || BAD.vacia; } M.view = 'pasar'; if (M.phase !== 'lista') drop(); tell(); }
export async function lobby() { halt(); saveNow(); M.bad = ''; M.home = homeNow(); M.view = 'sala'; tell(); await list(); tell(); try { M.rels = await lib()?.releases?.() || null; tell(); } catch (_) {} }
export const relOf = (m) => (m.song && M.rels ? M.rels.find((r) => r.source === 'compositions:' + m.song) : null), changed = (m) => isHome(m) && !fits(m, M.home), atHome = () => isHome(M.reel);
export async function removeReel(id) { if (M.reel?.id === id) { drop(); M.reel = null; } if (hot?.id === id) hot = null; await Sala.drop(id); await list(); tell(); }
export const relist = async () => { await list(); tell(); }, release = () => { if (!M.gone) return; saveNow(); drop(); M.reel = hot = null; };
export const repass = () => askPass(M.reels.find((m) => matches(m, M.home)));
const homeProject = () => { try { const { produccion, ...p } = W.Studio936AppBridge.getProjectSnapshot(); return p; } catch (_) { return null; } };
// Cada canal de la canción que está abierta en el DAW, listo para guardarse como copia.
async function tracksNow(me) {
  let last = 0; const s = await X().stems(me, (f, name) => { M.part = f * .9; M.what = name; if (performance.now() - last > 90) { last = performance.now(); tell(); } }); if (job !== me) return null;
  const key = document.getElementById('s936KeySelect'), at = key?.selectedIndex ?? -1; return { owes: s.owes, spans: s.spans, tune: s.tune, notes: s.notes, bpm: s.bpm, dur: s.dur, key: at >= 0 ? { root: at, minor: /m$/.test(key.selectedOptions[0].textContent), name: key.selectedOptions[0].textContent.trim() } : null, tracks: s.tracks.map(({ buffer, dry, takes, ...t }) => ({ ...t, sounds: [dry || buffer, ...(takes || [])].map(sound) })) };
}
// Pasar: se arma cada canal, se guarda la copia y queda en la sala. Si ya había una, cambia el sonido y se conserva lo hecho.
export async function pass() {
  saveNow(); drop(); M.reel = null; const me = job = {}, old = M.old, h = M.home, recipe = homeProject(); Object.assign(M, { phase: 'pasa', part: 0, what: 'Preparando los sonidos', bad: '' }); tell(); await new Promise((r) => setTimeout(r, 40));
  try {
    let st = old?.st; const song = await tracksNow(me); if (job !== me) return; if (!st) try { st = JSON.parse(localStorage.getItem(KEY)); } catch (_) {} if (!st?.tracks) st = null;
    if (old?.far) { await seat(old, song, me); if (job !== me) return; } M.what = 'Guardando la copia'; M.part = .92; tell(); if (old && !old.far) try { const was = await Sala.load(old); was.tracks.filter((t) => t.guest && !song.tracks.some((x) => x.id === t.id)).forEach((t) => song.tracks.push(t)); } catch (_) {}
    if (old && st) st = { ...st, oks: {} }; const m = await Sala.put({ sent: 0, todo: [], ...old, id: old?.id || 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), song: h.id || old?.song || null, title: h.title, author: h.author, style: h.style, print: h.print, at: Date.now(), fresh: true, again: !!old, st, n: song.tracks.length, len: song.dur, ver: newVer(), far: false, marks: {} }, song); await Sala.recipe(m, recipe); if (job !== me) return;
    hot = { id: m.id, song }; job = null; M.phase = ''; M.landed = m.id; if (m.loose) M.bad = 'Este equipo no tiene espacio para guardar la copia. Puedes trabajarla ahora, pero se pierde al cerrar la página.'; M.view = 'sala'; await list(); tell(); lib()?.releases?.().then((r) => { M.rels = r || null; tell(); }).catch(() => {});
  } catch (e) { if (job !== me || e.message === 'cancelado') return; console.warn('[Estudio]', e); job = null; M.phase = ''; M.bad = BAD[e.message] || 'No pude pasar la canción. ' + NOROOM; tell(); }
}
export const stopPass = () => { if (M.phase !== 'pasa') return; drop(); if (M.bringing) { M.view = 'sala'; return tell(); } askPass(M.old); };
const newVer = () => 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// Los invitados de una copia que llegó de otro equipo vuelven a tocar lo mismo. Si uno no puede, los demás siguen.
async function seat(m, song, me) {
  if (!m.guests?.length) return; M.reel = m; M.st = m.st || {}; M.song = { ...song, tracks: song.tracks.map((t) => ({ ...t, kind: t.sound, sound: t.lane && m.st?.voz?.[t.id] ? 'voz' : t.sound, dry: lone(t.sounds[0].rate, t.sounds[0].chans), takes: [] })) };
  try { for (const [id, plays] of m.guests) { M.what = 'Volviendo a llamar a los músicos'; M.part = .9; tell(); try { if (plays?.from === 'grabacion') await hearSong(me); if (job !== me) return; const { buffer, rest: idle, ...rest } = await learn(id.slice(6), plays || { ...PLAYS }); if (job !== me) return; if (song.tracks.some((t) => t.id === id)) continue; song.tracks.push({ ...rest, plays, sounds: [sound(buffer)] }); } catch (e) { console.warn('[Estudio] invitado', e); } } } finally { if (job === me) { M.song = M.st = M.reel = null; } }
}
// Una canción que se trabajó en otro equipo: llegaron su mezcla, sus cortes y sus vistos buenos. Su sonido se arma otra vez aquí, con sus grabaciones y la canción como era al pasarla.
// Falso si la persona se arrepiente. El DAW se usa un momento, y vuelve a quedar en la canción de esta copia.
let ready2 = null;
export async function prepare(m) {
  halt(); M.bad = ''; M.view = 'sala'; const L = lib(); let p = null, why = ''; try { p = await W.Studio936Respaldo.recipe(m.id); } catch (_) { why = 'red'; } const own = L.getCompositions().find((c) => c.id === m.song), fit = own && L.printOf(own.project) === m.print;
  if (!p && !fit) { M.bad = why || navigator.onLine === false ? 'Para traer esta canción hace falta internet. Tu mezcla está a salvo: prueba cuando vuelva.' : 'De esta copia llegó la mezcla, pero no la canción como era al pasarla. Ábrela en el DAW y pásala otra vez: tu mezcla se conserva.'; M.view = 'sala'; tell(); return true; }
  if (!await L.beforeNewSong(m.title)) return false; const same = fit && L.isOpenSong(m.song); if (!same) { if (fit) { if (!await L.openComposition(own.id, true)) return false; } else { L.setCurrentOpenCompositionId(null); if (W.Studio936AppBridge.loadProject(p) === false) { M.bad = BAD.perdida; tell(); return true; } } }
  ready2 = { id: m.id, p: p || own.project, own, fit }; await new Promise((r) => setTimeout(r, same ? 0 : 900)); return true;
}
export async function rebuild(m, here) {
  if (here) { await prepare(m); } if (ready2?.id !== m.id) return; const { p, own, fit } = ready2; ready2 = null; saveNow(); drop(); M.reel = null; const me = job = {}; M.old = m; M.home = { title: m.title, print: m.print }; Object.assign(M, { view: 'pasar', bringing: true, phase: 'pasa', part: 0, what: 'Trayendo sus grabaciones', bad: '' }); tell(); let done = null;
  try {
    const gone = (await W.Studio936TrackRecorder.songAudio(p.canales?.takes)).filter((a) => !a.blob); if (job !== me) return; if (gone.length) throw { says: 'No pude traer ' + (gone.length === 1 ? 'una grabación' : gone.length + ' grabaciones') + ' de esta canción' + (navigator.onLine === false ? ': no hay internet.' : '.') + ' Tu mezcla está a salvo. Prueba otra vez en un momento.' };
    const song = await tracksNow(me); if (job !== me) return; await seat(m, song, me); if (job !== me) return; M.what = 'Guardando la copia'; M.part = .92; tell();
    const now = (await Sala.list()).find((x) => x.id === m.id) || m; done = await Sala.put({ ...now, far: false, fresh: false, n: song.tracks.length, len: song.dur }, song); await Sala.recipe(done, p); if (job !== me) return; hot = { id: done.id, song };
  } catch (e) { if (job === me && e.message !== 'cancelado') { console.warn('[Estudio]', e); M.bad = e.says || BAD[e.message] || 'No pude armar el sonido. ' + NOROOM; } }
  finally { if (!fit && own) await lib().openComposition(own.id, true); M.bringing = false; }
  if (job !== me) return; job = null; M.phase = ''; M.home = homeNow(); await list(); if (done) return enter(done); M.view = 'sala'; tell();
}
// Entrar a la cabina de una canción.
export async function enter(m) {
  await hushAll(); M.view = 'cabina'; M.home = homeNow(); if (M.reel?.id === m.id && M.reel.rev === m.rev && (M.phase === 'arma' || (M.song && M.phase === 'lista'))) { if (M.phase === 'arma') return tell(); tell(); if (final4()) make(); return; }
  if (M.reel) saveNow(); drop(); const me = job = {}; M.reel = m; Object.assign(M, { phase: 'arma', part: 0, what: 'Poniendo la cinta', bad: '', piece: '', desk: 'banda' }); tell(); await new Promise((r) => setTimeout(r, 40));
  try {
    const s = hot?.id === m.id ? { ...hot.song, tracks: hot.song.tracks.map((t) => ({ ...t })) } : await Sala.load(m, (f, name) => { M.part = f * .4; M.what = name; tell(); }); hot = null; if (job !== me) return; const st = m.st || {};
    for (let i = 0; i < s.tracks.length; i++) {
      const t = s.tracks[i]; M.part = .4 + .55 * i / s.tracks.length; M.what = t.name; tell(); t.kind = t.sound; if (t.lane && st.voz?.[t.id]) t.sound = 'voz';
      t.dry = lone(t.sounds[0].rate, t.sounds[0].chans); t.takes = t.sounds.slice(1).map((x) => lone(x.rate, x.chans)); delete t.sounds; if (t.fx) t.pass = X().passOf(t.lane, t.fx, s.bpm); const was = await revive(m, 'b:' + t.id, tagIn(s, t.sound, t.plays || 0), t.dry); if (job !== me) return; t.base = was || await measure(t, t.pass ? await t.pass(copy(t.dry), t.dry.sampleRate) : t.dry); if (job !== me) return; t.fresh = !was; t.have = ''; wear(t, t.base);
    }
    const old = !!m.st?.tracks; s.title = m.title; s.ids = partIds(s.spans); s.len = Math.max(...s.tracks.map((t) => t.buffer.duration)); M.song = s; M.st = settle(m.st, s.tracks, s.ids); M.past = old ? [] : [{ ...M.st, open: false, tracks: asStudio(s.tracks) }]; M.fresh = !old; const seen = s.tracks.filter((t) => !folded(M.st).has(t.id)); M.sel = (leadOf(seen) || seen[0]).id; M.notes = s.notes || []; M.pos = 0;
    for (const t of s.tracks) { if (t.fresh) holdBase(t); if (t.lane) { const f = await Sala.kept(m, 'f:' + t.id, tagOf(t.sound, M.st.voz)); if (f) t.found = f.facts; } const want = fixWant(t), d = want && await revive(m, 'd:' + t.id, tagOf(t.sound, want, t.plays || 0)); if (job !== me) return; if (d) t.done = { ...d, want }; }
    lanes().forEach((t) => { row = row.then(() => hearLane(t, me)); }); const work = s.tracks.filter((t) => fixWant(t)); if (work.length) { M.what = 'Poniendo tus arreglos'; M.part = .95; tell(); work.forEach((t) => refit(t, -1)); await settled(); } if (job !== me) return;
    M.step = !m.fresh && ['masterizar', 'entregar'].includes(M.st.step) ? M.st.step : 'mezclar'; M.st = { ...M.st, step: M.step }; M.reel = { ...m, fresh: false, seen: Date.now() }; M.phase = 'lista'; wire(); saveNow(); tell(); Sala.trim([m.id, ...[...M.reels].sort((a, b) => (b.seen || 0) - (a.seen || 0)).map((x) => x.id).filter((x) => x !== m.id).slice(0, 3)]); if (final4()) make(); return;
  } catch (e) { if (job !== me || e.message === 'cancelado') return; console.warn('[Estudio]', e); M.phase = 'mal'; M.bad = BAD[e.message] || 'No pude abrir la cabina. ' + NOROOM; }
  tell();
}
// Volver al DAW con esta canción abierta, para grabarle algo o tomar sus acordes. Falso si la persona se arrepiente.
export async function goHome() { if (atHome()) return true; if (!M.reel.song) { M.bad = 'Esta copia no está en tu Librería: ábrela tú en el DAW y vuelve.'; tell(); return false; } halt(); saveNow(); const ok = await lib().openComposition(M.reel.song); if (!ok) return false; await new Promise((r) => setTimeout(r, 900)); M.home = homeNow(); tell(); return atHome(); }
export async function bringSong(id) { const ok = await lib().openComposition(id); if (!ok) return false; await new Promise((r) => setTimeout(r, 900)); M.home = homeNow(); await list(); askPass(M.reels.find((m) => matches(m, M.home))); return true; }
export const retry = () => enter(M.reel);
const final4 = () => M.step === 'masterizar' || M.step === 'entregar';

// ── Preparar ── La grabación (dry) nunca se toca: de ella sale otra, limpia y afinada, y esa es la que pasa por los pedales y la mezcla.
function wear(t, w) { t.buffer = w.buffer; t.lufs = w.lufs; t.even = w.even; t.sings = w.sings; if (M.playing && !final4()) play(now()); }
const who = (t) => (family(t.sound, t.id) === 'voz' ? 'voz' : /^(bateria|perc)$/.test(family(t.sound, t.id)) ? 'bateria' : 'otro');
// unit: cada sonido que conoce el trabajador se llama por su canal y su toma. '0' es como llegó.
const unit = (id, k = '0') => (track(k) ? k + '#0' : id + '#' + k), soundOf = (t, k) => (k === '0' ? t.dry : track(k)?.dry || t.takes[k - 1]);
async function listen(t, k, me) {
  const u = unit(t.id, k), o = track(k) || t; if (o.ears?.[u]) return o.ears[u]; const b = soundOf(t, k), x = copy(b); let r = null;
  if (!t.lane) { await prep.ask({ op: 'guarda', unit: u, channels: x, rate: b.sampleRate }, x.map((c) => c.buffer)); r = {}; }
  else { const voice = who(t) === 'voz', head = leadOf(M.song.tracks), lead = voice && head !== t && !track(k) ? head.dry.getChannelData(0).slice() : null; r = await prep.ask({ op: 'oye', unit: u, channels: x, rate: b.sampleRate, kind: who(t), tune: M.song.tune || [], key: M.song.key, spans: M.song.spans, lead }, [...x, ...(lead ? [lead] : [])].map((c) => c.buffer)); }
  if (job === me) (o.ears = o.ears || {})[u] = r; return r;
}
async function hearLane(t, me) { if (job !== me || t.found) return; try { const r = await listen(t, '0', me); if (job !== me) return; t.found = r; hold('f:' + t.id, tagOf(t.sound, M.st.voz), r); } catch (e) { if (job !== me) return; console.warn('[Estudio]', t.name, e); t.found = { bad: true }; } if (M.phase === 'lista') save(); tell(); }
const fixWant = (t) => { const f = M.st.fix[t.id], e = M.st.edit[t.id]; return f?.on || e ? canon([f?.on ? f : 0, e || 0]) : ''; };
export function refit(t, wait = 0) {
  clearTimeout(t.timer); t.timer = 0; const want = fixWant(t); if (want === t.have) { t.doing = 0; return; } if (!want || t.done?.want === want) { t.have = want; t.doing = 0; wear(t, want ? t.done : t.base); return; }
  t.doing = t.doing || .02; if (wait < 0) { row = row.then(() => mend(t, job)); return; } t.timer = setTimeout(() => { t.timer = 0; row = row.then(() => mend(t, job)); }, wait);
}
// Deja armada la cinta: los pedazos escogidos, uno detrás de otro.
async function tape(t, me) {
  const e = M.st.edit[t.id], cut = JSON.stringify(e.clips); if (t.cut === cut) return; for (const k of new Set(['0', ...e.clips.map((c) => c.take)])) if (soundOf(t, k)) { await listen(t, k, me); if (job !== me) return; }
  await prep.ask({ op: 'corta', unit: t.id + '#e', size: t.dry.length, rate: t.dry.sampleRate, clips: e.clips.filter((c) => soundOf(t, c.take)).map((c) => ({ ...c, b: !c.rev && c.b >= dur() - .05 ? c.b + TAIL : c.b, unit: unit(t.id, c.take) })) }); if (job === me) t.cut = cut;
}
async function mend(t, me) {
  const want = fixWant(t); if (job !== me) return; if (!want || want === t.have) { if (!t.timer) t.doing = 0; return tell(); }
  try {
    const f = M.st.fix[t.id]?.on ? M.st.fix[t.id] : {}, e = M.st.edit[t.id], how = Object.fromEntries(['noise', 'hum', 'air', 'ess', 'tune', 'time'].map((k) => [k, (f[k] || 0) / 100])), rate = t.dry.sampleRate; let u = unit(t.id);
    await listen(t, '0', me); if (job !== me) return;
    if (e?.clips) { u = t.id + '#e'; await tape(t, me); if (job !== me) return; }
    const chans = await prep.ask({ op: 'arregla', unit: u, how: { ...how, voice: f.voice || 'natural', choir: !!f.choir }, notes: e?.notes || {} }, [], (p) => { t.doing = .02 + p * .85; tell(); }); if (job !== me) return;
    const b = t.pass ? await t.pass(chans, rate) : lone(rate, chans), w = await measure(t, b); if (job !== me) return; t.done = { ...w, want }; holdDone(t); if (fixWant(t) === want) { t.have = want; wear(t, t.done); }
  } catch (e) { if (job !== me) return; console.warn('[Estudio]', t.name, e); if (fixWant(t) === want) { t.have = want; wear(t, t.base); } M.bad = 'No pude arreglar «' + t.name + '». Suena como la grabaste.'; }
  if (fixWant(t) === t.have) t.doing = 0; tell();
}
const settled = async () => { const me = job; while (job === me && M.song && M.song.tracks.some((t) => t.doing)) await new Promise((r) => setTimeout(r, 80)); };
export const fixOf = (t) => (M.st.fix[t.id] ? M.st.fix[t.id] : suggest(t.found && !t.found.bad ? t.found : null));
const some = (f) => { const c = cleanFix(f); return { ...c, on: c.on && (c.voice !== 'natural' || c.choir || ['noise', 'hum', 'air', 'ess', 'tune', 'time'].some((k) => c[k] > 0)) }; };
export function setFix(id, o, wait = 350) { const t = track(id), was = fixOf(t); change({ fix: { ...M.st.fix, [id]: some({ ...was, on: true, ...o }) } }); setRaw(null); refit(t, wait); tell(); }
export const canFix = () => lanes().filter((t) => !folded(M.st).has(t.id) && Object.keys(needs(t.found)).length && !M.st.fix[t.id]?.on);
export function fixAll() { const l = canFix(); if (!l.length) return; mark(); const fix = { ...M.st.fix }; l.forEach((t) => { fix[t.id] = { ...suggest(t.found), ...(M.st.fix[t.id] ? { voice: M.st.fix[t.id].voice, choir: M.st.fix[t.id].choir } : {}), on: true }; }); change({ fix }); setRaw(null); l.forEach((t) => refit(t)); tell(); }
// Oír el canal como llegó, sin máquinas, en el mismo lugar y al mismo volumen. Las dos versiones suenan a la vez y se abre una.
export function setRaw(id) { if (M.raw === id) return; M.raw = id; table?.set(M.st, only()); table?.rides(); tell(); }
const only = () => (M.solo ? (id) => id === M.solo : null);
// «Es una voz»: el estudio la oye otra vez como voz, y aparecen el afinador y el cambio de voz.
export async function setVoice(id, on) { mark(); const voz = { ...M.st.voz }; if (on) voz[id] = true; else delete voz[id]; change({ voz }); await voices(); }
async function voices() { const me = job; for (const t of lanes()) { const want = M.st.voz[t.id] ? 'voz' : t.kind; if (t.sound === want) continue; t.sound = want; t.found = t.ears = t.done = t.heard = t.cells = null; t.cut = ''; t.have = '…'; tell(); t.base = await measure(t, t.base.buffer); if (job !== me) return; holdBase(t); row = row.then(() => hearLane(t, me)); refit(t, -1); } }
// ── La mesa de edición ── desk: qué se ve en la ventana. win: qué parte se edita (−1, toda). La mezcla por partes se suelta al entrar: aquí se trabaja la cinta.
export function setDesk(k) { if (k === M.desk) return; if (M.desk === 'banda') { M.piece = ''; const t = now(), l = M.song.spans, id = M.sel, has = (s) => M.song.tracks.some((x) => x.id === id) && envOf(id).slice(Math.round(s.at * 100), Math.round((s.at + s.dur) * 100)).some((v) => v > .01), here = l.findIndex((s) => t >= s.at - .01 && t < s.at + s.dur - .01); M.win = here >= 0 && has(l[here]) ? here : l.findIndex(has); if (M.win >= 0 && M.win !== here) seek(l[M.win].at); } M.desk = k; M.clip = M.note = null; tell(); }
export function setWin(i) { M.win = i; M.clip = M.note = null; if (i >= 0) { const s = M.song.spans[i], t = now(); if (t < s.at || t >= s.at + s.dur) seek(s.at); } tell(); }
export const setClip = (id) => { if (M.clip !== id) { M.clip = id; M.hint = ''; tell(); } }, setNoteSel = (id) => { if (M.note !== id) { M.note = id; tell(); } }, hint = (t) => { M.hint = t; tell(); };
// Las tomas de un canal: como llegó, cada grabación por separado y los canales que se le sumaron.
export function takesOf(id) { const t = track(id), extra = t.takes.length; return [{ k: '0', name: extra ? 'Todas juntas' : 'Toma 1' }, ...t.takes.map((_, i) => ({ k: String(i + 1), name: 'Toma ' + (i + 1) })), ...(M.st.joins[id] || []).map((k) => ({ k, name: track(k).name, join: true }))]; }
const envs = new WeakMap(); export const envOf = (id, k = '0') => { const b = soundOf(track(id), k); if (!b) return new Float32Array(1); if (!envs.has(b)) envs.set(b, Cinta.envOf(Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), b.sampleRate)); return envs.get(b); };
export function phrasesOf(id) { const t = track(id), key = takesOf(id).map((x) => x.k).join('|'); if (t.cells?.key !== key) t.cells = { key, list: Cinta.phrases(takesOf(id).map((x) => envOf(id, x.k)), M.song.bpm, dur(), t.lane && who(t) === 'voz' ? M.song.tune : [], window.Studio936Compas?.n() || 4) }; return t.cells.list; }
export const clipsOf = (id) => M.st.edit[id]?.clips || Cinta.start(phrasesOf(id));
export function setEdit(id, o, wait = 300) { const e = { clips: null, notes: {}, ...M.st.edit[id], ...o }, edit = { ...M.st.edit }; if (e.clips || Object.keys(e.notes).length) edit[id] = e; else delete edit[id]; setRaw(null); change({ edit }); refit(track(id), wait); tell(); }
export function setRide(id, l) { const ride = { ...M.st.ride }; if (l && l.some((p) => p[1] !== 50)) ride[id] = l; else delete ride[id]; change({ ride }); table?.rides(); }
// Un canal que en realidad es otra toma de este: deja de sonar aparte. Se puede devolver.
export const canJoin = (id) => { const t = track(id), gone = folded(M.st); return t.lane ? lanes().filter((x) => x.id !== id && !gone.has(x.id) && !M.st.joins[x.id] && family(x.sound, x.id) === family(t.sound, id)) : []; };
const rejoin = (joins) => { change({ joins }); if (M.playing) play(now()); };
export function join(id, other) { mark(); rejoin({ ...M.st.joins, [id]: [...(M.st.joins[id] || []), other] }); }
export function part2(id, other) { mark(); const e = M.st.edit[id], joins = { ...M.st.joins, [id]: M.st.joins[id].filter((x) => x !== other) }; if (!joins[id].length) delete joins[id]; if (e?.clips) M.st = { ...M.st, edit: { ...M.st.edit, [id]: { ...e, clips: e.clips.map((c) => (c.take === other ? { ...c, id: Cinta.newId(), take: '0', from: c.a } : c)) } } }; rejoin(joins); refit(track(id)); }
// Las notas que se oyeron, para verlas y moverlas. take: las de una toma sin cortar; sin take, las de la cinta armada.
export function readNotes(id, take) { const t = track(id), me = job, cut = !take && M.st.edit[id]?.clips, k = take || (cut ? 'e' : '0'), key = cut ? JSON.stringify(cut) : 'x'; t.heard = t.heard || {}; if (t.heard[k]?.key === key || t.heard[k]?.wait === key) return t.heard[k]?.r ? t.heard[k] : null; t.heard[k] = { ...t.heard[k], wait: key };
  row = row.then(async () => { if (job !== me) return; try { if (!cut) await listen(t, k, me); else { if (M.st.edit[id]?.clips === cut) await tape(t, me); if (t.cut !== key) { t.heard[k].wait = ''; return; } } const r = await prep.ask({ op: 'notas', unit: cut ? id + '#e' : unit(id, k) }); if (job === me && r) { t.heard[k] = { key, r, midi: r.midi, notes: r.notes }; tell(); } } catch (e) { console.warn('[Estudio] notas', e); } }); return t.heard[k]?.r ? t.heard[k] : null; }

// Los puestos vacíos: el bajo o la batería de la banda. Antes de tocar, oyen lo que se grabó: a qué velocidad va, dónde cae el «uno» y qué acordes trae.
// plays: lo que sigue cada invitado. Qué sigue, la velocidad y el compás son de todos, para que vayan juntos; la fuerza es de cada uno.
export const guests = () => M.song.tracks.filter((t) => t.guest), PLAYS = { from: 'chart', speed: 1, meter: 4, shift: 0, force: 'partes' };
const copyNow = () => ({ owes: M.song.owes, spans: M.song.spans, tune: M.song.tune, notes: M.song.notes, bpm: M.song.bpm, dur: M.song.dur, key: M.song.key, tracks: M.song.tracks.map((x) => ({ ...x, sound: x.kind, sounds: [x.dry, ...x.takes].map(sound) })) });
export const ear = () => M.song?.ear || null;
async function hearSong(me) {
  const s = M.song; if (s.ear !== undefined) return; const all = lanes(), play = all.filter((t) => who(t) !== 'voz'), use = play.length ? play : all, w = tagOf('pulso'); if (!use.length) { s.ear = null; return; } const old = await Sala.kept(M.reel, 'pulso', w); if (job !== me) return; if (old) { s.ear = old.facts.e; return; }
  const O = W.Studio936Oido, tuned = use.filter((t) => family(t.sound, t.id) !== 'bateria'), parts = []; for (const t of use) parts.push({ x: await O.flat([{ buffer: t.dry, at: 0, from: 0, dur: t.dry.duration }], t.dry.duration, 11025), kind: family(t.sound, t.id) === 'bateria' ? 'mudo' : family(t.sound, t.id) === 'bajo' ? 'bajo' : tuned.length === 1 ? 'todo' : 'armonia' });
  const e = await O.follow(parts, null); if (job !== me) return; s.ear = e && e.sure >= .56 ? { ...e, name: use.length === 1 ? use[0].name : '' } : null; hold('pulso', w, { e: s.ear }, []);
}
// El instrumento que grabó la persona: los invitados no lo repiten. Nulo si la banda del DAW ya vino con el suyo.
const MINE = { guitarra: 'guitar', teclas: 'piano', bajo: 'bass' }, mine = () => (track('banda:tu') ? null : MINE[lanes().map((t) => family(t.sound, t.id)).find((f) => MINE[f])] || '');
async function learn(role, plays) { const g = await X().invite(role, {}, (f) => { M.part = f; tell(); }, plays, M.song.ear, mine()); return g; }
// El estilo es de toda la banda: el de la canción, mientras nadie escoja otro.
export const styles = () => X().styles(), songStyle = () => M.reel?.style || 'pop', bandStyle = () => guests()[0]?.plays?.style || M.style || songStyle(), choices = (role) => X().choices(role);
// Los músicos que tiene ese estilo. on: el canal del invitado que ya está; taken: ese puesto ya lo lleva una grabación o la banda que vino del DAW.
const own = () => !!M.song.ear && !W.Studio936Pulso.agrees(M.song.ear, M.song.bpm); // la grabación va por su lado y no con el Chart
export function roster(style = bandStyle()) { const g = guests()[0]?.plays, meter = g ? (g.from === 'grabacion' ? g.meter : 4) : own() ? M.song.ear.meter : 4, has = (f) => M.song.tracks.find((t) => !t.guest && family(t.sound, t.id) === f); return X().crew(style, mine(), meter).map((c) => { const t = track('banda:' + c.role), other = c.role === 'bajo' ? has('bajo') : c.role === 'drums' ? has('bateria') : null; return { ...c, id: 'banda:' + c.role, on: t?.guest ? t.id : '', taken: t && !t.guest ? t.name : !t && other ? other.name : '' }; }); }
export const resting = (t) => !!t.guest && !roster().some((c) => c.on === t.id), openInvite = (v) => { M.inv = v; tell(); };
const lost = (e, mine) => { console.warn('[Estudio]', e); M.bad = e.message === 'callado' ? 'Con esa fuerza, ese músico no alcanza a tocar en esta canción. Prueba una más alta o «Por partes».' : e.message === 'vacia' ? (mine ? 'No alcancé a oír los acordes en tu grabación. Prueba con «El Chart».' : 'Esta canción no tiene acordes en el Chart, y sin ellos la banda no sabe qué tocar.') : 'No pude traer a ese músico. Prueba otra vez.'; };
// Con coro, cada músico sube y baja con las partes. Sin coro, una sola fuerza, y los adornos piden más para alcanzar a oírse.
const forceOf = (role, from) => (from === 'chart' || M.song.spans.some((s) => /^(chorus|solo)/.test(s.key)) ? 'partes' : role === 'adorno' ? 'fuerte' : 'normal');
// Devuelve si el músico quedó. o: { inst, style }, solo si alguien los escogió.
export async function invite(role, o = {}) {
  if (M.inviting || track('banda:' + role)) return false; const me = job; M.inviting = role; M.part = 0; M.bad = ''; tell(); let plays = null; try {
    await hearSong(me); if (job !== me) return; const e = M.song.ear, mate = guests()[0];
    plays = mate?.plays ? { ...mate.plays, force: forceOf(role, mate.plays.from) } : own() ? { ...PLAYS, from: 'grabacion', meter: e.meter, force: forceOf(role, 'grabacion') } : { ...PLAYS };
    delete plays.inst; const style = mate ? plays.style : M.style; if (style && style !== songStyle()) plays.style = style; if (o.inst) plays.inst = o.inst;
    const g = await learn(role, plays); if (job !== me) return false; if (g.rest) { M.bad = 'Ese músico no toca en este estilo o en este compás.'; M.inviting = ''; tell(); return false; } const { buffer, ...rest } = g, t = { ...rest, plays, kind: rest.sound, dry: buffer, takes: [], have: '' }; t.base = await measure(t, buffer); if (job !== me) return; const was = M.playing, at = now(); halt(); Object.assign(t, t.base); M.song.tracks.push(t);
    const place = firstMix(M.song.tracks)[t.id]; M.st = { ...M.st, tracks: { ...M.st.tracks, [t.id]: place } }; M.past = []; M.reel = { ...M.reel, n: M.song.tracks.length }; unwire(); wire(); M.sel = t.id; save(); await Sala.rewrite(M.reel, copyNow(), M.song.tracks.length - 1); if (was) play(at);
  } catch (e) { if (job !== me) return false; lost(e, plays?.from === 'grabacion'); } M.inviting = ''; tell(); return !!track('banda:' + role);
}
export async function inviteAll() { const me = job; await hearSong(me); if (job !== me) return false; for (const c of roster()) if (!c.on && !c.taken) { if (!await invite(c.role) || job !== me) return false; } return true; }
// Todos cambian de estilo y cada uno vuelve a su instrumento de ese estilo. El que no tenga puesto ahí espera callado.
export const setStyle = async (v) => { const style = v === songStyle() ? '' : v; M.style = style; if (!guests().length) { tell(); return true; } return replay(guests()[0].id, { style }); };
// Cambia lo que tocan los invitados. Su mezcla no se toca. Si uno no puede, todos quedan como estaban.
export async function replay(id, o) {
  if (M.inviting) return false; const me = job, one = Object.keys(o).every((k) => k === 'force' || k === 'inst'), list = guests().filter((t) => !one || t.id === id); M.inviting = id; M.part = 0; M.bad = ''; tell(); let ok = true; const mine = (o.from || track(id).plays?.from) === 'grabacion'; try {
    if (mine) { await hearSong(me); if (job !== me) return; if (!M.song.ear) { M.bad = 'No le encontré un pulso claro a tu grabación. La banda sigue con el Chart.'; M.inviting = ''; tell(); return false; } }
    const fresh = []; for (const t of list) { const was = t.plays || PLAYS, turn = o.from && o.from !== was.from ? { speed: 1, shift: 0, meter: mine ? M.song.ear.meter : 4, force: mine ? 'normal' : 'partes' } : {}, plays = { ...was, ...turn, ...o }; if (turn.force) plays.force = o.force || forceOf(t.id.slice(6), o.from); if ('style' in o) delete plays.inst; for (const k of ['style', 'inst']) if (!plays[k]) delete plays[k]; const g = await learn(t.id.slice(6), plays); if (job !== me) return false; fresh.push([t, plays, g.buffer, await measure(t, g.buffer), g]); if (job !== me) return false; }
    const on = M.playing, at = now(); halt(); fresh.forEach(([t, plays, dry, base, g]) => { if (!g.rest) Object.assign(t, { name: g.name, sound: g.sound, kind: g.sound }); Object.assign(t, { owes: g.owes, plays, dry, base, done: null, have: '', ears: null, cut: '', heard: null }); wear(t, base); holdBase(t); }); M.past = []; unwire(); wire(); save(); await Sala.rewrite(M.reel, copyNow(), Math.min(...list.map((t) => M.song.tracks.indexOf(t)))); if (on && job === me) play(at);
  } catch (e) { if (job !== me) return false; lost(e, mine); ok = false; } M.inviting = ''; tell(); guests().forEach((t) => refit(t)); return ok;
}
// Devuelve lo que hace falta para que vuelva tal como estaba (comeBack).
export async function dismiss(id) {
  if (M.inviting) return null; const i = M.song.tracks.findIndex((t) => t.id === id && t.guest); if (i < 0) return null; const gone = { t: M.song.tracks[i], ...Object.fromEntries(['tracks', 'fix', 'edit', 'ride'].map((k) => [k, M.st[k][id]])), parts: Object.entries(M.st.parts).filter(([, v]) => v[id]).map(([k, v]) => [k, v[id]]) }, me = job, on = M.playing, at = now(); halt(); clearTimeout(M.song.tracks[i].timer); M.song.tracks.splice(i, 1); const out = (o) => { const c = { ...o }; delete c[id]; return c; };
  M.st = { ...M.st, tracks: out(M.st.tracks), fix: out(M.st.fix), edit: out(M.st.edit), ride: out(M.st.ride), parts: Object.fromEntries(Object.entries(M.st.parts).map(([k, v]) => [k, out(v)]).filter(([, v]) => Object.keys(v).length)) }; M.past = []; M.solo = M.raw = null; M.sel = (leadOf(M.song.tracks) || M.song.tracks[0]).id; M.reel = { ...M.reel, n: M.song.tracks.length }; unwire(); wire(); save(); tell();
  try { await Sala.rewrite(M.reel, copyNow(), i); } catch (e) { console.warn('[Estudio]', e); } if (on && job === me) play(at); return gone;
}
export async function comeBack(gone) {
  const id = gone?.t.id; if (!id || M.inviting || track(id)) return false; const me = job, on = M.playing, at = now(); halt(); M.song.tracks.push(gone.t); const st = { ...M.st, parts: { ...M.st.parts } }; for (const k of ['tracks', 'fix', 'edit', 'ride']) if (gone[k]) st[k] = { ...st[k], [id]: gone[k] }; for (const [p, v] of gone.parts) st.parts[p] = { ...st.parts[p], [id]: v };
  M.st = st; M.past = []; M.sel = id; M.reel = { ...M.reel, n: M.song.tracks.length }; unwire(); wire(); save(); tell(); try { await Sala.rewrite(M.reel, copyNow(), M.song.tracks.length - 1); } catch (e) { console.warn('[Estudio]', e); } if (on && job === me) play(at); return true;
}
// En qué partes suena un canal: [0, 2…]. Las demás quedan en silencio, y se pueden volver a prender ahí mismo.
export const soundsIn = (id) => M.song.ids.map((_, i) => i).filter((i) => !heardIn(M.st, id, M.song.ids[i]).mute);
export function onlyIn(id, list) { mark(); done(); let st = { ...M.st, tracks: { ...M.st.tracks, [id]: { ...M.st.tracks[id], mute: false } } }; M.song.ids.forEach((p, i) => { st = { ...st, ...moveIn(st, id, p, { mute: !list.includes(i) }) }; }); change({ tracks: st.tracks, parts: st.parts }); }
function wire() { const c = ctx(); exit = c.createGain(); exit.gain.value = .6; const guard = c.createDynamicsCompressor(); guard.threshold.value = -3; guard.knee.value = 0; guard.ratio.value = 20; guard.attack.value = .002; guard.release.value = .12; exit.connect(guard); guard.connect(c.destination); const two = c.createChannelSplitter(2); exit.connect(two); needles = [0, 1].map((i) => { const a = c.createAnalyser(); a.fftSize = 1024; two.connect(a, i); return a; }); table = desk(c, M.song.tracks, exit, true, M.song); table.set(M.st, only()); }
const unwire = () => { table?.off(); exit?.disconnect(); table = exit = null; };
function drop() { flush(); wait++; busy = null; if (job) { job.off = true; job.stop?.(); } job = null; M.song?.tracks.forEach((t) => clearTimeout(t.timer)); prep.quit('cancelado'); row = Promise.resolve(); halt(); unwire(); lab?.off(); lab = null; Object.assign(M, { song: null, st: null, solo: null, mix: null, out: null, ref: null, making: 0, ear: 'master', past: [], phase: '', pro: null, blind: null, pack: null, raw: null, inviting: '', inv: false, style: '' }); mixPrint = outPrint = ''; }
const rest = () => { clearTimeout(keep); keep = setTimeout(() => { if (M.making || M.phase === 'arma') rest(); else drop(); }, 180000); };
export function leave() { saveNow(); halt(); flush(); M.gone = true; if (M.phase !== 'lista' && M.phase !== 'arma') { drop(); hot = null; } else rest(); tell(); } // los canales esperan tres minutos por si se vuelve; después se suelta la memoria. Lo que estaba en camino (abrir, masterizar) termina y queda guardado

// ── Mover la mezcla ── mark: guarda antes un punto para «Deshacer».
let marked = ''; export const mark = (what = '') => { if (what && what === marked) return; marked = what; M.past = [...M.past.slice(-49), M.st]; }; export const done = () => { marked = ''; };
export function change(patch) { M.st = { ...M.st, ...patch }; table?.set(M.st, only()); save(); tell(); }
export const move = (id, o) => change(moveIn(M.st, id, M.piece, o)), at = (id) => heardIn(M.st, id, M.piece);
export function setPiece(id) { M.piece = id; const i = M.song.ids.indexOf(id); if (i >= 0) { const s = M.song.spans[i], t = now(); if (t < s.at || t >= s.at + s.dur) seek(s.at); } tell(); }
export function samePiece() { const parts = { ...M.st.parts }; delete parts[M.piece]; mark(); change({ parts }); }
export function undo() { if (!M.past.length) return; const { oks, step, who } = M.st; M.raw = null; M.st = { ...M.past[M.past.length - 1], oks, step, who }; M.past = M.past.slice(0, -1); marked = ''; table?.set(M.st, only()); table?.rides(); save(); M.song.tracks.forEach((t) => refit(t)); voices(); if (M.playing && !final4()) play(now()); if (final4()) make(); tell(); }
export function magic() { mark(); setRaw(null); M.fresh = false; M.piece = ''; change({ tracks: firstMix(M.song.tracks), parts: {}, open: true }); }
export function setSolo(id) { M.solo = M.solo === id ? null : id; table?.set(M.st, only()); tell(); }
export const pick = (id) => { if (M.sel === id && !M.inv) return; M.inv = false; M.sel = id; setRaw(null); tell(); };

// ── Sonar ──
const lead = .06; let ends = 0;
export function now() { return M.playing ? Math.min(dur(), Math.max(0, ctx().currentTime - base)) : M.pos; }
export function halt() { if (!M.playing) return; M.pos = now(); M.playing = false; clearInterval(ends); table?.stop(); lab?.stop(); tell(); }
export async function play(from) {
  if (M.phase !== 'lista') return; const c = ctx(); if (M.playing) halt(); let at = from ?? M.pos; if (at >= dur() - .05) at = 0; if (c.state !== 'running') await c.resume().catch(() => {}); if (M.gone) return; const t = c.currentTime + lead; base = t - at;
  const w = loop(); if (w && (at < w[0] - .05 || at > w[1] - .1)) { at = w[0]; base = t - at; }
  if (final4()) { if (!lab) return; lab.start(t, at); } else { table.stop(); table.set(M.st, only()); table.start(t, at); } M.playing = true; M.pos = at; clearInterval(ends); ends = setInterval(() => { const w = loop(); if (w && now() >= w[1] - .06) return play(w[0]); if (ctx().currentTime - base >= dur() + tailOf(M.st)) { halt(); M.pos = 0; tell(); } /* la última nota y los ecos terminan de sonar */ }, 120); tell();
}
// La muestra del motor profesional dura 30 segundos: mientras se compara, se repite ese pedazo.
const loop = () => (final4() && M.pro && !M.pro.full && (M.ear === 'pro' || (M.blind && !M.blind.won)) ? [M.pro.at, Math.min(dur(), M.pro.at + M.pro.buffer.duration)] : null);
export const toggle = () => (M.playing ? halt() : play()); export function seek(t) { t = Math.max(0, Math.min(dur() - .1, t)); if (M.playing) play(t); else { M.pos = t; tell(); } }
const tmp = new Float32Array(1024); export function level(id) { const l = M.playing && M.step === 'mezclar' && table?.lines.find((x) => x.t.id === id); if (!l) return 0; l.ear.getFloatTimeDomainData(tmp); let s = 0; for (const v of tmp) s += v * v; return Math.max(0, Math.min(1, (10 * Math.log10(s / 1024 + 1e-9) + 48) / 40)); }
// Las agujas: cuánto sale por cada lado, en decibeles.
export const vu = (i) => { if (!M.playing || final4() || !needles) return -60; needles[i].getFloatTimeDomainData(tmp); let s = 0; for (const v of tmp) s += v * v; return 10 * Math.log10(s / 1024 + 1e-9); };

// ── Masterizar ──
async function mixdown(keep) {
  const c = ctx(), rate = c.sampleRate, list = keep ? M.song.tracks.filter(keep) : M.song.tracks, off = new OfflineAudioContext(2, Math.ceil((dur() + tailOf(M.st)) * rate), rate), d = desk(off, list, off.destination, false, M.song); d.set(M.st, null); d.start(0, 0); return off.startRendering();
}
export async function go(step) { if (step === M.step || M.phase !== 'lista') return; const was = M.playing, t = now(), had = final4(); halt(); M.pos = t; M.step = step; M.solo = M.raw = null; M.bad = ''; M.st = { ...M.st, step }; save(); table.set(M.st, only()); tell(); if (final4()) { if (step === 'entregar' && (M.blind || M.ear !== 'master')) { M.blind = null; M.where = 'sala'; hear(best()); put('sala'); } await make(); } if (was && M.step === step && !M.gone && (final4() || !had)) play(t); }
const mixWant = () => canon([M.st.tracks, M.st.parts, M.st.open, M.st.place, M.st.ride, M.st.joins, M.st.voz, M.song.tracks.map(fixWant), M.song.tracks.map((t) => t.plays || 0)]);
const master1 = async (b, part) => { const x = copy(b), r = await ask({ op: 'master', chans: x, rate: b.sampleRate, bars: BARS, how: { style: M.st.style, much: M.st.much / 100 } }, x.map((y) => y.buffer), part); if (!r) throw new Error('muda'); const { chans, ...rest } = r, o = ctx().createBuffer(2, chans[0].length, b.sampleRate); chans.forEach((y, i) => o.copyToChannel(y, i)); return { ...rest, buffer: o }; };
const gauge = (b, bars = BARS) => { const x = copy(b).slice(0, 2); return ask({ op: 'mide', chans: x, rate: b.sampleRate, bars }, x.map((y) => y.buffer)); };
// Si ya va en camino el mismo máster, se espera ese.
export function make() { const key = mixWant() + M.st.style + M.st.much; if (busy?.key === key) return busy.p; const b = busy = { key }; b.p = bake().finally(() => { if (busy === b) busy = null; }); return b.p; }
async function bake() {
  const me = ++wait; M.making = .02; M.bad = ''; tell(); await new Promise((r) => setTimeout(r, 30)); await settled(); if (me !== wait) return;
  try {
    const want = mixWant(), full = want + M.st.style + M.st.much; if (M.out && full === outPrint) { M.making = 0; if (!lab) booth(); return tell(); }
    if (!M.mix || want !== mixPrint) { const old = await reviveMix('mezcla', tagOf(want)); if (me !== wait) return; if (old) M.mix = old; else { const b = await mixdown(); if (me !== wait) return; const r = await gauge(b); if (me !== wait) return; M.mix = { ...r, buffer: b }; holdMix('mezcla', tagOf(want), M.mix); } mixPrint = want; }
    M.making = .2; tell(); let o = await reviveMix('master', tagOf(full)); if (me !== wait) return; if (!o) { o = await master1(M.mix.buffer, (p) => { if (me === wait) { M.making = .2 + p * .8; tell(); } }); if (me !== wait) return; o.ends = ends2(o.buffer); holdMix('master', tagOf(full), o); }
    if (!M.pro) { const p = await reviveMix('pro', tagOf(want)); if (me !== wait) return; if (p) M.pro = { ...p, print: want }; } M.out = o; outPrint = full; if (M.pro && M.pro.print !== mixPrint) { M.pro = M.blind = null; if (M.ear === 'pro') M.ear = 'master'; } else if (M.pro) await fair(); M.making = 0; booth();
  } catch (e) { if (me !== wait) return; console.warn('[Estudio]', e); M.making = 0; M.bad = e.message === 'muda' ? 'La mezcla está en silencio: vuelve a la Cabina y prende algún canal.' : 'No pude masterizar. Puede que falte memoria: cierra otras pestañas y prueba otra vez.'; }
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
  if (!M.mix || M.making) return; const me = job, print = mixPrint, at = chorus(); const style = M.reel.style || '';
  const got = await Pro.sample(async () => wavOf(await flat(M.mix.buffer), Math.min(1, .89 / lin(M.mix.peak))), { at, style, much: M.st.much }, tell); if (!got || job !== me || print !== mixPrint) { if (got) { Pro.state.why = 'cambio'; tell(); } return; }
  try { const b = await ctx().decodeAudioData(got.audio), r = await gauge(b); if (job !== me) return; M.pro = { ...r, buffer: b, at: got.at ?? at, id: got.id, full: false, print }; holdPro(); await fair(); booth(); } catch (e) { console.warn('[Estudio]', e); Pro.state.why = 'mala'; } tell();
}
const holdPro = () => { const { like, print, ...p } = M.pro; holdMix('pro', tagOf(print), p); }; // la muestra y la completa se guardan: no se piden (ni se pagan) dos veces
export async function buyPro() { const me = job, p = M.pro; if (!p || p.full) return; const a = await Pro.whole(p.id, tell); if (!a || job !== me) return; try { const b = await ctx().decodeAudioData(a), r = await gauge(b); if (job !== me) return; M.pro = { ...p, ...r, buffer: b, at: 0, full: true, ends: ends2(b), mono: M.out.mono, much: 0, deep: 0 }; holdPro(); await fair(); M.st = { ...M.st, who: 'pro' }; save(); booth(); hear('pro'); } catch (e) { console.warn('[Estudio]', e); Pro.state.why = 'mala'; } tell(); }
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
export const master = () => { const o = final(); return o && { title: M.song.title, song: M.reel.song || null, blob: wavOf(o.buffer) }; };
export const sent = () => { M.reel = { ...M.reel, sent: Date.now() }; saveNow(); };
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
// Los créditos que piden las licencias de lo que suena (js/exportar.js). Una copia de antes no los trae anotados: se miran en la canción, si está abierta.
export function owes() { let l = M.song.owes; if (!l) try { l = isHome(M.reel) ? X().owes() : []; } catch (_) { l = []; } return X().creditLines([...l, ...M.song.tracks.flatMap((t) => t.owes || [])]); }
function credits() {
  const o = final(), num = (x) => x.toFixed(1).replace('.', ',').replace('-', '−'); const author = M.reel.author || '';
  const l = [M.song.title, author, ...((p) => (p.length ? ['Integrantes: ' + p.map((x) => x.name + (x.plays ? ' (' + x.plays + ')' : '')).join(', ')] : []))(W.Studio936Identidad?.name?.() === author ? W.Studio936Identidad.people() : []), '', 'Hecho en Studio 9:36', '', 'CRÉDITOS DE PRODUCCIÓN']; ROLES.forEach(([k, t]) => { const v = M.st.oks[k], s = okState(k); if (v?.who || s) l.push(t + ': ' + (v.who || 'sin nombre') + (s === 'si' ? ', aprobado el ' + new Date(v.at).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) : s ? ', aprobado antes del último cambio' : ', sin visto bueno')); });
  const must = owes(); if (must.length) l.push('', 'SONIDOS', ...must);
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
