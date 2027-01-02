// Exportar la canción: el audio completo, cada canal por separado, el MIDI y el proyecto en un solo archivo.
// El audio se arma sin que suene, con los mismos músicos y la misma mezcla que se oyen (songExport en el Chart, songLanes en los canales).
// Primero los formatos (se prueban en pruebas/exportar.prueba.js) y después el sonido y la ventana.
(function (root) {
  'use strict';
  const N = () => root.Studio936Compas?.n?.() || 4; // negras por compás: cuatro, o tres en el bambuco y el pasillo
  const text = (s) => new TextEncoder().encode(String(s));

  // ── WAV de 24 bits ── chans: [Float32Array…]
  function wav(chans, rate, gain) {
    const n = chans.length, len = chans[0].length, size = len * n * 3, out = new Uint8Array(44 + size), v = new DataView(out.buffer), k = (gain || 1) * 8388607;
    out.set(text('RIFF'), 0); v.setUint32(4, 36 + size + (size & 1), true); out.set(text('WAVEfmt '), 8); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, n, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * n * 3, true); v.setUint16(32, n * 3, true); v.setUint16(34, 24, true); out.set(text('data'), 36); v.setUint32(40, size, true);
    for (let i = 0, p = 44; i < len; i++) for (let c = 0; c < n; c++) { const x = Math.max(-8388608, Math.min(8388607, Math.round(chans[c][i] * k))); out[p++] = x & 255; out[p++] = (x >> 8) & 255; out[p++] = (x >> 16) & 255; }
    return out;
  }

  // ── ZIP sin comprimir ── files: [{ name, data: Uint8Array o Blob }]
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crcOf = (data, crc) => { let c = ~crc; for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  async function zip(files) {
    const parts = [], index = [], day = new Date(), date = ((day.getFullYear() - 1980) << 9) | ((day.getMonth() + 1) << 5) | day.getDate(), time = (day.getHours() << 11) | (day.getMinutes() << 5); let at = 0;
    for (const f of files) {
      const name = text(f.name), size = f.data.size ?? f.data.length; let crc = 0;
      if (f.data.size == null) crc = crcOf(f.data, 0); else for (let i = 0; i < size; i += 8388608) crc = crcOf(new Uint8Array(await f.data.slice(i, i + 8388608).arrayBuffer()), crc);
      const head = (central) => { const h = new Uint8Array((central ? 46 : 30) + name.length), v = new DataView(h.buffer), o = central ? 2 : 0; v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true); if (central) v.setUint16(4, 20, true); v.setUint16(4 + o, 20, true); v.setUint16(6 + o, 0x800, true); v.setUint16(10 + o, time, true); v.setUint16(12 + o, date, true); v.setUint32(14 + o, crc, true); v.setUint32(18 + o, size, true); v.setUint32(22 + o, size, true); v.setUint16(26 + o, name.length, true); if (central) v.setUint32(42, at, true); h.set(name, central ? 46 : 30); return h; };
      const local = head(false); index.push(head(true)); parts.push(local, f.data); at += local.length + size;
    }
    const len = index.reduce((s, h) => s + h.length, 0), end = new Uint8Array(22), v = new DataView(end.buffer); if (at + len > 4294967295) throw new Error('grande');
    v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, len, true); v.setUint32(16, at, true);
    return new Blob([...parts, ...index, end], { type: 'application/zip' });
  }
  // Lee por pedazos, sin cargar todo el archivo en memoria. Devuelve Map nombre → Blob.
  async function unzip(blob) {
    const read = async (a, b) => new DataView(await blob.slice(a, b).arrayBuffer()), from = Math.max(0, blob.size - 65557), tail = await read(from, blob.size); let e = tail.byteLength - 22; while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('formato'); const n = tail.getUint16(e + 10, true), at = tail.getUint32(e + 16, true), v = await read(at, at + tail.getUint32(e + 12, true)), out = new Map();
    for (let i = 0, p = 0; i < n; i++) {
      if (p + 46 > v.byteLength || v.getUint32(p, true) !== 0x02014b50 || v.getUint16(p + 10, true)) throw new Error('formato');
      const size = v.getUint32(p + 24, true), len = v.getUint16(p + 28, true), off = v.getUint32(p + 42, true), name = new TextDecoder().decode(new Uint8Array(v.buffer, p + 46, len)), h = await read(off, off + 30), data = off + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      if (data + size > blob.size) throw new Error('formato'); out.set(name, blob.slice(data, data + size)); p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return out;
  }

  // ── MIDI ── song: { title, bpm, marks: [{ label, at }], tracks: [{ name, program, drums, notes: [{ midi, at, dur, vel, word }] }] }, en segundos.
  const PPQ = 480;
  function midi(song) {
    const tick = (sec) => Math.max(0, Math.round(sec * song.bpm / 60 * PPQ)), vlq = (n) => { const b = [n & 127]; while (n >>= 7) b.unshift((n & 127) | 128); return b; }, u32 = (n) => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255];
    const meta = (type, data) => [255, type, ...vlq(data.length), ...data], us = Math.round(6e7 / song.bpm);
    // En el mismo instante: textos, luego lo que termina, luego lo que empieza.
    const track = (ev) => { ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const d = []; let last = 0; for (const [t, , data] of ev) { for (const x of vlq(t - last)) d.push(x); for (const x of data) d.push(x); last = t; } d.push(0, 255, 47, 0); return [77, 84, 114, 107, ...u32(d.length)].concat(d); };
    const out = [track([[0, 0, meta(3, text(song.title))], [0, 0, meta(81, [us >> 16 & 255, us >> 8 & 255, us & 255])], [0, 0, meta(88, { '3/4': [3, 2, 24, 8], '6/8': [6, 3, 36, 8] }[song.meter] || [4, 2, 24, 8])], ...song.marks.map((m) => [tick(m.at), 0, meta(6, text(m.label))])])]; let free = 0;
    for (const t of song.tracks) {
      const ch = t.drums ? 9 : free === 9 ? (free = 11, 10) : free++ % 16, ev = [[0, 0, meta(3, text(t.name))]], next = {}; if (!t.drums) ev.push([0, 0, [192 | ch, t.program || 0]]);
      // Una nota repetida corta a la anterior: así ninguna se queda pegada.
      [...t.notes].sort((a, b) => b.at - a.at).forEach((n) => {
        const m = Math.max(0, Math.min(127, Math.round(n.midi))), a = tick(n.at), z = Math.min(Math.max(a + 10, tick(n.at + n.dur)), next[m] ?? Infinity); if (z <= a) return; next[m] = a;
        if (n.word) ev.push([a, 0, meta(5, text(n.word))]); ev.push([a, 2, [144 | ch, m, Math.max(1, Math.min(127, Math.round(n.vel * 127)))]], [z, 1, [128 | ch, m, 0]]);
      });
      out.push(track(ev));
    }
    return new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 1, 0, out.length, PPQ >> 8, PPQ & 255].concat(...out));
  }
  const fileName = (s) => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'Canción';

  // ── Los créditos que obliga la licencia ── Estos sonidos piden nombrarlos en la canción que se publique. La lista completa está en la guía, en «Créditos y licencias».
  const CREDIT = { rock: 'Drum samples provided by DrumGizmo.org (MuldjordKit, Lars Muldjord, CC BY 4.0)', cantalo: 'Saxo y violín: tonejs-instruments, Nicholaus P. Brosowsky, CC BY 3.0', bateristas: 'Ritmos de batería: Groove MIDI Dataset, Google LLC, CC BY 4.0' };
  // kits: las baterías que tocan con los acordes. takes: las grabaciones que suenan. Devuelve las claves de CREDIT.
  function owed(kits, takes) {
    const out = new Set(kits.includes('rock') ? ['rock'] : []);
    for (const t of takes) {
      const from = t.cantalo || (/Cántalo: (.+)$/.exec(t.label || '') || [])[1], d = t.drums || {};
      if (from === 'Batería rock' || d.kit === 'rock') out.add('rock'); if (from === 'Saxo' || from === 'Violín') out.add('cantalo'); if (/ · baterista \d+$/.test(d.name || '') || d.tail?.name) out.add('bateristas');
    }
    return Object.keys(CREDIT).filter((k) => out.has(k));
  }
  const creditLines = (keys) => Object.keys(CREDIT).filter((k) => (keys || []).includes(k)).map((k) => CREDIT[k]);
  if (typeof module !== 'undefined' && module.exports) { module.exports = { wav, zip, unzip, midi, fileName, owed, creditLines }; return; }

  // ── La canción, lista para armar ──
  const ctx = () => root.__studio936AudioCtx, chart = () => root.Studio936SuiteProChart, T = () => root.Studio936TrackRecorder, bridge = () => root.Studio936AppBridge, orq = () => root.Studio936Orquesta, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const TAIL = 3; // lo que queda sonando al final: ecos, notas largas y lo grabado que pasa del último compás (REST en los canales)
  const PROGRAM = { piano: 0, epiano: 4, rhodes: 4, organ: 16, organo: 16, acordeon: 21, guitar: 24, guitarSteel: 25, guitarElectric: 27, lead: 29, bass: 33, contrabajo: 32, bajoSub: 38, bajoAcido: 38, bajoReese: 39, bajoWobble: 39, violin: 40, cello: 42, cuerdas: 48, trumpet: 56, sordinaRecta: 59, metales: 61, sax: 66, synth: 81, sinteAncho: 81, stab: 81, pluck: 88, pad: 89, colchon: 89, banjo: 105, ukulele: 24, tres: 25, tiple: 25, tipleSolo: 25, sordina: 59, trombones: 61, gaita: 75, gaitaMacho: 75, millo: 71, rhodes70: 4, rhodesFase: 4, clavi: 7, cuerdas70: 50, metales80: 62, cristal80: 5, campanas80: 98, colchon80: 89, lider80: 80, bajo70: 38, bajo80: 39 };
  const LANES = { kick: 36, aro: 37, snare: 38, clap: 39, tomLow: 41, hatClosed: 42, tomMid: 45, hatOpen: 46, tomHigh: 48, crash: 49, ride: 51, tambourine: 54, cowbell: 56, bongo: 60, conga: 63, tumba: 64, shaker: 70, guiro: 73, claves: 75, congaQuemado: 62, congaTapada: 62, bongoBajo: 61, bongoTapado: 60, timbal: 65, timbalBajo: 66, cascara: 76, campana: 56, llamador: 62, alegre: 63, alegreTapado: 62, alegreQuemado: 62, alegreBajo: 64, tambora: 36, tamboraPalo: 77, guacharaca: 74, guacharacaCorta: 73, maracon: 69, yembeBajo: 64, yembe: 63, yembePalmada: 62, dundun: 41, sangban: 45, kenkeni: 48, hierro: 56, shekere: 82, agogo: 67, agogoBajo: 68, hablador: 78 };
  const label = (id) => (orq() && [...orq().KEYS, ...orq().BASSES].find((k) => k[0] === id) || [])[2] || (root.Studio936Instruments || {})[id]?.label || id;
  function plan() {
    const X = chart().songExport, steps = X.steps(), bpm = X.bpm(), beat = 60 / bpm, names = new Map((root.Studio936Pentagram?.parts() || []).map((p) => [p.key, p.label])), spans = []; if (!steps.length) throw new Error('vacia');
    steps.forEach((s, i) => { const was = steps[i - 1]; if (!was || was.instance !== s.instance || was.sectionRepeatTurn !== s.sectionRepeatTurn) spans.push({ key: s.instance || s.section, at: i * beat, dur: 0, label: String(s.label || s.section).split(' · c')[0] }); spans[spans.length - 1].dur += beat; });
    const mine = document.getElementById('instrumentSelect')?.value || 'piano', band = !!orq()?.on(), cast = band ? orq().castNow() : { tu: mine }, mix = bridge().getChannelMix(), P = { title: bridge().getTitle?.() || 'Canción', steps, bpm, beat, total: steps.length * beat, spans: spans.map((s) => ({ ...s, label: names.get(s.key) || s.label })), band, cast, mine, ...T().songLanes(spans, false, true) };
    // Cada pista que saldría por separado: los músicos del Chart, la melodía y los canales grabados.
    const tracks = []; if (P.chart.on) {
      if (band) orq().ROLES.forEach(([role]) => { if (role !== 'drums' && cast[role] && orq().heard(role)) tracks.push({ role, name: role === 'perc' ? 'Percusión' : role === 'efectos' ? 'Subidas y golpes' : role === 'loops' ? 'Loops' : role === 'loopsRitmo' ? 'Loops de ritmo' : label(cast[role]) + (role === 'adorno' && cast.turno ? ' y ' + label(cast.turno).toLowerCase() : '') }); }); else tracks.push({ role: 'tu', name: label(mine) });
      if (!mix.drums?.mute) tracks.push({ role: 'drums', name: 'Batería' });
    }
    if (P.melody.gain > 0 && P.melody.notes.length) tracks.push({ melody: true, name: 'Melodía guía' }); P.players.forEach((l) => tracks.push({ player: l, name: l.label })); P.lanes.forEach((l) => tracks.push({ lane: l, name: l.label + ' (grabación)' }));
    return Object.assign(P, { tracks });
  }
  // Qué créditos pide lo que de verdad suena en esa canción.
  const owes = (P) => owed(P.chart.on && (P.role ? P.role === 'drums' : P.tracks.some((t) => t.role === 'drums')) ? dressed(P, () => [...new Set(P.steps.map((s) => bridge().drumKit(s.section)))]) : [], P.lanes.flatMap((l) => l.hits.map((h) => h.take)));
  // Deja listos los sonidos y las grabaciones. Devuelve lo que no se pudo conseguir.
  async function ready(P) {
    const missing = [], E = root.Studio936SampleEngine, S = root.Studio936Sintes, need = new Set([...(P.chart.on ? (P.role ? [P.cast[P.role], P.role === 'adorno' && P.cast.turno] : Object.values(P.cast)) : []), P.melody.gain > 0 && P.melody.notes.length ? P.melody.inst : null, ...(P.role ? [] : P.players.map((l) => l.inst))].filter((i) => typeof i === 'string' && i !== 'drums' && !(S && S.has(i))));
    await Promise.all([...need].map(async (id) => { if (!await E.load(ctx(), id)) missing.push('El sonido de «' + label(id) + '» necesita internet: salió con el de respaldo.'); }));
    if (P.chart.on && root.Studio936Bateria) for (const kit of new Set(P.role === 'perc' ? ['electronic'] : !P.role || P.role === 'drums' ? dressed(P, () => P.steps.map((s) => bridge().drumKit(s.section))) : [])) await root.Studio936Bateria.loadKit(ctx(), kit).catch(() => { missing.push('La batería grabada no cargó: salió con la de respaldo.'); });
    if (P.chart.on && root.Studio936Bateria) await root.Studio936Bateria.trae(ctx(), [...(orq() && P.cast.perc ? orq().manosDe(bridge().getStyle()) : []), ...(JSON.stringify(bridge().getProjectSnapshot?.()?.drumPatterns || {}).match(/yembe\w*|dundun|sangban|kenkeni|hierro|shekere|agogo\w*|hablador/g) || [])]).catch(() => { missing.push('Los tambores africanos no cargaron.'); });
    if (P.chart.on && (P.cast.efectos || orq()?.energia.kit()) && root.Studio936Bateria) await root.Studio936Bateria.loadKit(ctx(), 'club').catch(() => {}); // el redoble y el golpe de «Energía»
    if (P.chart.on && !P.open && (P.cast.loops || P.cast.loopsRitmo)) { const n = await root.Studio936Loops.lista(orq().loops.lista(), P.bpm, [...new Set(P.steps.map((s) => s.chord).filter(Boolean))]); if (n) missing.push(n === 1 ? 'Un loop no tiene su audio en este equipo y no salió.' : n + ' loops no tienen su audio en este equipo y no salieron.'); }
    P.buffers = new Map(); let lost = 0;
    for (const l of P.lanes) for (const h of l.hits) if (!P.buffers.has(h.take.id)) { const b = await T().getTakeBuffer(h.take); P.buffers.set(h.take.id, b); if (!b) lost++; }
    if (lost) missing.push(lost === 1 ? 'Una grabación no tiene su audio en este equipo y no salió.' : lost + ' grabaciones no tienen su audio en este equipo y no salieron.');
    return missing;
  }
  // Para invitar a un músico: mientras se programa, el Chart y la batería cuentan como prendidos. Se devuelve todo ahí mismo.
  function loud(fn) { const R = T(), B = bridge(), was = R.chartAudible, own = R.hasDrums, d = B.getChannelMix().drums || {}; R.chartAudible = () => true; R.hasDrums = () => false; B.setChannelMute?.('drums', false); B.setChannelVolume?.('drums', 1); try { return fn(); } finally { R.chartAudible = was; R.hasDrums = own; B.setChannelMute?.('drums', !!d.mute); B.setChannelVolume?.('drums', d.vol ?? 1); } }
  const dressed = (P, fn) => (P.style ? chart().songExport.styled(P.style, fn) : fn()); // con el estilo de los invitados, si no es el de la canción
  // Arma el audio. solo: una de P.tracks, o nada para la canción completa. tell(0 a 1).
  async function render(P, solo, job, tell) {
    const rate = ctx().sampleRate, off = new OfflineAudioContext(2, Math.ceil((P.total + Math.max(TAIL, ...[...P.lanes, ...P.players].map((l) => (root.Studio936Pedales?.tail(l.id, l.fx, P.bpm) || 0) + .5))) * rate), rate), go = off.resume ? off.resume.bind(off) : null; off.resume = () => Promise.resolve(); // hay motores que lo «despiertan» antes de tocar
    let bus = off.createGain(); bus.connect(off.destination);
    // La canción completa pasa por el mismo limitador de la aplicación; los canales salen limpios, para mezclar en otro programa.
    if (!solo) { const c = off.createDynamicsCompressor(), m = root.__studio936MasterBus; ['threshold', 'knee', 'ratio', 'attack', 'release'].forEach((k) => { c[k].value = m[k].value; }); c.connect(off.destination); bus = c; }
    const channel = (gain, pan) => { const g = off.createGain(), p = off.createStereoPanner(); g.gain.value = gain; p.pan.value = pan; g.connect(p); p.connect(bus); return g; }, takes = solo ? (solo.lane ? [solo.lane] : []) : P.lanes; off.s936bus = bus;
    takes.forEach((l) => { const side = l.dry ? bus : channel(l.gain, l.pan), out = (!l.dry && root.Studio936Pedales?.offline(off, l.id, l.fx, P.bpm, side)) || side; l.hits.forEach((h) => {
      const buffer = P.buffers.get(h.take.id), dur = buffer ? Math.min(h.dur, buffer.duration - h.from) : 0; if (!(dur > .01)) return; const s = off.createBufferSource(), e = off.createGain(), f = Math.min(.005, dur / 3);
      s.buffer = buffer; s.connect(e); e.connect(out); if (h.held) e.gain.setValueAtTime(1, h.at); else { e.gain.setValueAtTime(0, h.at); e.gain.linearRampToValueAtTime(1, h.at + f); } if (!h.tied || dur < h.dur) { e.gain.setValueAtTime(1, h.at + dur - (h.fade && dur === h.dur ? Math.min(h.fade, dur / 2) : f)); e.gain.linearRampToValueAtTime(0, h.at + dur); } s.start(h.at, h.from, dur);
    }); });
    const band = P.chart.on && (!solo || solo.role) ? channel(P.chart.gain, P.chart.pan) : null, tune = P.melody.gain > 0 && (!solo || solo.melody) ? channel(P.melody.gain, P.melody.pan) : null, cast = (solo ? (solo.player ? [solo.player] : []) : P.players).map((l) => { const side = channel(l.gain, l.pan); return { ...l, out: root.Studio936Pedales?.offline(off, l.id, l.fx, P.bpm, side) || side }; }), bag = { solo: solo && solo.role, flat: !!P.flat, open: !!P.open, cast: P.open && P.cast };
    const other = { ctx: off, chart: band, bus, skip: solo && !P.band ? (role) => (role === 'drums') !== (solo.role === 'drums') : null }, STEP = 8, play = (i0) => bridge().onOtherAudio(other, () => {
      if (band) { const run = () => { for (let i = i0; i < Math.min(i0 + STEP, P.steps.length); i++) { const s = P.steps[i]; if (s.three) three(P, i, solo.role); else chart().songExport.beat(P.steps, i, s.t ?? i * P.beat, s.bpm); } }; if (P.open) dressed(P, () => loud(() => orq().aside(bag, run))); else if (P.band) orq().aside(bag, run); else run(); }
      if (tune) P.melody.notes.forEach((n) => { const b = n.at / P.beat + 1e-6; if (b >= i0 && b < i0 + STEP) bridge().playNoteTo(tune, P.melody.inst, n.midi, n.dur, n.at, .75); });
      cast.forEach((l) => l.notes.forEach((n) => { const b = n.at / P.beat + 1e-6; if (b >= i0 && b < i0 + STEP) bridge().playNoteTo(l.out, l.inst, n.midi, n.dur, n.at, n.v); }));
    });
    // Se va programando por tramos: con todo de una vez, una canción larga se vuelve lentísima. Sin suspend (Firefox), todo junto.
    const live = band || tune || cast.length, cancelled = new Promise((_, no) => { job.stop = () => no(new Error('cancelado')); }); cancelled.catch(() => {}); if (live) play(0);
    if (off.suspend) for (let i = STEP; i < P.steps.length; i += STEP) off.suspend(Math.max(.05, (P.steps[i].t ?? i * P.beat) - .5)).then(() => { if (job.off) return; if (live) play(i); tell(i / P.steps.length); go(); }); else if (live) for (let i = STEP; i < P.steps.length; i += STEP) play(i);
    return Promise.race([off.startRendering(), cancelled]);
  }
  // Un pedazo de la canción, canal por canal, para el Looper. want: [{ key, from, bars }] seguidos; hears(id): si eso se oye en la práctica y a qué volumen (null: apagado).
  // Los canales grabados vienen todos, aunque estén callados; de la banda, solo lo que se oye.
  async function piece(want, hears, job, tell) {
    const P = plan(), all = P.steps, first = {}, name = {}, bar = N() * P.beat; all.forEach((s) => { const k = s.instance || s.section; if (!(k in first)) first[k] = s.sectionRepeatTurn; });
    P.steps = want.flatMap((w) => all.filter((s) => (s.instance || s.section) === w.key && s.sectionRepeatTurn === first[w.key] && s.bar >= w.from && s.bar < w.from + w.bars)); P.spans.forEach((s) => { name[s.key] = name[s.key] || s; }); let at = 0; const spans = want.map((w) => { const s = { key: w.key, at: (at - w.from) * bar, dur: name[w.key]?.dur || (w.from + w.bars) * bar }; at += w.bars; return s; }), edges = want.map((w, i) => [spans[i].at + w.from * bar, spans[i].at + (w.from + w.bars) * bar]); P.total = at * bar;
    const loud = T().songLanes(spans), full = T().songLanes(spans, true), inside = (l) => l.hits.flatMap((h) => { const e = edges[spans.findIndex((s) => h.at >= s.at - 1e-6 && h.at < s.at + s.dur - 1e-6)]; if (!e) return []; const a = Math.max(h.at, e[0]), z = Math.min(h.at + h.dur, e[1]); return z - a > .01 ? [{ ...h, at: a, from: h.from + a - h.at, dur: z - a }] : []; });
    P.lanes = full.lanes.map((l) => ({ ...l, gain: 1, pan: 0, real: loud.lanes.find((x) => x.id === l.id)?.gain ?? 1, hits: inside(l) })).filter((l) => l.hits.length); P.melody.gain = 0; P.melody.notes = [];
    P.players = full.players.map((l) => ({ ...l, gain: 1, pan: 0, real: loud.players.find((x) => x.id === l.id)?.gain ?? 1, notes: l.notes.filter((n) => edges.some((e, i) => n.at >= e[0] - 1e-6 && n.at < e[1] - .01 && n.at >= spans[i].at - 1e-6 && n.at < spans[i].at + spans[i].dur)) })).filter((l) => l.notes.length);
    const who = (r) => (r === 'drums' || r === 'perc' || r === 'loopsRitmo' ? 'bateria' : r === 'tu' ? 'tu' : 'banda'), list = [...P.lanes.map((l) => ({ lane: l, id: 'canal:' + l.id, name: l.label, sound: l.id, vol: hears('canal:' + l.id), k: l.real })), ...P.players.map((l) => ({ player: l, id: 'canal:' + l.id, name: l.label, sound: l.inst, vol: hears('canal:' + l.id), k: l.real })), ...(P.steps.length === at * N() ? P.tracks.filter((t) => t.role && hears(who(t.role)) != null).map((t) => ({ role: t.role, id: 'banda:' + t.role, name: t.name, sound: who(t.role) === 'bateria' ? 'bateria' : t.role === 'bajo' ? 'bajo' : P.cast[t.role] || P.mine, vol: hears(who(t.role)), k: 1 })) : [])];
    const notes = await ready(P), out = [], rate = ctx().sampleRate, n = Math.round(P.total * rate); for (let i = 0; i < list.length; i++) {
      if (job.off) throw new Error('cancelado'); const t = list[i]; tell(i / list.length, t.name); const b = await render(P, t, job, () => {}), l = b.getChannelData(0), r = b.getChannelData(1), x = new Float32Array(n); let top = 0; for (let k = 0; k < n; k++) x[k] = (l[k] + r[k]) / 2;
      for (let k = n; k < l.length && k - n < n; k++) x[k - n] += (l[k] + r[k]) / 2; // el eco del final suena al volver a empezar
      for (let k = 0; k < n; k++) top = Math.max(top, Math.abs(x[k])); if (top < .0005) continue; out.push({ id: t.id, name: t.name, sound: t.sound, x, vol: t.vol == null ? t.k : t.vol * t.k, mute: t.vol == null });
    }
    return { title: P.title, bpm: P.bpm, bars: at, notes, tracks: out, chords: Array.from({ length: at }, (_, b) => [...new Set(P.steps.slice(b * N(), (b + 1) * N()).map((s) => s.chord).filter(Boolean))]) };
  }
  // Todos los canales para la sala de producción (js/produccion.js): enteros, al centro y sin su volumen, que va aparte en gain y pan.
  // Los pedales de una grabación, para volver a pasarla después de limpiarla, afinarla o cortarla.
  const passOf = (id, fx, bpm) => async (chans, rate) => { const D = root.Studio936Pedales, off = new OfflineAudioContext(2, chans[0].length + Math.ceil((D?.tail(id, fx, bpm) || 0) * rate), rate), b = off.createBuffer(chans.length, chans[0].length, rate), s = off.createBufferSource(), p = off.createStereoPanner(); chans.forEach((x, i) => b.copyToChannel(x, i)); s.buffer = b; p.connect(off.destination); s.connect(D?.offline(off, id, fx, bpm, p) || p); s.start(); return off.startRendering(); };
  const listed = (P) => P.tracks.map((t) => { const l = t.lane, p = t.player, m = l || p || (t.melody ? P.melody : P.chart), id = l || p ? 'canal:' + (l || p).id : t.melody ? 'melodia' : 'banda:' + t.role; return { t, id, name: l ? l.label : t.name, sound: l ? l.id : p ? p.inst : t.melody ? P.melody.inst : t.role === 'drums' || t.role === 'perc' || t.role === 'loopsRitmo' ? 'bateria' : t.role === 'bajo' ? 'bajo' : t.role === 'efectos' || t.role === 'loops' ? 'stab' : P.cast[t.role] || P.mine, gain: m.gain, pan: Math.max(-1, Math.min(1, m.pan + (t.role && P.band ? orq().side(t.role) : 0))) }; });
  const channels = () => { const P = plan(); return { title: P.title, list: listed(P).map(({ id, name, sound }) => ({ id, name, sound })) }; };
  // Si en un canal quedaron varias grabaciones en los mismos compases, cada una es una toma: el Estudio las recibe también por separado.
  function layers(l) { const out = [], by = new Map(); l.hits.forEach((h) => by.set(h.take.id, [...(by.get(h.take.id) || []), h])); for (const hits of by.values()) { const free = out.find((o) => hits.every((h) => o.every((q) => h.at >= q.at + q.dur - .03 || q.at >= h.at + h.dur - .03))); free ? free.push(...hits) : out.push([...hits]); } return out.length > 1 ? out.slice(0, 8) : []; }
  const slim = (b) => { const l = b.getChannelData(0), r = b.getChannelData(1); for (let k = 0; k < l.length; k += 7) if (Math.abs(l[k] - r[k]) >= 1e-5) return b; const one = ctx().createBuffer(1, l.length, b.sampleRate); one.copyToChannel(l, 0); return one; }; // igual en los dos lados: la mitad de memoria
  // De una grabación viene lo que se cantó o se tocó, sin pedales (dry), y cuáles eran (fx): el Estudio limpia y afina antes de los efectos.
  async function stems(job, tell) {
    const P = plan(), list = listed(P);
    P.flat = true; P.lanes.forEach((l) => { l.dry = true; }); Object.assign(P.chart, { gain: P.chart.on ? 1 : P.chart.gain, pan: 0 }); if (P.melody.gain > 0) Object.assign(P.melody, { gain: 1, pan: 0 }); P.players.forEach((l) => Object.assign(l, { gain: 1, pan: 0 }));
    const notes = await ready(P), done = [], part = list.map(() => 0), jobs = []; let next = 0; job.stop = () => jobs.forEach((j) => { j.off = true; j.stop?.(); });
    const say = (i, f) => { part[i] = f; tell(part.reduce((a, x) => a + x, 0) / list.length, list[i].name); };
    // De a tres: cada uno se arma en su propio hilo y la espera baja a menos de la mitad.
    const hand = async () => { while (next < list.length) {
      const i = next++, { t, ...s } = list[i], mine = {}; if (job.off) throw new Error('cancelado'); jobs.push(mine); say(i, 0); const b = await render(P, t, mine, (f) => say(i, f)); say(i, 1); if (peak(b) < .0005) continue; const same = (s.buffer = slim(b)) !== b;
      if (t.lane) { const one = t.lane.hits.every((h) => (P.buffers.get(h.take.id)?.numberOfChannels || 1) < 2) ? Math.SQRT1_2 : 1; s.lane = t.lane.id; s.dry = s.buffer; if (same) s.gain *= one; /* lo de un solo micrófono siempre entró 3 dB más bajo */ s.takes = []; for (const hits of layers(t.lane)) { const x = await render(P, { lane: { ...t.lane, hits } }, mine, () => {}); s.takes.push(slim(x)); }
        if (root.Studio936Pedales?.active(t.lane.fx)) { s.fx = JSON.parse(JSON.stringify(t.lane.fx)); if (same) s.gain *= Math.SQRT2; } } done[i] = s;
    } };
    await Promise.all([hand(), hand(), hand()]); const out = done.filter(Boolean);
    if (!out.length) throw new Error('muda'); return { title: P.title, bpm: P.bpm, dur: P.total, spans: P.spans, notes, owes: owes(P), tracks: out, tune: P.melody.notes.map((n) => ({ start: n.at, dur: n.dur, midi: n.midi, word: n.word || '' })) };
  }
  // Lo que toca un invitado que sigue una grabación (ear, de js/pulso.js) o el Chart a otra velocidad. Cada tiempo lleva su segundo (t) y su tempo.
  // La fuerza se pide como la pediría una parte: suave, la de una entrada; normal, la de un verso; fuerte, la de un coro.
  const FORCE = { suave: 'intro', normal: 'verse', fuerte: 'chorus' };
  function follow(P, role, plays, ear) {
    const mine = plays.from === 'grabacion', count = N() === 3 ? 3 : mine ? plays.meter || ear.meter : 4, e = mine ? ear : { beats: P.steps.map((_, i) => i * P.beat).concat(P.total), first: 0, meter: N() }, at = (t) => P.steps[Math.min(P.steps.length - 1, Math.floor(t / P.beat + .05))], heard = ear?.chords || []; let k = 0;
    const chord = (t) => { if (!mine) return at(t).chord; while (k + 1 < heard.length && heard[k + 1][0] <= t) k++; return heard[k]?.[1] || ''; }, g = root.Studio936Pulso.grid(e, { ...plays, meter: count }).filter((b) => b.at < (mine ? Math.min(ear.to, P.total) : P.total) - .05); let was = '';
    return g.map((b) => { const c = chord(b.at + 15 / b.bpm) || was || (role === 'drums' ? 'C' : ''), s = { section: plays.force === 'partes' ? at(b.at).section : FORCE[plays.force] || 'verse', instance: 'sigue', label: '', bar: b.bar, beat: b.beat, chord: c, rhythm: !c ? 'rest' : c !== was || !b.beat ? 'hit' : 'hold', t: b.at, bpm: b.bpm, three: count === 3 && N() === 4 }; was = c; return s; });
  }
  // De a tres: el estudio cuenta de a cuatro, así que estos compases se tocan aquí. Rápido se siente en dos (6/8); despacio, como vals.
  function three(P, i, role) {
    const s = P.steps[i], quick = P.pace >= 105, b = s.beat, odd = s.bar % 2, soft = /^(intro|outro)/.test(s.section), loud1 = /^(chorus|solo)/.test(s.section), d = 60 / s.bpm, close = s.bar % 8 === 7;
    if (role === 'drums') {
      const kit = bridge().drumKit(s.section), hit = (lane, v, at = 0) => bridge().playDrum(lane, v * (soft ? .7 : 1) * .8, { kit }, s.t + at * d), back = soft ? 'aro' : 'snare';
      if (close && !soft && (!quick || odd) && b) { hit(b === 1 ? 'tomHigh' : 'tomLow', .7); hit(b === 1 ? 'tomMid' : 'tomLow', .6, .5); if (b === 1) return; }
      hit(loud1 ? 'ride' : 'hatClosed', b ? .42 : .62); if (!quick) hit(loud1 ? 'ride' : 'hatClosed', .26, .5);
      if (quick) { if (!b) hit(odd ? back : 'kick', .9); else if (b === 2 && odd && s.bar % 4 === 3) hit('kick', .6); } else if (!b) hit('kick', .9); else hit(back, b === 2 ? .72 : .5);
      if (!b && loud1 && s.bar % 8 === 0) hit('crash', .7); return;
    }
    const A = root.Studio936Acordes, c = A.parse(s.chord), low = A.parse(String(s.chord).split('/')[1] || ''); if (!c) return; const next = A.parse(P.steps[i + 1]?.chord || ''), mod = (n) => ((n % 12) + 12) % 12, R = 28 + mod((low ? low.root : c.root) - 4), five = R + ([...c.tones].map((p) => mod(p - c.root)).find((p) => p >= 6 && p <= 8) ?? 7), turn = next && next.root !== c.root, style = P.style || songStyle();
    const tones = (from) => { const top = [...c.tones].map((p) => from + mod(p - from)).sort((x, y) => x - y); return top.slice(0, 4); }, all = (r, l, beats, v) => l.forEach((m, n) => orq().tocar({ role: r, inst: P.cast[r], midi: m, dur: beats * 4 * .92, vel: v * (soft ? .8 : 1), off: n * .008 }, s.t, 15 / s.bpm, style, 1, s.bpm));
    // El que acompaña contesta en los dos tiempos que siguen al bajo; el fondo sostiene el acorde.
    if (role === 'acomp') { if (b) all('acomp', tones(57), quick ? .7 : .85, b === 2 ? .5 : .62); return; } if (role === 'colchon') { if (s.rhythm === 'hit') all('colchon', tones(60), 3 - b, .4); return; }
    const play = (m, beats, v) => orq().tocar({ role: 'bajo', inst: P.cast.bajo, midi: m, dur: beats * 4 * .92, vel: v * (soft ? .8 : 1), off: 0 }, s.t, 15 / s.bpm, style, 1, s.bpm);
    if (!b) play(quick && odd && s.rhythm === 'hold' ? five : R, soft ? 2.9 : 2, .88); else if (s.rhythm === 'hit') play(R, 3 - b, .8); else if (b === 2 && !soft) play(turn ? R + (mod(next.root - c.root) > 6 ? -1 : 2) : quick ? R : five, 1, .62);
  }
  // ── Los invitados de la cabina ── Músicos de la banda del estudio que no estaban tocando.
  const songStyle = () => { const v = document.getElementById('styleSelect')?.value; return orq().BANDS[v] ? v : 'pop'; }, STYLES = () => [...(document.getElementById('styleSelect')?.options || [])].filter((o) => orq().BANDS[o.value] && (root.Studio936Compas?.iguales(o.value, songStyle()) ?? true)).map((o) => [o.value, o.textContent.trim()]);
  const named = (role, inst, turno) => (role === 'drums' ? ['Batería', 'bateria'] : role === 'perc' ? ['Percusión', 'percusion'] : role === 'bajo' ? ['Bajo', 'bajo'] : [label(inst) + (turno ? ' y ' + label(turno).toLowerCase() : ''), inst]);
  // Quiénes pueden venir, con lo que traería cada uno. mine: lo que ya toca quien grabó, para no repetirlo.
  const crew = (style, mine, meter) => orq().roster(style || songStyle(), mine, meter).map((x) => { const [name, sound] = named(x.role, x.inst, x.turno); return { ...x, name, sound }; });
  const choices = (role) => (role === 'bajo' ? orq().BASSES : role === 'acomp' || role === 'adorno' || role === 'colchon' ? orq().KEYS : []).map((k) => [k[0], k[2]]);
  // plays: { from: 'chart' | 'grabacion', speed, meter, shift, force, style, inst }. style e inst: solo si alguien los escogió. rest: en ese estilo no tiene qué tocar y espera callado.
  async function invite(role, job, tell, plays = {}, ear = null, mine = null) {
    const P = plan(), O = orq(), style = O.BANDS[plays.style] ? plays.style : songStyle(), who = mine ?? P.mine, meter = N() === 3 ? 3 : plays.from === 'grabacion' ? plays.meter || ear?.meter : 4, seat = O.roster(style, who, meter).find((x) => x.role === role), cast = O.hire(style, who), id = 'banda:' + role;
    if (!seat) { const b = ctx().createBuffer(1, Math.ceil((P.total + TAIL) * ctx().sampleRate), ctx().sampleRate), inst = plays.inst || cast[role], [name, sound] = inst || role === 'drums' ? named(role, inst) : [O.ROLES.find((r) => r[0] === role)[1], 'otro']; return { id, name, sound, gain: 1, pan: 0, guest: true, rest: true, buffer: b }; }
    if (plays.inst && plays.inst !== cast[role] && choices(role).some((k) => k[0] === plays.inst)) { cast[role] = plays.inst; if (role === 'adorno') cast.turno = null; }
    P.style = style === songStyle() ? '' : style; P.role = role; P.band = P.flat = true; P.open = true; P.cast = cast; P.chart = { on: true, gain: 1, pan: 0 }; P.melody.gain = 0; P.lanes = []; P.players = []; P.pace = (ear?.bpm || P.bpm) * (plays.speed || 1);
    if (plays.from === 'grabacion' || (plays.speed || 1) !== 1 || (plays.force && plays.force !== 'partes')) P.steps = follow(P, role, plays, ear); if (!P.steps.some((s) => s.chord)) throw new Error('vacia');
    const [name, sound] = named(role, cast[role], role === 'adorno' && cast.turno); await ready(P); const b = await render(P, { role, name }, job, tell); if (peak(b) < .0005) throw new Error('callado');
    return { id, name, sound, gain: 1, pan: 0, guest: true, owes: owes(P), buffer: slim(b) };
  }
  const peak = (b) => { let top = 0; for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < x.length; i++) { const v = x[i] < 0 ? -x[i] : x[i]; if (v > top) top = v; } } return top; };
  const toWav = (b, gain) => wav([b.getChannelData(0), b.getChannelData(1)], b.sampleRate, gain);

  // ── Los cuatro archivos ── Cada uno devuelve { name, blob, notes }.
  const MAKE = {
    async cancion(P, job, tell) {
      const notes = await ready(P), b = await render(P, null, job, tell), top = peak(b); if (top < .0005) throw new Error('muda');
      return { name: fileName(P.title) + '.wav', blob: new Blob([toWav(b, Math.min(4, .89 / top))], { type: 'audio/wav' }), notes, listen: true, credits: creditLines(owes(P)) }; // a buen volumen, sin pasarse
    },
    async canales(P, job, tell) {
      const notes = await ready(P), files = [], hot = [];
      for (let i = 0; i < P.tracks.length; i++) {
        const t = P.tracks[i]; tell(i / P.tracks.length, t.name); const b = await render(P, t, job, (f) => tell((i + f) / P.tracks.length, t.name)), top = peak(b); if (top < .0005) continue; if (top > .99) hot.push(t.name);
        files.push({ name: fileName(P.title) + '/' + String(files.length + 1).padStart(2, '0') + ' ' + fileName(t.name) + '.wav', data: new Blob([toWav(b, top > .99 ? .99 / top : 1)]) });
      }
      if (!files.length) throw new Error('muda'); notes.unshift(files.length + ' canales, todos del mismo largo y desde el compás 1: ponlos juntos en cualquier programa y quedan cuadrados.'); if (hot.length) notes.push('Bajé un poco para que no se distorsione: ' + hot.join(', ') + '.');
      const credits = creditLines(owes(P)); if (credits.length) files.push({ name: fileName(P.title) + '/Créditos.txt', data: text('\ufeff' + credits.join('\r\n') + '\r\n') });
      return { name: fileName(P.title) + ' - canales.zip', blob: await zip(files), notes, credits };
    },
    async midi(P) {
      const by = new Map(), add = (key, name, more, n) => { if (!by.has(key)) by.set(key, { name, notes: [], ...more }); by.get(key).notes.push({ ...n, at: n.at - 1 }); };
      const drum = (lane, vel, at, voice) => { const k = lane === 'percussion' ? voice || 'conga' : lane, hand = !['kick', 'snare', 'aro', 'hatClosed', 'hatOpen', 'tomHigh', 'tomMid', 'tomLow', 'crash', 'ride'].includes(k); add(hand ? 'perc' : 'drums', hand ? 'Percusión' : 'Batería', { drums: true }, { midi: LANES[k] || 63, at, dur: P.beat / 4, vel }); };
      const note = (role, inst, m, dur, vel, at) => add(role, label(inst), { program: PROGRAM[inst] || 0 }, { midi: m, at, dur, vel }), beats = () => P.steps.forEach((_, i) => chart().songExport.beat(P.steps, i, i * P.beat + 1)); // un segundo después: para algunos motores, el 0 es «ahora»
      if (P.chart.on) bridge().onOtherAudio({ note: (role, m, dur, vol, at) => note(role === 'bass' ? 'bass' : 'tu', role === 'bass' ? 'bass' : P.mine, m, Math.max(P.beat / 4, dur), Math.min(1, .4 + vol), at), drum }, () => (P.band ? orq().aside({ note, drum }, beats) : beats()));
      const tracks = P.melody.notes.length ? [{ name: 'Letra y melodía', program: PROGRAM[P.melody.inst] || 0, notes: P.melody.notes.map((n) => ({ ...n, dur: Math.min(n.dur, n.end - n.at) * .97, vel: .8 })) }] : []; tracks.push(...P.players.map((l) => ({ name: l.label, program: PROGRAM[l.inst] || 0, notes: l.notes.map((n) => ({ ...n, vel: Math.min(1, .35 + n.v * .6) })) })), ...by.values()); if (!tracks.length) throw new Error('muda');
      return { name: fileName(P.title) + '.mid', blob: new Blob([midi({ title: P.title, bpm: P.bpm, meter: root.Studio936Compas?.ahora().id, marks: P.spans, tracks })], { type: 'audio/midi' }), notes: ['Trae ' + tracks.map((t) => t.name).join(', ') + '.', ...(orq()?.loops.lista().some((l) => l.audio) ? ['Los loops que trajiste no van en el MIDI, porque son audio.'] : []), ...(P.lanes.length ? ['Tus grabaciones no van en el MIDI, porque son audio: sácalas con «Cada canal por separado».'] : [])] };
    },
    async proyecto(P, job, tell) {
      const project = root.Studio936SongVoz.attach(JSON.parse(bridge().getProjectJson())), audio = [...await T().songAudio(project.canales?.takes), ...await Promise.all([...new Set(root.Studio936Loops?.audiosDe(project) || [])].map(async (id) => ({ id, blob: await T().localAudio(id) || await root.Studio936Respaldo?.file('canal', id) })))], have = audio.filter((a) => a.blob), lost = audio.length - have.length;
      const list = have.map((a) => { const type = (a.blob.type || 'audio/wav').split(';')[0]; return { id: a.id, type: a.blob.type || 'audio/wav', file: 'grabaciones/' + fileName(a.id) + '.' + ({ 'audio/wav': 'wav', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/webm': 'webm' }[type] || 'audio') }; });
      const data = { app: 'Studio 936', version: 1, saved: new Date().toISOString(), title: P.title, author: project.author || '', genre: project.style || '', project, audio: list }; tell(.5);
      const blob = await zip([{ name: 'cancion.json', data: text(JSON.stringify(data, null, 1)) }, ...have.map((a, i) => ({ name: list[i].file, data: a.blob }))]), n = have.length;
      return { name: fileName(P.title) + '.s936', blob: new Blob([blob], { type: 'application/octet-stream' }), notes: ['Trae la canción completa: acordes, mapas, letra, melodía, músicos, mezcla' + (n ? ' y ' + (n === 1 ? 'una grabación' : n + ' grabaciones, con sus originales') : '') + '.', 'Se vuelve a abrir en Studio 936, en este equipo o en otro, con «Abrir un proyecto».', ...(lost ? [(lost === 1 ? 'Una grabación no tiene' : lost + ' grabaciones no tienen') + ' su audio en este equipo y no quedó adentro.'] : [])] };
    }
  };

  // ── Abrir un proyecto ── Entra como canción nueva en la Librería y después se abre.
  async function read(file) {
    const first = new Uint8Array(await file.slice(0, 2).arrayBuffer()), box = first[0] === 80 && first[1] === 75, files = box ? await unzip(file) : null, raw = box ? files.get('cancion.json') : file; if (!raw || raw.size > 6e7) throw new Error('formato');
    let d; try { d = JSON.parse(await raw.text()); } catch (_) { throw new Error('formato'); } if (!box) d = { project: d.project || d, title: d.title, author: d.author }; const p = d && d.project; if (!p || typeof p !== 'object' || !p.sections || typeof p.sections !== 'object') throw new Error('formato');
    let lost = 0; for (const a of Array.isArray(d.audio) ? d.audio : []) { const b = files && files.get(String(a.file)); if (typeof a.id !== 'string' || !/^[\w.-]{1,160}$/.test(a.id) || !b || !await T().keepAudio(a.id, new Blob([b], { type: /^audio\/[\w.+;= -]+$/.test(a.type) ? a.type : 'audio/wav' }))) lost++; }
    return { ...await root.Studio936Library.addFromFile({ title: d.title || p.title, author: d.author || p.author, genre: p.style, project: p }), lost };
  }
  function openFile() {
    const i = document.createElement('input'); i.type = 'file'; i.style.display = 'none'; i.onchange = async () => {
      const f = i.files[0]; i.remove(); if (!f) return; open(); const me = D; me.busy = 'Abriendo «' + f.name + '»'; draw();
      try { const r = await read(f); if (r.lost) me.done = { title: 'Quedó en la Librería', notes: ['«' + r.title + '» está guardada, pero ' + (r.lost === 1 ? 'una grabación no se pudo guardar' : r.lost + ' grabaciones no se pudieron guardar') + ' en este equipo. Puede que falte espacio.'] }; else { me.busy = null; close(); root.Studio936Library.openComposition(r.id); return; } }
      catch (e) { console.warn('[Exportar]', e); me.bad = e.message === 'formato' ? 'Ese archivo no es un proyecto de Studio 936. Los proyectos terminan en «.s936».' : 'No pude abrir el archivo. No cambié nada.'; }
      me.busy = null; draw();
    }; document.body.append(i); i.click();
  }

  // ── Ventana ──
  const el = (tag, cls, t) => { const e = document.createElement(tag); if (cls) e.className = cls; if (t != null) e.textContent = t; return e; };
  const button = (t, fn, cls) => { const b = el('button', cls || '', t); b.type = 'button'; b.onclick = fn; return b; };
  const svg = (d) => '<svg viewBox="0 0 32 32" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const KINDS = [
    ['cancion', 'La canción completa', 'Un audio WAV, listo para oír o mandar.', svg('<path d="M4 16h2M9 11v10M13 6v20M17 10v12M21 4v24M25 12v8M28 15.500v1"/>')],
    ['canales', 'Cada canal por separado', 'Un WAV por músico y por grabación, para mezclar en otro programa.', svg('<path d="M4 8h24M4 16h24M4 24h24"/><rect x="8" y="5" width="7" height="6" rx="2" fill="currentColor"/><rect x="18" y="13" width="7" height="6" rx="2" fill="currentColor"/><rect x="11" y="21" width="7" height="6" rx="2" fill="currentColor"/>')],
    ['midi', 'El MIDI', 'Las notas de todos los músicos, la melodía con su letra y las partes.', svg('<rect x="4" y="7" width="24" height="18" rx="3"/><path d="M10 7v11M16 7v11M22 7v11M10 18v7M16 18v7M22 18v7"/><path d="M8.500 8h3v9h-3zM14.500 8h3v9h-3zM20.500 8h3v9h-3z" fill="currentColor"/>')],
    ['hoja', 'La hoja para imprimir', 'La letra con sus acordes, o la partitura de la melodía. En papel o PDF.', svg('<path d="M8 4h12l5 5v19H8zM20 4v5h5M12 15h9M12 19h9M12 23h5"/>')],
    ['registrar', 'Registrar la canción', 'La partitura, la letra y la grabación, listas para el registro de autor en Colombia.', svg('<path d="M7 4h11l5 5v6M18 4v5h5M7 4v20h8M11 13h7M11 17h4"/><circle cx="21" cy="20" r="4"/><path d="M19 23.500V28l2-1.200 2 1.200v-4.500"/>')],
    ['proyecto', 'El proyecto en un archivo', 'Todo adentro, con tus grabaciones. Se vuelve a abrir en Studio 936.', svg('<path d="M4 10l12-6 12 6v12l-12 6-12-6zM4 10l12 6 12-6M16 16v12"/>')]
  ];
  let D = null; // { box, busy, at, what, job, done, bad, url }
  function styles() {
    if (document.getElementById('s936ex-css')) return; const s = el('style'); s.id = 's936ex-css'; s.textContent = `
.s936ex{width:min(620px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);margin:auto;padding:0;border:1px solid rgba(255,255,255,.14);border-radius:18px;background:#0e1416;color:#e8f4f2;font:500 15px/1.4 Inter,system-ui,sans-serif}
.s936ex::backdrop{background:rgba(0,0,0,.6)}
.s936ex-in,.s936ex-list,.s936ex-notes{display:flex;flex-direction:column}
.s936ex-in{gap:16px;padding:20px}
.s936ex-top{display:flex;align-items:center;gap:12px}
.s936ex-top>div{display:flex;flex-direction:column;flex:1;min-width:0}
.s936ex h2{margin:0;font-size:20px;line-height:1.2;color:#fff;overflow-wrap:anywhere}
.s936ex p{margin:0;color:#a9bcb8}
.s936ex button{font:inherit;color:#e8f4f2;background:#182023;border:1px solid rgba(255,255,255,.14);border-radius:10px;min-height:42px;padding:0 14px;cursor:pointer}
.s936ex button:hover{background:#212b2f}
.s936ex button:focus-visible,.s936ex audio:focus-visible{outline:2px solid #26e8e0;outline-offset:2px}
.s936ex button.pri{background:#26e8e0;border-color:#26e8e0;color:#04211f;font-weight:700}
.s936ex button.pri:hover{background:#74f5ef}
.s936ex-list{gap:10px}
.s936ex-list>button{display:flex;align-items:center;gap:16px;width:100%;padding:14px 16px;border-radius:14px;text-align:left;background:linear-gradient(180deg,#1b2528,#141c1f)}
.s936ex-list>button:hover{border-color:#26e8e0;background:linear-gradient(180deg,#1d3336,#152427)}
.s936ex-list>button>svg{flex:none;color:#26e8e0}
.s936ex-list>button>span{display:flex;flex-direction:column;flex:1;min-width:0}
.s936ex-list b{font-size:16px;color:#fff}
.s936ex-list span span{font-weight:500;color:#a9bcb8}
.s936ex-bar{display:flex;height:10px;border-radius:9px;background:#05090a;box-shadow:inset 0 1px 3px #000;overflow:hidden}
.s936ex-bar>i{flex:none;width:0;border-radius:9px;background:linear-gradient(90deg,#0b8f8a,#26e8e0);transition:width .25s}
.s936ex-notes{gap:6px;padding:12px 14px;border-radius:12px;background:#151d20}
.s936ex-notes p{color:#cfe0dc}
.s936ex-notes.is-bad p{color:#ffb4a8}
.s936ex-credit{display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;background:#152c2e;box-shadow:inset 0 0 0 1px rgba(38,232,224,.35)}
.s936ex-credit>div{display:flex;flex-direction:column;flex:1 1 300px;gap:4px;min-width:0}
.s936ex-credit b{color:#fff}.s936ex-credit p{color:#cfe0dc;overflow-wrap:anywhere;user-select:text}
.s936ex audio{width:100%;height:44px;color-scheme:dark}
.s936ex-end{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:10px}
.s936ex-end>.is-left{margin-right:auto}`; document.head.append(s);
  }
  function open() {
    if (D || !T() || !chart()?.songExport) return; styles(); chart().stopChartRhythmConsole?.({}); bridge()?.stopPlayback?.();
    const box = el('dialog', 's936ex'); box.setAttribute('aria-label', 'Exportar'); D = { box }; box.addEventListener('cancel', (e) => { e.preventDefault(); if (D.job) cancel(); else close(); });
    box.addEventListener('close', () => { clean(D); D = null; box.remove(); }); box.addEventListener('keydown', (e) => e.stopPropagation()); // que las teclas no toquen la canción
    document.body.append(box); draw(); box.showModal();
  }
  const clean = (d) => { if (d && d.url) URL.revokeObjectURL(d.url); if (d) d.url = null; };
  function close() { if (D && !D.busy) D.box.close(); }
  function cancel() { const j = D && D.job; if (j) { j.off = true; j.stop?.(); } }
  async function make(kind) {
    const me = D, job = me.job = {}; me.what = KINDS.find((k) => k[0] === kind)[1]; me.busy = 'Preparando los sonidos'; me.at = 0; me.bad = null; draw(); await wait(40);
    const tell = (f, name) => { me.at = f; me.busy = name || 'Armando el archivo'; if (me.bar) { me.bar.style.width = Math.round(f * 100) + '%'; me.bar.parentNode.setAttribute('aria-valuenow', Math.round(f * 100)); me.say.textContent = me.busy + (f ? ' · ' + Math.round(f * 100) + ' %' : ''); } };
    try { const r = await MAKE[kind](plan(), job, tell); if (job.off) throw new Error('cancelado'); me.done = r; me.url = URL.createObjectURL(r.blob); }
    catch (e) { if (e.message !== 'cancelado') { console.warn('[Exportar]', e); me.bad = { vacia: 'La canción todavía no tiene acordes ni partes para exportar.', muda: 'No hay nada sonando: revisa que no esté todo apagado en la mezcla.', grande: 'Son demasiados canales para un solo archivo. Apaga algunos y saca el resto después.' }[e.message] || 'No se pudo armar el archivo. Puede que falte memoria en este equipo: cierra otras pestañas y prueba otra vez.'; } }
    me.busy = me.job = me.bar = null; draw();
  }
  const size = (n) => (n > 1048576 ? (n / 1048576).toFixed(n > 1e7 ? 0 : 1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  function save(r) { const a = el('a'); a.href = D.url; a.download = r.name; document.body.append(a); a.click(); a.remove(); }
  function draw() {
    if (!D) return; const inn = el('div', 's936ex-in'), top = el('div', 's936ex-top'), head = el('div'), end = el('div', 's936ex-end'), r = D.done, note = (list, bad) => { const n = el('div', 's936ex-notes' + (bad ? ' is-bad' : '')); if (bad) n.setAttribute('role', 'alert'); list.forEach((t) => n.append(el('p', '', t))); inn.append(n); };
    head.append(el('h2', '', r ? r.title || 'Listo' : D.busy ? D.what || 'Abrir un proyecto' : 'Exportar')); top.append(head); inn.append(top);
    if (D.busy) {
      D.say = el('p', '', D.busy); D.say.setAttribute('role', 'status'); inn.append(D.say);
      if (D.job) { const bar = el('div', 's936ex-bar'); D.bar = el('i'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', 'Avance'); bar.setAttribute('aria-valuemin', 0); bar.setAttribute('aria-valuemax', 100); bar.setAttribute('aria-valuenow', 0); bar.append(D.bar); inn.append(bar); end.append(button('Cancelar', cancel)); inn.append(end); }
    } else if (r) {
      if (r.blob) head.append(el('p', '', r.name + ' · ' + size(r.blob.size))); if (r.listen) { const a = el('audio'); a.controls = true; a.src = D.url; a.setAttribute('aria-label', 'Oír ' + r.name); inn.append(a); } if (r.notes.length) note(r.notes);
      if (r.credits?.length) { const c = el('div', 's936ex-credit'), w = el('div'), b = button('Copiar', async () => { try { await navigator.clipboard.writeText(r.credits.join('\n')); b.textContent = 'Copiado'; } catch (_) { getSelection().selectAllChildren(w); b.textContent = 'Cópialo a mano'; } }); w.append(el('b', '', 'Si la publicas, pon esto en los créditos'), ...r.credits.map((t) => el('p', '', t))); c.append(w, b); inn.append(c); }
      if (r.blob) {
        const back = button('Exportar otra cosa', () => { clean(D); D.done = null; draw(); }, 'is-left'); end.append(back); let file = null; try { file = new File([r.blob], r.name, { type: r.blob.type }); } catch (_) {}
        if (file && navigator.canShare?.({ files: [file] })) end.append(button('Compartir', () => navigator.share({ files: [file], title: r.name }).catch(() => {}))); end.append(button('Guardar archivo', () => save(r), 'pri'));
      } else end.append(button('Cerrar', close, 'pri')); inn.append(end);
    } else {
      head.append(el('p', '', (bridge()?.getTitle?.() || 'Tu canción') + ' · suena igual que en tu mezcla; lo que tengas apagado no sale.')); if (D.bad) note([D.bad], true);
      const list = el('div', 's936ex-list'); KINDS.forEach(([k, t, d, icon]) => { const b = button('', () => { const to = { hoja: 'Studio936Hoja', registrar: 'Studio936Registrar' }[k]; if (!to) return make(k); D.box.close(); setTimeout(() => root[to]?.open(), 0); }); b.innerHTML = icon; const w = el('span'); w.append(el('b', '', t), el('span', '', d)); b.append(w); list.append(b); }); inn.append(list);
      end.append(button('Abrir un proyecto', () => { D.box.close(); setTimeout(openFile, 0); }, 'is-left')); inn.append(end);
    }
    if (!D.busy) { const x = button('✕', close); x.setAttribute('aria-label', 'Cerrar'); top.append(x); } D.box.replaceChildren(inn);
  }
  root.Studio936Exportar = { render, ready, open, openFile, read, make: async (kind, tell) => MAKE[kind](plan(), {}, tell || (() => {})), plan, piece, stems, channels, invite, crew, choices, styles: STYLES, passOf, wav, zip, fileName, creditLines, owes: () => owes(plan()) };
})(typeof window !== 'undefined' ? window : globalThis);
