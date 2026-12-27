// Cántalo — la pantalla: canales, grabación, arreglo e ideas.
{
  const D = CantaloDetector, M = CantaloMotor, V = CantaloVisual, I = M.INST, $ = (i) => document.getElementById(i),
    // Dentro del estudio: la canción actual, prestada por js/suite-pro-cantalo.js. Cada canción guarda sus canales.
    HOME = (() => { try { return /[?&]estudio=1/.test(location.search) && parent !== window ? parent.Studio936Cantalo || null : null; } catch (_) { return null; } })(), REC_MAX = 60, PRE = 0.15;
  let song = HOME ? HOME.song() : null, STORE = 'studio936.cantalo.v1' + (song ? ':' + song.title : ''), vozBefore = null;
  const ICON = {
    saxo: '<path d="M8 8c1-3 5-4 8-2 2 1 2 3 2 5l-1 14c0 6 3 10 8 10s8-4 8-9v-6"/><path d="M29 20c1-2 2-3 2-5h6c0 2-1 4-4 5zM17.500 14h4M17.200 19h4M17 24h4M24 29l3 3"/>',
    violin: '<path d="M20 3v13M17 4h6M20 16c-5 0-6 3-5 6 0 2-3 3-3 7 0 5 4 7 8 7s8-2 8-7c0-4-3-5-3-7 1-3 0-6-5-6zM16 26v4M24 26v4M20 22v9"/>',
    electrica: '<path d="M33 4 22 16M30 3l6 5M22 16c-3-4-8-3-7 1 0 3-8 2-10 8-1 6 4 11 10 10 6-2 5-9 8-10 4 1 6-4 2-7zM13 24l5 5"/>',
    acustica: '<path d="M34 3 23 15M31 3l5 4M25 14c-4-3-9-1-9 2 0 3-9 2-11 8-1 7 4 12 11 11 6-2 5-10 8-11 4 0 5-6 1-10zM15 23a3 3 0 1 0 1 5M9 27l4 4"/>',
    bajo: '<path d="M35 3 20 18M31 2l6 5M29 7h4M20 18c-3-5-9-4-7 1 0 3-7 2-8 8-1 5 4 9 9 8 5-1 5-6 8-8 4 1 6-4 3-7M12 23l6 6"/>',
    rhodes: '<path d="M4 12h32v16H4zM12 12v16M20 12v16M28 12v16M9 12v8M15 12v8M25 12v8M31 12v8"/>',
    sinte: '<path d="M3 20h4l4-10 6 20 6-20 6 20 4-10h4"/>',
    piano: '<path d="M4 8h32v24H4zM12 20v12M20 20v12M28 20v12M10 8v12h4V8M18 8v12h4V8M26 8v12h4V8"/>',
    colchon: '<path d="M4 15c5-7 11-7 16 0s11 7 16 0M4 22c5-7 11-7 16 0s11 7 16 0M4 29c5-7 11-7 16 0s11 7 16 0"/>'
  };
  const IDEAS = { normal: 'Tal cual', suave: 'Suave y ligado', cortado: 'Cortado', segunda: 'Con segunda voz', octava: 'Con octava', eco: 'Con eco' };
  // Frase de ejemplo original, para oír y ver algo desde el primer momento.
  const SAMPLE = [[0, .5, 62], [.5, .5, 65], [1, .5, 67], [1.5, 1, 69], [2.75, .25, 67], [3, .75, 65], [4, .5, 67], [4.5, .5, 65], [5, .5, 62], [5.5, 1.5, 60], [7.5, .5, 60], [8, .5, 62], [8.5, .5, 65], [9, .5, 67], [9.5, .75, 72], [10.25, .75, 69], [11, .5, 67], [11.5, .5, 65], [12, 3, 62]];
  const clone = (x) => JSON.parse(JSON.stringify(x)), round = (v) => Math.round(v * 1000) / 1000;
  let uid = 1, S = null, view = 'staff', src = 'boca', sel = -1, undo = [], takes = new Map(), playing = null, rec = null, live = null, dev = '', from = 0, sampleFn = null, midi = null, held = new Map(), pedal = false, ringing = [], busy = false, dirty = true;

  const blank = (inst) => ({ id: 't' + uid++, inst, vol: 85, mute: false, solo: false, raw: null, amount: 70, split: 50, oct: 0, idea: 'normal', tone: { brillo: 50, ataque: 20, mueve: 35 }, sound: 'inst', take: null, notes: [], fix: '' });
  function demo() {
    const t = blank('saxo'); t.demo = true;
    t.raw = { bpm: 96, poly: false, frameTime: .01, trace: [], src: 'boca', notes: SAMPLE.map(([b, d, m], i) => ({ start: b * .625 + Math.sin(i * 2.3) * .018, dur: d * .625 * .93, pitch: m + Math.sin(i * 1.7) * .22, vel: .62 + .3 * Math.abs(Math.sin(i * .9)), bend: Array.from({ length: 20 }, (_, k) => k < 4 ? -.5 + k * .125 : d > .9 ? .22 * Math.sin(k * 1.9) * k / 20 : 0), force: Array.from({ length: 20 }, (_, k) => 1 - .3 * k / 20) })) };
    t.raw.notes.forEach((q) => { const n = Math.round(q.dur / .01), a = Math.round(q.start / .01); for (let k = 0; k < n; k++) t.raw.trace[a + k] = round(q.pitch + q.bend[Math.floor(k / n * 20)]); });
    t.raw.trace = Array.from(t.raw.trace, (v) => v || 0); return t;
  }
  function restore() {
  try { const o = JSON.parse(localStorage.getItem(STORE)); if (o && o.tracks && o.tracks.every((t) => I[t.inst])) { S = o; uid = 1 + Math.max(...o.tracks.map((t) => +t.id.slice(1))); view = o.view || view; src = o.src || src; S.tracks.forEach((t) => { t.sound = 'inst'; t.take = null; t.tone = t.tone || { brillo: 50, ataque: 20, mueve: 35 }; }); } } catch (_) {}
  }
  restore(); const fresh = !S; if (!S) S = { bpm: 96, key: 'auto', found: null, cur: 0, tracks: [demo()] };
  const T = () => S.tracks[S.cur], C = () => I[T().inst];
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ ...S, view, src })); } catch (_) {} };
  const say = (t) => { $('say').textContent = t; };
  const key = () => S.key === 'auto' ? S.found : S.key === 'libre' ? null : { root: +S.key.split('.')[0], minor: S.key.endsWith('m') };
  const len = () => Math.max(4, ...S.tracks.map((t) => Math.ceil(Math.max(0, ...t.notes.map((q) => q.beat + q.dur)) / 4 - .02) * 4));
  const mark = () => { undo.push(clone({ S, sel })); if (undo.length > 40) undo.shift(); };

  function findKey() { const all = S.tracks.flatMap((t) => t.raw ? t.raw.notes : []); S.found = all.length >= 4 ? D.detectKey(all) : null; if (S.found) S.found = { root: S.found.root, minor: S.found.minor }; }
  // Rehace las notas del canal desde lo que se cantó: ajuste, octava e idea.
  function build(t) {
    if (!t.raw) { t.notes = []; t.fix = ''; return; }
    const k = key(), r = t.raw, a = t.amount / 100;
    const out = D.arrange(r.notes, { bpm: r.bpm, grid: .25, amount: a, key: k, poly: r.poly });
    let tone = 0, time = 0;
    out.forEach((q, i) => { const o = r.notes[i]; if (Math.abs(o.pitch - q.midi) * a > .12) tone++; if (Math.abs(q.beat - o.start * r.bpm / 60) * 60 / r.bpm > .025) time++; });
    t.fix = !out.length ? '' : tone + time === 0 ? 'No tuve que corregir nada: quedó como lo hiciste.' : 'Te corregí la afinación en ' + tone + ' y el tiempo en ' + time + ' de ' + out.length + ' notas. La línea blanca es lo que cantaste.';
    out.forEach((q) => { q.midi += t.oct; });
    t.notes = idea(out, t.idea, k).map((q) => ({ ...q, beat: round(q.beat), dur: round(q.dur), cents: Math.round(q.cents || 0) }));
  }
  function idea(n, id, k) {
    const cp = (q, o) => ({ ...q, ...o });
    if (id === 'suave') return n.map((q, i) => cp(q, { vel: q.vel * .66, dur: n[i + 1] && n[i + 1].beat - q.beat - q.dur < 1 ? Math.max(q.dur, n[i + 1].beat - q.beat) : q.dur + .25 }));
    if (id === 'cortado') return n.map((q) => cp(q, { dur: Math.max(.12, Math.min(.3, q.dur * .5)), vel: Math.min(1, q.vel * 1.15) }));
    if (id === 'octava') return n.flatMap((q) => [q, cp(q, { midi: q.midi + 12, vel: q.vel * .6 })]);
    if (id === 'eco') return n.concat(n.map((q) => cp(q, { beat: q.beat + .75, vel: q.vel * .42 })), n.map((q) => cp(q, { beat: q.beat + 1.5, vel: q.vel * .2 }))).sort((a, b) => a.beat - b.beat);
    if (id === 'segunda') { const kk = k || { root: 0, minor: false }, sc = (kk.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((v) => (v + kk.root) % 12); return n.flatMap((q) => { let m = q.midi, c = 0; while (c < 2 && m < q.midi + 5) { m++; if (sc.includes(m % 12)) c++; } return [q, cp(q, { midi: m, vel: q.vel * .66 })]; }); }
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
      if (t.sound === 'real' && tk && t.raw.bpm === S.bpm) { M.take(tk.buf, ch, t0, tk.pre); return; }
      const bank = await M.load(t.inst), ns = t.notes, lv = 1 - t.amount / 100 * .55;
      ns.forEach((q, i) => { const p = ns[i - 1]; M.note(bank, t.inst, ch, q, t0 + q.beat * spb, q.dur * spb, lv, !!p && q.beat - p.beat - p.dur < .06 && p.midi !== q.midi && q.beat > p.beat, tone(t)); });
    }));
  }
  async function play() {
    if (playing) { stop(); return; }
    if (rec || busy) return;
    if (!S.tracks.some((t) => t.notes.length)) { say('Todavía no hay nada que escuchar. Pulsa Grabar y cántalo.'); return; }
    busy = true; const c = M.context(); const p = c.resume(); $('play').textContent = 'Cargando…';
    const ok = await banks(); await p; busy = false; if (!ok) { paint(); return; }
    levels(); const run = playing = { t0: M.now() + .12, len: len() }; schedule(run.t0); paint(); loop();
  }
  function stop() { playing = null; M.silence(); from = 0; paint(); }

  // ---------- grabación ----------
  const why = (e) => e && e.name === 'NotFoundError' ? 'No encontré ningún micrófono. Conéctalo o sube un audio.' : e && e.name === 'NotAllowedError' ? 'No tengo permiso para usar el micrófono. Si acabas de permitirlo, pulsa Grabar otra vez. En la app del celular no funciona: abre el enlace en Chrome o Safari, o sube un audio.' : 'No pude abrir esa entrada de sonido. Prueba con otra o sube un audio.';
  async function devices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    const l = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId);
    $('dev').replaceChildren(new Option('Predeterminada', ''), ...l.filter((d) => d.deviceId !== 'default').map((d, i) => new Option(d.label || 'Entrada ' + (i + 1), d.deviceId))); $('dev').value = [...$('dev').options].some((o) => o.value === dev) ? dev : '';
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
    await p; if ($('phones').checked && !(await banks())) { r.input.close(); busy = false; return; }
    const spb = 60 / S.bpm; r.t0 = M.now() + .25 + 4 * spb; for (let i = 0; i < 4; i++) M.click(r.t0 - (4 - i) * spb, i === 0);
    levels(); if ($('phones').checked) { for (let i = 0; i < REC_MAX / spb; i++) M.click(r.t0 + i * spb, i % 4 === 0); schedule(r.t0, null, t); }
    rec = r; busy = false; sel = -1; from = 0; say(src === 'boca' ? 'Escucha los cuatro golpes y cántalo.' : 'Escucha los cuatro golpes y tócalo.'); paint(); loop();
  }
  function heard(r, x, end) {
    r.recent.copyWithin(0, x.length); r.recent.set(x, r.recent.length - x.length);
    if (r !== rec) return;
    const sr = M.context().sampleRate, a = end - r.input.delay - x.length / sr; if (a + x.length / sr < r.t0 - PRE) return;
    if (r.first == null) r.first = a; r.chunks.push(x); r.n += x.length;
    const l = D.live(r.recent.subarray(r.recent.length - Math.round(sr * .1)), sr); live = l;     // La voz se muestra en la octava donde va a sonar el instrumento.
    if (src === 'boca' && r.up == null && l.midi) { (r.seen = r.seen || []).push(l.midi); if (r.seen.length > 7) { const m = r.seen.sort((p, q) => p - q)[r.seen.length >> 1]; r.up = 12 * Math.round((I[r.t.inst].centro - m) / 12); r.trace.forEach((p) => { if (p[1]) p[1] += r.up; }); } }
    if (l.midi) l.midi += r.up || 0; r.trace.push([Math.max(0, (a - r.t0) * S.bpm / 60), l.midi]);
    if (M.now() - r.t0 > REC_MAX) finish();
  }
  function finish() {
    const r = rec; if (!r) return; rec = null; M.silence(); r.input.close(); live = null; $('count').hidden = true;
    if (src === 'midi') { held.forEach((o, n) => { if (o.h) o.h.stop(M.now()); if (o.at >= r.t0 - PRE) r.midi.push({ start: Math.max(0, o.at - r.t0), dur: M.now() - o.at, pitch: n, vel: o.v }); }); held.clear(); r.midi.sort((a, b) => a.start - b.start); accept(r.t, { notes: r.midi, trace: [], poly: true, src }, null); return; }
    const sr = M.context().sampleRate, x = new Float32Array(r.n); let o = 0; r.chunks.forEach((c) => { x.set(c, o); o += c.length; });
    if (x.length < sr * .3) { say('Quedó muy corto. Pulsa Grabar, espera los cuatro golpes y cántalo.'); paint(); return; }
    listen(r.t, x, sr, r.t0 - r.first);
  }
  function analyzeTake(t, tk) {
    const a = D.analyze(tk.x, tk.sr, { split: t.split / 100 }), cut = Math.round(Math.max(0, tk.pre) / a.frameTime);
    return { notes: a.notes.map((q) => ({ ...q, start: Math.max(0, q.start - tk.pre) })), trace: a.trace.slice(cut), frameTime: a.frameTime, poly: false, src: tk.src };
  }
  function listen(t, x, sr, pre, from) {
    const buf = M.context().createBuffer(1, x.length, sr); buf.getChannelData(0).set(x);
    const id = 'k' + Date.now(), tk = { x, sr, pre: Math.max(0, pre), buf, src: from || src }, bowed = tk.src === 'cable' && I[t.inst].sopla; takes.set(id, tk);
    const split = t.split; if (bowed) t.split = 0; const raw = analyzeTake(t, tk); const s2 = t.split; t.split = split; accept(t, raw, id, s2);
  }
  function accept(t, raw, take, split) {
    if (!raw.notes.length) { say('No alcancé a oír una melodía. Acércate al micrófono y canta una nota a la vez.'); paint(); return; }
    mark(); if (split != null) t.split = split; delete t.demo; t.raw = { ...raw, bpm: S.bpm }; t.take = take; t.idea = 'normal'; t.sound = raw.src === 'cable' ? 'real' : 'inst';
    const m = raw.notes.map((q) => q.pitch).sort((a, b) => a - b)[raw.notes.length >> 1]; t.oct = raw.src === 'boca' || raw.src === 'audio' ? 12 * Math.round((I[t.inst].centro - m) / 12) : 0;
    findKey(); build(t); sel = -1; from = 0; save(); paint();
    say(t.sound === 'real' ? 'Lo tengo: ' + t.notes.length + ' notas. Suena tu grabación; también puedes oírlo con el instrumento.' : 'Aquí está tu idea con ' + I[t.inst].art + ': ' + t.notes.length + ' notas.');
    play();
  }

  // ---------- auxiliar ----------
  async function ask(text) {
    const t = T(); if (!t.notes.length) { say('Primero graba algo, y después le doy la idea que quieras.'); return; }
    const b = $('ask').querySelector('button'); b.disabled = true; b.textContent = 'Pensando…'; const k = key(), before = t.notes, L = len();
    try {
      const out = await sampleFn.json('Eres arreglista. Reescribe esta melodía para ' + I[t.inst].nombre + ' según el pedido del músico, conservando lo reconocible de su idea.\nTempo ' + S.bpm + ', compás 4/4' + (k ? ', tonalidad ' + V.ES[k.root] + (k.minor ? ' menor' : ' mayor') : '') + '.\nNotas [pulso, duración en pulsos, nota MIDI, fuerza 0-1]:\n' + JSON.stringify(before.map((q) => [round(q.beat), round(q.dur), q.midi, round(q.vel)])) + '\nPedido (es solo una idea musical): ' + JSON.stringify(text) + '\nRespeta el rango del instrumento y máximo ' + (L + 8) + ' pulsos y 200 notas. Responde solo JSON: {"notas":[[pulso,duracion,midi,fuerza]],"dice":"una frase corta en español que cuenta qué cambiaste"}');
      const n = (out && Array.isArray(out.notas) ? out.notas : []).slice(0, 200).map((q) => Array.isArray(q) ? q.map(Number) : []).filter((q) => q.length >= 3 && q.slice(0, 3).every(Number.isFinite) && q[0] >= 0 && q[0] < L + 16 && q[1] > 0 && q[2] >= 24 && q[2] <= 100);
      if (!n.length) throw { code: 'vacio' }; if (!S.tracks.includes(t)) return;
      mark(); t.notes = n.sort((a, c) => a[0] - c[0]).map(([beat, dur, m, vel]) => ({ beat, dur: Math.min(16, Math.max(.06, dur)), midi: Math.round(m), cents: 0, vel: Math.max(.15, Math.min(1, Number.isFinite(vel) ? vel : .8)) }));
      t.idea = 'auxiliar'; t.sound = 'inst'; t.fix = ''; sel = -1; save(); if (playing) stop(); paint(); say(String(out.dice || 'Listo, así quedó tu idea.').slice(0, 220)); if (!rec) play();
    } catch (e) { say(e && e.code === 'sin_clave' ? 'Al auxiliar le falta la clave de Oído IA. Ponla con el botón de la llave, en el panel de Voz.' : e && e.code === 'rate_limited' ? 'El auxiliar está ocupado. Espera un momento y vuelve a pedirlo.' : 'El auxiliar no pudo hacerlo esta vez. Tu melodía sigue igual.'); }
    b.disabled = false; b.textContent = 'Hacerlo';
  }

  // ---------- pantalla ----------
  function paint() {
    dirty = true; const t = T(), c = C(); if (HOME && $('slane').options.length && !busy) { if (paint.t !== t.id + t.inst) { paint.t = t.id + t.inst; $('slane').value = laneOf(t); } lane(); } document.documentElement.style.setProperty('--c', c.color);
    $('insts').innerHTML = Object.entries(I).map(([id, i]) => `<button type="button" data-i="${id}" style="--k:${i.color}" class="${id === t.inst ? 'on' : ''}" aria-pressed="${id === t.inst}"><svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[id]}</svg>${i.nombre}</button>`).join('');
    const press = (q, k, v) => document.querySelectorAll(q).forEach((b) => { const on = b.dataset[k] === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    press('#views button', 'v', view); press('.from button', 's', src); press('#sound button', 'o', t.sound);
    $('tone').hidden = !c.sinte; ['brillo', 'ataque', 'mueve'].forEach((k) => { $(k).value = t.tone[k]; });
    $('devbox').hidden = src !== 'cable'; $('sound').hidden = !takes.has(t.take); $('stage').classList.toggle('live', !!rec);
    $('rec').classList.toggle('on', !!rec); $('rec').querySelector('span').textContent = rec ? 'Terminar' : 'Grabar'; $('play').textContent = playing ? 'Parar' : 'Escuchar'; $('play').disabled = !!rec;
    $('bpm').value = S.bpm; $('key').value = S.key; const f = S.found; $('key').options[0].textContent = 'Automática' + (f ? ': ' + (V.flats(f) ? V.ESb : V.ES)[f.root] + (f.minor ? ' menor' : ' mayor') : '');
    $('amount').value = t.amount; $('split').value = t.split; $('split').disabled = !takes.has(t.take); $('fix').textContent = t.fix;
    ['amount', 'odown', 'oup'].forEach((i) => { $(i).disabled = !t.raw; });
    $('ideas').innerHTML = Object.entries(IDEAS).map(([id, n]) => `<button type="button" data-d="${id}" class="${id === t.idea ? 'on' : ''}" aria-pressed="${id === t.idea}" ${t.raw ? '' : 'disabled'}>${n}</button>`).join('');
    $('edit').querySelectorAll('[data-e]').forEach((b) => { b.disabled = !t.notes[sel]; }); $('undo').disabled = !undo.length;
    document.querySelectorAll('#insts button,#add').forEach((b) => { b.disabled = !!rec; });
    $('tracks').innerHTML = S.tracks.map((k, i) => `<div class="tr ${i === S.cur ? 'sel' : ''}" style="--c:${I[k.inst].color}" data-n="${i}"><button type="button" class="nm" data-a="sel">${I[k.inst].nombre}${k.demo ? ' (ejemplo)' : ''}</button><canvas aria-hidden="true"></canvas><button type="button" class="sq ${k.mute ? 'on' : ''}" data-a="mute" aria-pressed="${k.mute}" aria-label="Silenciar ${I[k.inst].nombre}">M</button><button type="button" class="sq ${k.solo ? 'on' : ''}" data-a="solo" aria-pressed="${k.solo}" aria-label="Solo ${I[k.inst].nombre}">S</button><input type="range" id="vol-${k.id}" min="0" max="100" value="${k.vol}" aria-label="Volumen ${I[k.inst].nombre}"><button type="button" data-a="del" ${rec ? 'disabled' : ''} aria-label="Quitar canal ${I[k.inst].nombre}">Quitar</button></div>`).join('');
    const L = len(); document.querySelectorAll('.tr canvas').forEach((cv, i) => V.mini(cv, S.tracks[i].notes, I[S.tracks[i].inst].color, L));
    draw();
  }
  let hits = [];
  function draw() {
    const cv = $('cv'), t = T(), spb = 60 / S.bpm; if (!cv.clientWidth) return; let pos = null;
    if (playing) { pos = (M.now() - playing.t0) / spb; }
    if (rec) { pos = (M.now() - rec.t0) / spb; const n = Math.ceil(-pos); $('count').hidden = pos >= 0; if (pos < 0) $('count').textContent = n > 4 ? '' : 5 - n; }
    const span = cv.clientWidth < 640 ? 8 : Math.max(8, Math.min(16, len()));
    if (pos != null && pos >= 0) from = Math.floor(pos / span) * span;
    const conv = t.raw ? t.raw.bpm / 60 * (t.raw.frameTime || .01) : 0, shown = t.idea !== 'auxiliar' && t.raw;
    if (shown && (!t._tr || t._k !== t.oct + '|' + t.raw.trace.length + '|' + t.take)) { Object.defineProperty(t, '_tr', { value: t.raw.trace.filter((_, i) => i % 2 === 0).map((v, i) => [i * 2 * conv, v ? v + t.oct : 0]), configurable: true, enumerable: false }); Object.defineProperty(t, '_k', { value: t.oct + '|' + t.raw.trace.length + '|' + t.take, configurable: true, enumerable: false }); }
    const an = M.analyser(); let wave = null; if (view === 'scene' && an) { wave = new Float32Array(an.fftSize); an.getFloatTimeDomainData(wave); if (rec && live) { const r = rec.recent; for (let i = 0; i < wave.length; i++) wave[i] = r[r.length - 1024 + i] * 2; } }
    const o = { inst: C(), key: key(), notes: rec ? [] : t.notes, trace: rec ? rec.trace : shown ? t._tr : [], from, span, pos: pos != null && pos >= 0 ? pos : null, rec: !!rec, sel, liveMidi: live && live.midi, level: live ? live.level : 0, wave, tracks: S.tracks.filter((k) => !rec || k !== t).map((k) => ({ id: k.id, color: I[k.inst].color, notes: k.notes })) };
    V[view](cv, o); hits = o.hits;
    const q = live && live.midi ? { midi: live.midi } : pos != null && !rec ? t.notes.find((k) => pos >= k.beat && pos < k.beat + k.dur) : t.notes[sel];
    $('tune').hidden = !(rec && live && live.midi);
    if (q) { $('nname').textContent = V.name(q.midi, o.key); const d = q.midi - Math.round(q.midi); $('tune').firstElementChild.style.left = 50 + d * 90 + '%'; $('nsub').textContent = rec ? (Math.abs(d) < .15 ? 'Afinado' : d > 0 ? 'Un poco alto' : 'Un poco bajo') : C().nombre; }
    else if (rec) { $('nname').textContent = pos < 0 ? 'Prepárate' : '···'; $('nsub').textContent = 'Te escucho'; }
    else if (!playing) { $('nname').textContent = C().nombre; $('nsub').textContent = t.notes.length ? t.notes.length + ' notas' : 'Canal vacío'; }
    if (playing && pos >= playing.len) { if ($('loop').checked) { playing.t0 += playing.len * spb; playing.len = len(); schedule(playing.t0); } else if (pos > playing.len + .5) stop(); }
  }
  let raf = 0; function loop() { if (raf) return; const f = () => { raf = 0; draw(); if (playing || rec || held.size || (view === 'scene' && V.busy())) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
  function change(fn, re) { mark(); fn(T()); if (re !== false) build(T()); save(); if (playing) stop(); paint(); }
  function edit(e) {
    const q = T().notes[sel]; if (!q) return; mark(); const t = T(), n = t.notes;
    if (e === 'up') q.midi++; if (e === 'down') q.midi--; if (e === 'up' || e === 'down') q.cents = 0; if (e === 'long') q.dur += .25; if (e === 'short') q.dur = Math.max(.125, q.dur - .25);
    if (e === 'del') { n.splice(sel, 1); sel = Math.min(sel, n.length - 1); } t.sound = 'inst'; save(); paint();
    const s = n[sel]; if (s && !playing && !rec && e !== 'del') hear(t, s);
  }
  async function hear(t, q) { try { M.context().resume(); const b = await M.load(t.inst); levels(); M.note(b, t.inst, M.channel(t.id), q, M.now() + .01, Math.min(1, q.dur * 60 / S.bpm), 0, false, tone(t)); } catch (_) {} }

  $('key').replaceChildren(new Option('Automática', 'auto'), new Option('Libre, sin ajustar a escala', 'libre'), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].flatMap((r) => [new Option(V.ES[r] + ' mayor', r + '.M'), new Option(V.ES[r] + ' menor', r + '.m')]));
  $('insts').onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b || rec) return; const id = b.dataset.i; const was = playing; change((t) => { t.inst = id; t.sound = 'inst'; if (t.raw && (t.raw.src === 'boca' || t.raw.src === 'audio')) { const m = t.raw.notes.map((q) => q.pitch).sort((a, c) => a - c)[t.raw.notes.length >> 1]; t.oct = 12 * Math.round((I[id].centro - m) / 12); } }); say(T().notes.length ? 'Tu misma idea, ahora con ' + I[id].art + '.' : 'Listo, ' + I[id].art + '. ' + (src === 'boca' ? 'Cántalo.' : 'Tócalo.')); if (was) play(); };
  $('views').onclick = (e) => { const v = e.target.dataset.v; if (v) { view = v; save(); paint(); loop(); } };
  document.querySelector('.from').onclick = (e) => { const v = e.target.dataset.s; if (!v || rec) return; src = v; save(); paint(); say({ boca: 'Con la boca: canta «pa, para, pa» cerca del micrófono, una nota a la vez.', cable: 'Conecta la guitarra o el Flow 8, elige la entrada y toca una nota a la vez.', midi: 'Buscando el teclado MIDI…' }[v]); if (v === 'midi') midiOn(); if (v === 'cable') devices(); };
  $('dev').onchange = (e) => { dev = e.target.value; };
  $('rec').onclick = record; $('play').onclick = play;
  $('file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f || rec) return; if (playing) stop(); say('Escuchando tu audio…'); const c = M.context(); c.resume(); try { const b = await c.decodeAudioData(await f.arrayBuffer()), n = Math.min(b.length, b.sampleRate * REC_MAX), x = new Float32Array(n); for (let k = 0; k < b.numberOfChannels; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) x[i] += d[i] / b.numberOfChannels; } let on = 0; while (on < n && Math.abs(x[on]) < .02) on++; const st = Math.max(0, on - Math.round(b.sampleRate * .03)); listen(T(), x.slice(st), b.sampleRate, .03, 'audio'); } catch (_) { say('No pude leer ese audio. Prueba con un MP3 o un WAV.'); } };
  const tempo = (v) => { v = Math.round(v); if (!(v >= 40 && v <= 220)) { paint(); return; } S.bpm = v; save(); if (playing) stop(); paint(); };
  $('bpm').onchange = (e) => tempo(+e.target.value); $('slower').onclick = () => tempo(S.bpm - 2); $('faster').onclick = () => tempo(S.bpm + 2);
  $('key').onchange = (e) => { mark(); S.key = e.target.value; S.tracks.forEach((t) => { if (t.idea !== 'auxiliar') build(t); }); save(); if (playing) stop(); paint(); };
  $('amount').onchange = (e) => change((t) => { t.amount = +e.target.value; if (t.idea === 'auxiliar') t.idea = 'normal'; });
  $('split').onchange = (e) => change((t) => { t.split = +e.target.value; const tk = takes.get(t.take); if (tk) { const r = analyzeTake(t, tk); if (r.notes.length) t.raw = { ...r, bpm: t.raw.bpm }; } if (t.idea === 'auxiliar') t.idea = 'normal'; });
  $('tone').onchange = (e) => { const t = T(); mark(); t.tone[e.target.id] = +e.target.value; save(); if (playing) { stop(); play(); } else hear(t, t.notes[Math.max(0, sel)] || { midi: C().centro, vel: .8, dur: 1.5 }); paint(); };
  const octave = (d) => change((t) => { t.oct += d; t.notes.forEach((q) => { q.midi += d; }); t.sound = 'inst'; }, false); $('odown').onclick = () => octave(-12); $('oup').onclick = () => octave(12);
  $('sound').onclick = (e) => { const o = e.target.dataset.o; if (!o) return; if (o === 'real' && T().raw.bpm !== S.bpm) { say('Tu grabación está a ' + T().raw.bpm + ' de tempo. Vuelve a ese tempo para oírla.'); return; } change((t) => { t.sound = o; }, false); };
  $('ideas').onclick = (e) => { const d = e.target.dataset.d; if (!d) return; change((t) => { t.idea = d; t.sound = 'inst'; }); play(); };
  $('ask').onsubmit = (e) => { e.preventDefault(); const v = $('want').value.trim(); if (v) ask(v); };
  $('edit').onclick = (e) => { if (e.target.dataset.e) edit(e.target.dataset.e); };
  $('undo').onclick = () => { const u = undo.pop(); if (!u || rec) return; if (playing) stop(); S = u.S; sel = u.sel; save(); paint(); };
  $('add').onclick = () => { if (rec) return; mark(); const used = S.tracks.map((t) => t.inst); S.tracks.push(blank(Object.keys(I).find((k) => !used.includes(k)) || 'saxo')); S.cur = S.tracks.length - 1; sel = -1; from = 0; save(); if (playing) stop(); paint(); say('¿Qué instrumento quieres? Elígelo arriba y luego ' + (src === 'boca' ? 'cántalo.' : 'tócalo.')); $('insts').scrollIntoView({ block: 'nearest' }); };
  $('tracks').onclick = (e) => { const r = e.target.closest('.tr'), a = e.target.dataset.a; if (!r || rec) return; const i = +r.dataset.n, t = S.tracks[i]; if (e.target.type === 'range') return; if (a === 'mute' || a === 'solo') { t[a] = !t[a]; levels(); } else if (a === 'del') { mark(); if (playing) stop(); S.tracks.splice(i, 1); if (!S.tracks.length) S.tracks.push(blank('saxo')); S.cur = Math.min(S.cur > i ? S.cur - 1 : S.cur, S.tracks.length - 1); sel = -1; } else { S.cur = i; sel = -1; } save(); paint(); };
  $('tracks').oninput = (e) => { const r = e.target.closest('.tr'); S.tracks[+r.dataset.n].vol = +e.target.value; levels(); save(); };
  let drag = null; const cv = $('cv');
  cv.onpointerdown = (e) => { drag = { x: e.clientX, f: from, m: false }; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (!drag || playing || rec || view === 'scene') return; const d = e.clientX - drag.x; if (Math.abs(d) > 8) drag.m = true; if (drag.m) { const span = cv.clientWidth < 640 ? 8 : 16; from = Math.max(0, Math.min(Math.max(0, len() - span), drag.f - d / cv.clientWidth * span)); draw(); } };
  cv.onpointerup = (e) => { const g = drag; drag = null; if (!g || g.m || rec) return; const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, h = (hits || []).filter((k) => x >= k[0] && x <= k[0] + k[2] && y >= k[1] && y <= k[1] + k[3]).sort((p, q) => Math.abs(p[1] + 22 - y) - Math.abs(q[1] + 22 - y))[0]; sel = h ? h[4] : -1; paint(); if (h && !playing) hear(T(), T().notes[sel]); };
  cv.onkeydown = (e) => { const n = T().notes.length; if (!n || rec) return; const k = { ArrowUp: 'up', ArrowDown: 'down', Delete: 'del', Backspace: 'del' }[e.key]; if (k && sel >= 0) { e.preventDefault(); edit(k); } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); sel = Math.max(0, Math.min(n - 1, sel + (e.key === 'ArrowRight' ? 1 : -1))); const sp = cv.clientWidth < 640 ? 8 : 16; from = Math.floor(T().notes[sel].beat / sp) * sp; paint(); } };
  addEventListener('keydown', (e) => { if (e.code === 'Space' && !/INPUT|SELECT|BUTTON|TEXTAREA|A/.test(e.target.tagName)) { e.preventDefault(); rec ? finish() : play(); } });
  // Sin teclado MIDI a la mano: las teclas A a K del computador son las teclas blancas.
  const KEYS = 'awsedftgyhujk', kb = (e, on) => { if (src !== 'midi' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !/range|checkbox/.test(e.target.type)) return; const i = KEYS.indexOf(e.key.toLowerCase()); if (i >= 0 && e.key.length === 1) onMidi({ data: [on ? 144 : 128, (T().inst === 'bajo' ? 36 : 60) + i, on ? 96 : 0] }); };
  addEventListener('keydown', (e) => kb(e, true)); addEventListener('keyup', (e) => kb(e, false));
  // ---------- la canción del estudio ----------
  const part = () => song.sections.find((p) => p.key === $('ssec').value);
  function studio() {
    if (!HOME) return; const old = $('ssec').value; $('studio').hidden = $('back').hidden = $('to').hidden = false; $('stitle').textContent = song.title;
    $('ssec').replaceChildren(...song.sections.map((p) => new Option(p.label + ' (' + p.bars + ' compases)', p.key))); if (song.sections.some((p) => p.key === old)) $('ssec').value = old;
    if (!$('slane').options.length) $('slane').replaceChildren(...HOME.lanes().filter((l) => LANE[l.id]).map((l) => new Option(l.label, l.id)));
    hint();
  }
  function hint() {
    const p = part(); $('bring').disabled = !p || !p.notes; $('send').disabled = !p; $('send').dataset.sure = ''; $('send').textContent = 'Poner este canal en Voz';
    $('snote').textContent = p ? (p.notes ? 'Voz tiene ' + p.notes + ' notas en ' + p.label + '. No se tocan hasta que tú lo pidas.' : 'Voz está vacío en ' + p.label + '.') : 'Tu canción todavía no tiene secciones. Créalas en el Editor de Voz y vuelve.';
  }
  // Canal del estudio → instrumento de Cántalo.
  const LANE = { guitarra: 'acustica', piano: 'piano', tecladomidi: 'rhodes', setelectronico: 'sinte', saxo: 'saxo', violin: 'violin', bajo: 'bajo', otro: 'saxo' };
  const laneOf = (t) => t.lane && t.lane.id || Object.keys(LANE).find((k) => LANE[k] === t.inst) || (t.inst === 'electrica' ? 'guitarra' : 'otro');
  function lane() { const o = HOME.lanes().find((l) => l.id === $('slane').value); $('deliver').textContent = (T().lane && T().lane.take && T().lane.id === $('slane').value && T().lane.key === $('ssec').value ? 'Actualizar el canal ' : 'Poner en el canal ') + (o ? o.label : ''); $('deliver').disabled = !part() || !T().notes.length || !!T().demo; }
  // Al entrar desde un canal se abre su propia pista de Cántalo, con ese instrumento ya elegido.
  function goLane(w) {
    if (!w || !LANE[w.lane]) return; let i = S.tracks.findIndex((t) => t.lane && t.lane.id === w.lane && t.lane.key === w.key);
    if (i < 0) { const t = blank(LANE[w.lane]); t.lane = { id: w.lane, key: w.key }; S.tracks = S.tracks.filter((q) => !q.demo); S.tracks.push(t); i = S.tracks.length - 1; }
    S.cur = i; sel = -1; src = w.lane === 'tecladomidi' ? 'midi' : src === 'midi' ? 'boca' : src; if (src === 'midi') midiOn(); if (song.sections.some((p) => p.key === w.key)) $('ssec').value = w.key; $('slane').value = w.lane; hint(); save(); paint();
    say(T().notes.length ? 'Este es tu canal. Grábalo otra vez o cámbiale la idea.' : src === 'midi' ? 'Pulsa Grabar y toca tu teclado. Después lo pones en el canal.' : 'Pulsa Grabar y cántalo. Sonará con ' + C().art + ' y lo pones en el canal.');
  }
  async function deliver() {
    const t = T(), p = part(), id = $('slane').value, b = $('deliver'); if (!p || !t.notes.length || rec || busy) return; if (playing) stop();
    busy = true; b.disabled = true; b.textContent = 'Preparando…';
    try {
      const spb = 60 / S.bpm, room = p.bars * 4 * spb, ns = t.notes.filter((q) => q.beat * spb < room - .02), end = Math.min(room, Math.max(...ns.map((q) => (q.beat + q.dur) * spb)) + 1.2), lv = 1 - t.amount / 100 * .55, tk = takes.get(t.take), real = t.sound === 'real' && tk && t.raw.bpm === S.bpm;
      if (!ns.length) throw 0;
      const buf = await M.render(t.inst, end, (bank, bus) => { if (real) { M.take(tk.buf, bus, 0, tk.pre); return; } ns.forEach((q, i) => { const o = ns[i - 1]; M.note(bank, t.inst, bus, q, q.beat * spb, Math.min(q.dur * spb, room - q.beat * spb), lv, !!o && q.beat - o.beat - o.dur < .06 && o.midi !== q.midi && q.beat > o.beat, tone(t)); }); });
      const old = t.lane && t.lane.take && t.lane.id === id && t.lane.key === p.key ? t.lane.take : null, r = await HOME.deliver({ lane: id, key: p.key, audio: buf, name: real ? 'Tu grabación' : I[t.inst].nombre, replace: old });
      t.lane = { id, key: p.key, take: r.id }; save(); const cut = t.notes.length - ns.length;
      say('Listo: está en el canal ' + r.label + ', en ' + p.label + '.' + (cut ? ' Quedaron ' + cut + ' notas por fuera, porque la sección tiene ' + p.bars + ' compases.' : '') + (r.kept ? '' : ' Ojo: el audio del canal solo dura hasta que cierres la página. Inicia sesión y guarda la canción para conservarlo.'));
    } catch (_) { say('No pude ponerlo en el canal. Tu idea sigue aquí; vuelve a intentar.'); }
    busy = false; lane();
  }
  const refresh = () => { song = HOME.song(); studio(); };
  function enter() {
    const before = song.title; song = HOME.song();
    if (song.title !== before) { stop(); save(); STORE = 'studio936.cantalo.v1:' + song.title; S = null; undo = []; takes.clear(); vozBefore = null; $('unsend').hidden = true; restore(); if (!S) { S = { bpm: song.bpm, key: 'auto', found: null, cur: 0, tracks: [demo()] }; findKey(); build(T()); } sel = -1; }
    S.bpm = song.bpm; save(); studio(); paint(); goLane(HOME.want());
  }
  if (HOME) {
    $('back').onclick = () => { if (rec) finish(); stop(); HOME.close(); };
    $('ssec').onchange = hint; $('slane').onchange = lane; $('deliver').onclick = deliver;
    $('bring').onclick = () => {
      if (rec) return; const p = part(), n = HOME.voz(p.key); if (!n.length) return; if (playing) stop(); mark(); const t = T().notes.length && !T().demo ? blank(T().inst) : T(); if (t !== T()) { S.tracks.push(t); S.cur = S.tracks.length - 1; }
      delete t.demo; t.take = null; t.sound = 'inst'; t.idea = 'normal'; t.amount = 100; const spb = 60 / S.bpm;
      t.raw = { bpm: S.bpm, poly: true, trace: [], frameTime: .01, src: 'voz', notes: n.map((q) => ({ start: (q.bar * 4 + q.beat) * spb, dur: Math.max(.1, q.duration * spb * .96), pitch: q.midi, vel: .8 })).sort((a, b) => a.start - b.start) };
      const m = n.map((q) => q.midi).sort((a, b) => a - b)[n.length >> 1]; t.oct = 12 * Math.round((I[t.inst].centro - m) / 12); findKey(); build(t); sel = -1; save(); paint(); say('Aquí están las notas de Voz de ' + p.label + ', tocadas con ' + I[t.inst].art + '. Voz sigue igual.'); play();
    };
    $('send').onclick = () => {
      const p = part(), t = T(), b = $('send'); if (rec) return; if (!t.notes.length) { say('Este canal está vacío. Graba algo primero.'); return; }
      if (HOME.voz(p.key).length && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Sí, reemplazar Voz en ' + p.label; $('snote').textContent = 'Voz ya tiene notas en ' + p.label + '. Pulsa otra vez para reemplazarlas; después puedes deshacer.'; return; }
      const max = p.bars * 4, q4 = (v) => Math.round(v * 4) / 4, seen = new Set(), out = []; let cut = 0;
      t.notes.forEach((q) => { const at = q4(q.beat), id = at + ':' + q.midi; if (at >= max) { cut++; return; } if (seen.has(id)) return; seen.add(id); out.push({ bar: Math.floor(at / 4), beat: at % 4, duration: Math.min(max - at, Math.max(.25, q4(q.dur))), midi: q.midi, syllable: '' }); });
      vozBefore = { key: p.key, label: p.label, notes: clone(HOME.voz(p.key)) }; HOME.setVoz(p.key, out); $('unsend').hidden = false; refresh();
      say('Puse ' + out.length + ' notas en Voz, en ' + p.label + '.' + (cut ? ' Quedaron ' + cut + ' por fuera porque la sección tiene ' + p.bars + ' compases.' : ''));
    };
    $('unsend').onclick = () => { if (!vozBefore) return; HOME.setVoz(vozBefore.key, vozBefore.notes); say('Voz volvió a como estaba en ' + vozBefore.label + '.'); vozBefore = null; $('unsend').hidden = true; refresh(); };
    addEventListener('message', (e) => { if (e.origin !== location.origin || !e.data) return; if (e.data.cantalo === 'abrir') enter(); if (e.data.cantalo === 'cerrar' && playing) stop(); });
    S.bpm = song.bpm; studio(); sampleFn = { json: HOME.ai }; $('ask').hidden = false; goLane(HOME.want());
  }
  if (fresh) { findKey(); build(T()); }
  const ro = new ResizeObserver(() => paint()); ro.observe($('stage')); if (document.fonts) document.fonts.load('60px "Noto Music"', '𝄞♯').then(() => paint(), () => {});
  if (!(HOME && T().lane)) say(T().demo ? 'Elige un instrumento, pulsa Grabar y cántalo. Mientras tanto, escucha el ejemplo.' : '¿Seguimos? Pulsa Grabar para cantar otra idea.'); paint();
  if (window.claude && window.claude.use) window.claude.use('sample').then((f) => { if (f) { sampleFn = f; $('ask').hidden = false; } }, () => {});
}
