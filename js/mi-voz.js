// Grabar mi voz en la práctica: se conecta el micrófono, ● cuenta cuatro, y arrancan juntas la banda, la letra y la grabación.
// Al parar se puede oír con la banda, repetir o dejar en un canal de voz. Vive en la entrada (js/practica.js); el micrófono lo abre js/entrada.js,
// el sonido entra por js/bloques.js y se guarda con js/suite-pro-track-recorder.js. La nota que se canta la reconoce el detector de Cántalo.
(function (root) {
  'use strict';
  const LATE = 's936_capas_gusto_v1', MARK = 'Mi voz', IN = .45;

  // ── Lo que se puede probar sin navegador ──
  // Cuánto se aleja lo cantado de la nota escrita, en semitonos. Cantar una octava arriba o abajo también vale.
  const away = (sung, note) => { const d = sung - note; return d - 12 * Math.round(d / 12); };
  const verdict = (d) => (Math.abs(d) <= IN ? 'Afinado' : (Math.abs(d) < 1.2 ? 'Un poco ' : 'Muy ') + (d > 0 ? 'alto' : 'bajo'));
  // Los tiempos que sonaron, uno por uno, en pedazos seguidos de una misma parte. at: tiempos desde que empezó.
  function runs(marks) {
    const out = []; marks.forEach((m, n) => { const r = out[out.length - 1], pos = m.bar * 4 + m.beat; if (r && r.key === m.key && pos === r.from * 4 + r.beats) r.beats++; else out.push({ key: m.key, from: m.bar, at: n, beats: 1 }); });
    return out.map((r) => ({ ...r, bars: Math.ceil(r.beats / 4) }));
  }
  // En qué canal queda. lanes: los de voz [{ id, empty, mine, busy }]. Nunca encima de una voz que no se grabó aquí. id vacío: un canal nuevo.
  function place(lanes) {
    const own = lanes.filter((l) => l.mine), free = own.find((l) => !l.busy) || lanes.find((l) => l.empty);
    return { id: free?.id || '', old: own.filter((l) => l.busy).pop()?.id || '' };
  }
  // De cada nota escrita, cuántas veces se oyó en su sitio. Devuelve el porcentaje, o nada si casi no se cantó.
  function score(votes) { let yes = 0, all = 0; votes.forEach((v) => { yes += v.in; all += v.in + v.out; }); return all < 12 ? null : Math.round(100 * yes / all); }
  // Une los nombres: «Verso 1», «Verso 1 a Coro».
  const span = (names) => { const n = names.filter((x, i) => x !== names[i - 1]); return n.length > 1 ? n[0] + ' a ' + n[n.length - 1] : n[0] || ''; };
  if (typeof module !== 'undefined' && module.exports) { module.exports = { away, verdict, runs, place, score, span }; return; }

  const T = () => root.Studio936TrackRecorder, actx = () => root.__studio936AudioCtx, $ = (id) => document.getElementById(id);
  const read = () => { try { return JSON.parse(localStorage.getItem(LATE)) || {}; } catch (_) { return {}; } }, nudge = () => Number(read().late) || 0;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (text, name, fn, cls) => { const b = el('button', cls || 'is-b', text); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.onclick = fn; return b; };
  const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  const NOTES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'], noteName = (m) => NOTES[((Math.round(m) % 12) + 12) % 12];
  let ears = null; const detector = () => (root.CantaloDetector ? Promise.resolve() : (ears = ears || new Promise((ok, no) => { const s = el('script'); s.src = 'cantalo/detector.js?v=8'; s.onload = ok; s.onerror = () => { ears = null; no(new Error('sin detector')); }; document.head.append(s); })));

  function styles() {
    if ($('s936mv-css')) return; const s = el('style'); s.id = 's936mv-css'; s.textContent = `
.s936mv{display:flex;align-items:center;gap:14px;min-height:62px;padding:8px 14px;border-radius:15px;background:#0f191b;box-shadow:inset 0 0 0 1px rgba(255,255,255,.09);font:600 14px/1.3 Inter,system-ui,sans-serif;color:#dbe9e6}.s936mv *{box-sizing:border-box}
.s936mv.is-rec{background:#241214;box-shadow:inset 0 0 0 1.500px #ff5148}
.s936mv>*{flex:none}.s936mv button{display:flex;align-items:center;justify-content:center;gap:8px;height:44px;padding:0 15px;border:0;border-radius:11px;background:rgba(255,255,255,.075);color:#e8f4f2;font:700 14px/1 Inter,system-ui,sans-serif;white-space:nowrap;cursor:pointer}
.s936mv button:hover{background:rgba(255,255,255,.14)}.s936mv button:disabled{opacity:.45;cursor:default}.s936mv button.is-go{background:#26e8e0;color:#04211f;font-weight:800}.s936mv button.is-go:hover{background:#5ff1eb}
.s936mv button svg{flex:none;width:21px;height:21px}.s936mv-mic>span{max-width:190px;overflow:hidden;text-overflow:ellipsis;line-height:1.3}.s936mv-mic.is-on svg{color:#26e8e0}
.s936mv-bar{display:flex;align-items:center;gap:3px;width:150px;height:20px}.s936mv-bar i{flex:1;height:100%;border-radius:2px;background:rgba(255,255,255,.11)}.s936mv-bar i.on{background:#26e8e0}.s936mv-bar i.hi{background:#ffc857}.s936mv-bar i.max{background:#ff5148}
.s936mv-say{display:flex;flex:1 1 200px;align-items:center;gap:10px;min-width:0;color:#cfe0dd}.s936mv-say.is-bad{color:#ffd58a}.is-rec .s936mv-say{color:#ffd0cc;font-weight:700}.is-rec .s936mv-say::before{content:'';flex:none;width:12px;height:12px;border-radius:50%;background:#ff5148;box-shadow:0 0 10px #ff5148}
.s936mv-tone{display:flex;align-items:center;gap:12px;--c:#6f8783}.s936mv-tone.is-in{--c:#26e8e0}.s936mv-tone.is-out{--c:#ffc857}.s936mv-tone b{min-width:46px;font-size:23px;line-height:1;font-weight:800;color:#fff;text-align:right}
.s936mv-tone>span{display:flex;flex-direction:column;gap:6px;width:150px;color:var(--c);font-size:13px;line-height:1}
.s936mv-line{display:flex;align-items:center;height:8px;border-radius:9px;background:linear-gradient(90deg,rgba(255,200,87,.28) 38%,rgba(38,232,224,.6) 38% 62%,rgba(255,200,87,.28) 62%)}.s936mv-line i{flex:none;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:var(--c);box-shadow:0 0 0 2px #0b1214;transform:translateX(var(--x,75px));transition:transform .09s linear;opacity:var(--o,0)}
.s936mv canvas{width:190px;height:44px;border-radius:8px;background:rgba(38,232,224,.08)}
.s936mv-end{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px;margin-left:auto}.s936mv label{display:flex;align-items:center;gap:9px;height:44px;color:#b9cbc8;white-space:nowrap;cursor:pointer}.s936mv input[type=range]{width:88px;height:34px;margin:0;accent-color:#26e8e0;cursor:pointer}.s936mv input[type=checkbox]{width:19px;height:19px;margin:0;accent-color:#26e8e0}
.s936mv-time{display:flex;align-items:center;border-radius:11px;background:rgba(255,255,255,.045);font-size:13px;color:#b9cbc8}.s936mv-time button{width:38px;padding:0;background:none;font-size:18px}
.s936mv-pts{display:flex;flex-direction:column;gap:3px;font-size:12.500px;line-height:1;color:#a9beba}.s936mv-pts b{font-size:20px;color:#26e8e0}.s936mv button.is-tune{background:rgba(38,232,224,.16);box-shadow:inset 0 0 0 1.500px rgba(38,232,224,.6)}
.s936mv :is(button,input):focus-visible{outline:2px solid #00ffcc;outline-offset:2px}.s936-ch-sheetline{position:relative}.s936mv-ink{position:absolute;left:0;top:0;pointer-events:none}
@media (max-width:1240px){.s936mv{flex-wrap:wrap}.s936mv-end{flex:1 1 auto}}@media (max-width:760px){.s936mv{gap:10px;padding:10px}.s936mv-say{flex:1 1 100%}.s936mv-end{margin-left:0;justify-content:flex-start}.s936mv-mic{flex:1 1 auto!important}.s936mv-bar{flex:1 1 100px!important}}`; document.head.append(s);
  }

  // h: lo que sabe la entrada: { on() si está escogida la voz, beat() en segundos, plain() a su tempo y en su tono, toPlain(), start() cuenta y arranca, go() arranca ya, to(key, bar), halt(), playing(),
  //      target(t) la nota escrita en ese tiempo, now() el tiempo que suena, label(key), from() de dónde arranca, lane(id, on) si se oye un canal, changed(), sheet() }
  function create(h) {
    styles(); const box = el('div', 's936mv'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Grabar mi voz');
    let state = '', stream = null, src = null, look = null, wave = new Float32Array(4096), run = null, take = null, prev = null, done = null, note = '', bad = false, alone = false, gone = false, tuning = false, clock = 0, timer = 0, voice = null, heard = 0, trail = [], votes = new Map(), ui = {}, ending = null;
    const busy = () => state === 'abre' || state === 'cuenta' || state === 'graba' || state === 'guarda', shown = () => !gone && (h.on() || busy() || !!take || !!done);
    const tell = (t, isBad) => { note = t; bad = !!isBad; draw(); };

    // ── El micrófono ──
    function drop() { try { src?.disconnect(); } catch (_) {} stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); stream = src = look = null; }
    async function mic(ask) {
      try {
        const what = { title: '¿Por dónde entra tu voz?', go: 'Usar esta entrada' }, s = await root.Studio936Entrada[ask ? 'ask' : 'open'](what); if (!s) return false; if (gone) { s.getTracks().forEach((t) => t.stop()); return false; }
        drop(); const ctx = actx(); ctx.resume(); stream = s; src = ctx.createMediaStreamSource(s); look = ctx.createAnalyser(); look.fftSize = ctx.sampleRate > 50000 ? 8192 : 4096; wave = new Float32Array(look.fftSize); src.connect(look); heard = performance.now(); detector().catch(() => {});
        s.getAudioTracks()[0].onended = () => { if (stream !== s) return; const was = state; drop(); if (was === 'graba') h.halt(); tell('Se desconectó el micrófono.' + (was === 'graba' ? ' Quedó lo que alcanzaste a cantar.' : ''), true); }; tell(''); return true;
      } catch (e) { console.warn('[Mi voz]', e); tell('No se pudo abrir el micrófono. Dale permiso al navegador y prueba otra vez.', true); return false; }
    }

    // ── Grabar ──
    async function rec() {
      if (state === 'graba' || state === 'cuenta') return h.halt(); if (busy()) return; if (!h.plain()) { note = 'otro'; bad = true; return draw(); }
      note = ''; done = null; h.halt(); state = 'abre'; draw(); if (!stream && !(await mic(false))) { state = ''; return draw(); } if (gone || state !== 'abre') return;
      const ctx = actx(), me = { chunks: [], marks: [], t0: 0, bpmBeat: h.beat() };
      try { me.off = await root.Studio936Bloques.listen(ctx, src, (c) => me.chunks.push(c)); } catch (e) { console.warn('[Mi voz]', e); state = ''; return tell('No se pudo empezar a grabar. Prueba otra vez.', true); }
      if (gone || state !== 'abre') { me.off(); return; } if (take) { prev = take; take = null; }
      // Uno canta con lo que oye, y lo que se oye sale un poco tarde: se corre lo mismo para que caiga en su tiempo.
      me.late = Math.min(.25, (ctx.outputLatency || ctx.baseLatency || 0) + (Number(stream.getAudioTracks()[0]?.getSettings?.().latency) || 0));
      run = me; trail = []; votes = new Map(); heard = performance.now(); state = 'cuenta'; h.changed(); draw(); if (!h.start()) cancel();
    }
    function cancel() { clearTimeout(timer); run?.off?.(); run = null; if (prev && !take) { take = prev; prev = null; } state = ''; h.changed(); draw(); }
    // Cada tiempo que suena. s: el paso de la canción; end: si es el último.
    function step(s, end) {
      if (gone) return; const ctx = actx();
      if (state === 'cuenta') { run.t0 = ctx.currentTime + .03; state = 'graba'; }
      if (state === 'graba') { run.marks.push({ key: s.instance, bar: s.bar, beat: s.beat }); if (run.marks.length === 1) draw(); if (end) stopAt(); return; }
      if (!take || tuning || busy() || !h.plain()) return; const p = take.pieces.find((q) => q.key === s.instance && s.bar >= q.from && s.bar < q.from + q.bars), pos = p ? (s.bar - p.from) * 4 + s.beat : -1;
      if (voice && (!p || voice.p !== p || voice.next !== pos)) hush(); if (p && !voice) sound(p, pos); if (voice) voice.next = pos + 1; const last = take.pieces[take.pieces.length - 1]; if (alone && p === last && pos >= last.beats - 1) stopAt();
    }
    const stopAt = () => { clearTimeout(timer); timer = setTimeout(() => h.halt(), Math.max(0, h.beat() * 1000 - 20)); };
    function stop() { clearTimeout(timer); hush(); alone = false; if (state === 'graba') ending = finish(); else if (state === 'cuenta') cancel(); else if (ui.play) draw(); }
    function hush() { const v = voice; if (!v) return; voice = null; const t = actx().currentTime; v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, .006); try { v.src.stop(t + .05); } catch (_) {} }
    function sound(p, pos) {
      const ctx = actx(), b = ctx.createBuffer(1, p.x.length, ctx.sampleRate), n = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + .03; b.copyToChannel(p.x, 0); n.buffer = b; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(take.vol * .8, t + .005); n.connect(g); g.connect(root.__studio936MasterBus || ctx.destination);
      n.start(t, Math.min(b.duration, pos * take.beat)); const v = voice = { p, src: n, g, next: pos }; n.onended = () => { g.disconnect(); if (voice === v) voice = null; };
    }
    // Del micrófono a pedazos, cada uno en su parte y su compás. Se vuelve a cortar si se corre el tiempo.
    function cut(t) {
      const rate = actx().sampleRate, late = t.late + nudge() / 1000; t.pieces = runs(t.marks).map((r) => {
        const x = root.Studio936Bloques.trim(t.chunks, rate, t.t0 + r.at * t.beat + late, r.bars * 4 * t.beat), n = Math.max(0, Math.round((t.got - r.at * t.beat) * rate)), f = Math.min(n, Math.round(.02 * rate)); for (let i = Math.max(0, n - f); i < x.length; i++) x[i] *= i < n ? (n - i) / f : 0; return { ...r, x };
      }); dress(t); return t;
    }
    // Con la voz afinada (js/afinar.js): t.wet es toda la toma ya afinada; cada parte usa su pedazo y guarda en raw lo que se cantó.
    function dress(t) { if (!t.wet) { t.pieces.forEach((p) => { if (p.raw) p.x = p.raw; delete p.raw; }); return; } let at = t.off || 0; t.pieces.forEach((p) => { const raw = p.raw || p.x, x = Float32Array.from(raw); for (let i = 0; i < x.length; i++) { const v = t.wet[at + i]; if (v !== undefined) x[i] = v; } p.raw = raw; p.x = x; at += raw.length; }); }
    const secs = (n) => n / actx().sampleRate, part = (t, p) => { let at = 0; for (const q of t.pieces) { if (q === p) break; at += secs(q.x.length); } const a = Math.round(at * 100), z = a + Math.round(secs(p.x.length) * 100); return { ...t.tune, notes: t.tune.notes.map(([x, y, m, to]) => [Math.max(x, a) - a, Math.min(y, z) - a, m, to]).filter(([x, y]) => y - x > 4), clean: t.tune.clean && { ...t.tune.clean, breaths: t.tune.clean.breaths.map(([x, y, g, hand]) => [Math.max(x, a) - a, Math.min(y, z) - a, g, hand]).filter(([x, y]) => y - x > 1) } }; };
    function tuneIt(mode) {
      const t = take; if (!t || busy() || !root.Studio936Afinar) return; h.halt(); let at = 0; const size = t.pieces.reduce((n, p) => n + p.x.length, 0), raw = new Float32Array(size), clips = t.pieces.map((p) => { raw.set(p.raw || p.x, at); const c = { key: p.key, startSec: secs(at), endSec: secs(at + p.x.length), pos: p.from * 4 * t.beat }; at += p.x.length; return c; }); tuning = true;
      root.Studio936Afinar.start({ title: 'Mi voz', mode, units: [{ raw: [raw], tune: t.tune, clips }], beat: t.beat, level: () => t.vol * .8, transport: { play: (key, bar) => { h.to(key, bar); return h.go(); }, stop: () => h.halt() }, save: ([u]) => { t.wet = u.out ? u.out[0] : null; t.tune = u.out ? u.tune : null; t.off = 0; dress(t); }, after: () => { tuning = false; if (gone) return; const p = t.pieces[0]; h.to(p.key, p.from); draw(); } });
    }
    async function finish() {
      const r = run, ctx = actx(), beat = r.bpmBeat, got = Math.min(r.marks.length * beat, ctx.currentTime - r.t0 + .02); run = null; state = 'guarda'; h.changed(); draw();
      await new Promise((ok) => setTimeout(ok, (r.late + Math.max(0, nudge() / 1000) + .12) * 1000)); r.off(); state = '';
      if (got < .8) { if (prev) { take = prev; prev = null; } if (!gone) { h.changed(); tell('Quedó muy corta. Prende ● y canta otra vez.', true); } return; }
      const t = cut({ chunks: r.chunks, marks: r.marks, t0: r.t0, late: r.late, beat, got, trail, votes, vol: 1, when: Date.now() }); let top = 0; t.pieces.forEach((p) => { for (let i = 0; i < p.x.length; i += 3) top = Math.max(top, Math.abs(p.x[i])); });
      if (top < .004) { if (prev) { take = prev; prev = null; } if (!gone) { h.changed(); tell('No llegó tu voz. Revisa el micrófono o la entrada del Flow 8, y mira que la barrita se mueva cuando cantes.', true); } return; }
      t.vol = Math.max(1, Math.min(2, .5 / top)); t.name = span(t.pieces.map((p) => h.label(p.key))); t.points = score(votes); take = t; if (gone) return; const p = t.pieces[0]; h.to(p.key, p.from); h.changed(); draw();
    }

    // ── Después de cantar ──
    const lanes = () => T().lanesOfSong().filter((id) => /^voz\d*$/.test(id)).map((id) => {
      let all = 0, own = 0; h.parts().forEach((p) => (T().blockParts(p.key, 0, p.bars)[id] || []).forEach((x) => { all++; if (String(x.take.label).includes(MARK)) own++; }));
      return { id, empty: !all, mine: !!all && own === all, busy: !!take && take.pieces.some((p) => (T().blockParts(p.key, p.from, p.bars)[id] || []).length) };
    });
    const other = () => { const l = lanes().find((x) => !x.empty && !x.mine); return l ? l.id : ''; };
    function listen() { if (h.playing()) return h.halt(); const p = take.pieces[0]; h.to(p.key, p.from); alone = true; if (!h.go()) alone = false; draw(); }
    async function keep(over) {
      const t = take; if (!t || busy()) return; if (!gone) h.halt(); const at = place(lanes()), id = over && at.old ? at.old : at.id || T().nextVoice(), ctx = actx(), job = T().beginImport(); state = 'guarda'; if (!gone) draw(); let ok = true;
      try { for (const p of t.pieces) { const b = ctx.createBuffer(1, p.x.length, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, p.x[i] * t.vol)); let more; if (p.raw && t.tune) { const o = ctx.createBuffer(1, p.raw.length, ctx.sampleRate); o.copyToChannel(p.raw.map((v) => Math.max(-1, Math.min(1, v * t.vol))), 0); const original = await T().keepOriginal({ audio: o, source: 'voz', recordedAt: t.when }); if (!original) throw new Error('No se guardó'); more = { original, tune: part(t, p) }; } await job.add(id, { key: p.key, from: p.from, bars: p.bars }, b, 0, MARK, false, more); } } catch (e) { console.warn('[Mi voz]', e); ok = false; }
      job.end(); state = ''; if (!ok) { T().undoTracks(); if (gone) T().say('Tu voz no se pudo guardar: el navegador no tiene espacio.'); else tell('No se pudo guardar: el navegador no tiene espacio. Tu toma sigue aquí.', true); return; }
      take = null; const label = T().laneInfo(id).label; if (gone) return T().say('Tu voz quedó guardada en «' + label + '».'); h.lane(id, true); done = { say: 'Tu voz quedó en «' + label + '», con el resto de la canción.', back: () => { T().undoTracks(); take = t; trail = t.trail; votes = t.votes; done = null; h.changed(); draw(); } }; prev = null; note = ''; trail = []; votes = new Map(); h.changed(); draw(); ink();
    }
    function shift(d) { const g = read(), was = Number(g.late) || 0; g.late = Math.max(-200, Math.min(200, (Number(g.late) || 0) + d)); try { localStorage.setItem(LATE, JSON.stringify(g)); } catch (_) {} const moved = (g.late - was); if (take.wet && moved) { take.off = (take.off || 0) + Math.round(moved / 1000 * actx().sampleRate); take.tune.notes = take.tune.notes.map(([a, b, m, to]) => [Math.max(0, a - moved / 10), b - moved / 10, m, to]).filter(([a, b]) => b - a > 4); if (take.tune.clean) take.tune.clean.breaths = take.tune.clean.breaths.map(([a, b, g, hand]) => [Math.max(0, a - moved / 10), b - moved / 10, g, hand]).filter(([a, b]) => b - a > 1); } cut(take); hush(); draw(); }

    // ── La barra ──
    function draw() {
      if (gone) return; const hot = state === 'cuenta' || state === 'graba'; $('mainRecBtn')?.classList.toggle('is-recording', hot); ['s936ToStart', 's936Back', 's936Next'].forEach((id) => { const b = $(id); if (b) b.disabled = hot; }); h.shown(shown()); clearInterval(clock); clock = shown() ? setInterval(tick, 60) : 0; ui = {}; if (!shown()) { drop(); return; }
      box.classList.toggle('is-rec', hot); const say = ui.say = el('div', 's936mv-say'), end = el('div', 's936mv-end'), out = []; say.setAttribute('role', 'status');
      if (take && !hot && state !== 'guarda' && state !== 'abre') {
        const cv = el('canvas'), vol = el('input'), l = el('label'), play = ui.play = button(alone && h.playing() ? '■ Parar' : '▶ Oírme', 'Oír lo que cantaste, con la banda', listen, ''); vol.type = 'range'; vol.min = 0; vol.max = 2; vol.step = .05; vol.value = take.vol; vol.setAttribute('aria-label', 'Volumen de mi voz'); vol.oninput = () => { take.vol = Number(vol.value); if (voice) voice.g.gain.setTargetAtTime(take.vol * .8, actx().currentTime, .015); }; l.append('Volumen', vol);
        const time = el('div', 's936mv-time'); time.append(button('−', 'Mi voz suena adelantada: atrasarla', () => shift(-10), ''), el('span', '', nudge() ? (nudge() > 0 ? '+' : '−') + Math.abs(nudge()) + ' ms' : 'A tiempo'), button('+', 'Mi voz suena atrasada: adelantarla', () => shift(10), ''));
        const at = place(lanes()); say.textContent = note || 'Así quedó ' + take.name + '.' + (at.old ? ' Ya tenías una voz ahí.' : ''); out.push(play, cv, say); if (take.tune) { const p = el('div', 's936mv-pts'); const word = take.tune.notes.some((q) => q[3] != null) ? 'Afinada' : 'Limpia'; p.title = 'Tu voz está ' + word.toLowerCase() + '. Lo que cantaste sigue guardado.'; p.append(el('b', '', '✓'), word); out.push(p); } else if (take.points != null) { const p = el('div', 's936mv-pts'); p.title = 'De lo que cantaste, cuánto cayó en la nota escrita. Cantar una octava arriba o abajo también cuenta.'; p.append(el('b', '', take.points + '%'), 'Afinación'); out.push(p); } out.push(l, time); if (root.Studio936Afinar) out.push(button('Limpiar', 'Limpiar tu voz: el ruido del cuarto y las respiraciones', () => tuneIt('limpiar'), 'is-tune'), button('Afinar', 'Afinar tu voz: nota por nota, de natural a robot', () => tuneIt('afinar'), 'is-tune')); 
        if (prev) end.append(button('Oír la toma anterior', 'Cambiar por la toma de antes. La de ahora no se pierde', () => { h.halt(); [take, prev] = [prev, take]; trail = take.trail; votes = take.votes; note = ''; h.changed(); draw(); }, '')); end.append(button('Botar', 'Botar esta toma', () => { h.halt(); const t = take, p = prev; take = prev = null; trail = []; votes = new Map(); done = { say: 'Botaste la toma.', back: () => { take = t; prev = p; trail = t.trail; votes = t.votes; done = null; draw(); } }; h.changed(); draw(); }, ''));
        if (at.old) end.append(button('Dejar las dos', 'Dejar esta en otro canal. Las dos suenan a la vez', () => keep(false), ''), button('Cambiar la anterior', 'Quitar la que tenías en estos compases y dejar esta', () => keep(true), 'is-go')); else end.append(button('Dejarla', 'Guardarla en un canal de voz de la canción', () => keep(false), 'is-go'));
        out.push(end); box.replaceChildren(...out); picture(cv); tick(); return;
      }
      const m = button('', stream ? 'Cambiar por dónde entra mi voz' : 'Conectar mi micrófono', () => mic(!!stream), 's936mv-mic' + (stream ? ' is-on' : ' is-go')); m.innerHTML = MIC; m.append(el('span', '', stream ? root.Studio936Entrada.name(stream) : 'Conectar mi micrófono')); m.disabled = busy(); out.push(m);
      if (stream) { const bar = el('div', 's936mv-bar'); ui.cells = Array.from({ length: 18 }, () => el('i')); bar.append(...ui.cells); bar.setAttribute('aria-hidden', 'true'); const tone = ui.tone = el('div', 's936mv-tone'), v = el('span'), line = el('span', 's936mv-line'); ui.name = el('b'); ui.word = el('span', ''); ui.dot = el('i'); line.append(ui.dot); line.style.width = '150px'; v.append(ui.word, line); tone.append(ui.name, v); tone.title = 'La nota que cantas. En el centro: afinada. A la izquierda, un poco baja; a la derecha, un poco alta.'; out.push(bar); out.push(say, tone); } else out.push(say);
      if (note === 'otro') { say.classList.add('is-bad'); say.textContent = 'La canción está más lenta o en otro tono. Para grabar tiene que estar como es.'; end.append(button('Ponerla como es', 'Volver a su tempo y a su tono', () => { note = ''; h.toPlain(); draw(); }, 'is-go')); }
      else if (note) { say.classList.toggle('is-bad', bad); say.textContent = note; }
      if (done && !hot) { if (!note) say.textContent = done.say; end.append(button('Deshacer', 'Deshacer', () => done.back(), '')); }
      const o = hot ? '' : other(); if (o) { const l = el('label'), c = el('input'); c.type = 'checkbox'; c.checked = h.lane(o); c.onchange = () => h.lane(o, c.checked); l.append(c, 'Oír la voz de la canción'); end.append(l); }
      if (end.childElementCount) out.push(end); box.replaceChildren(...out); tick();
    }
    function picture(cv) {
      const w = 190, k = 2, g = cv.getContext('2d'), n = 95, tot = take.pieces.reduce((a, p) => a + p.x.length, 0), v = new Float32Array(n); cv.width = w * k; cv.height = 44 * k; let at = 0; take.pieces.forEach((p) => { for (let i = 0; i < p.x.length; i += 8) { const c = Math.min(n - 1, Math.floor((at + i) / tot * n)); v[c] = Math.max(v[c], Math.abs(p.x[i])); } at += p.x.length; });
      const top = Math.max(...v, .05); g.fillStyle = '#26e8e0'; v.forEach((x, i) => { const y = Math.max(2, x / top * 38 * k); g.fillRect(i * 2 * k, (44 * k - y) / 2, 1.300 * k, y); });
    }
    // Lo que se mueve: cuánto entra, qué nota es y por dónde va.
    function tick() {
      if (gone || !ui.say) return; const hot = state === 'cuenta' || state === 'graba', now = performance.now(); let live = null, level = 0;
      if (look && ui.cells) { look.getFloatTimeDomainData(wave); for (const v of wave) level = Math.max(level, Math.abs(v)); const n = level < .002 ? 0 : Math.max(0, Math.min(18, Math.round((20 * Math.log10(level) + 54) / 54 * 18))); ui.cells.forEach((c, i) => { c.className = i < n ? 'on' + (i > 16 ? ' max' : i > 13 ? ' hi' : '') : ''; }); if (n > 4) heard = now; live = n > 3 && root.CantaloDetector ? root.CantaloDetector.live(wave, actx().sampleRate) : null; }
      if (ui.tone) {
        const midi = live?.midi || 0, t = state === 'graba' ? h.now() - (run.late + .045) / h.beat() : -1, want = midi && t >= 0 ? h.target(t) : null, d = midi ? (want ? away(midi, want.midi) : midi - Math.round(midi)) : 0;
        ui.name.textContent = midi ? noteName(midi) : '–'; ui.word.textContent = midi ? verdict(d) : hot ? 'Canta' : 'Prueba tu voz'; ui.tone.className = 's936mv-tone' + (midi ? (Math.abs(d) <= IN ? ' is-in' : ' is-out') : ''); ui.tone.style.setProperty('--x', 75 + Math.max(-1, Math.min(1, d / 2)) * 68 + 'px'); ui.tone.style.setProperty('--o', midi ? 1 : 0);
        if (want) { const v = votes.get(want.id) || { in: 0, out: 0 }; v[Math.abs(d) <= IN ? 'in' : 'out']++; votes.set(want.id, v); trail.push({ ...want, at: t, d }); ink(); }
      }
      let t = ''; if (state === 'abre') t = 'Abriendo el micrófono…'; else if (state === 'cuenta') t = 'Prepárate: entras después de cuatro.'; else if (state === 'guarda') t = 'Guardando…'; else if (state === 'graba') { const s = Math.max(0, actx().currentTime - run.t0), p = run.marks[run.marks.length - 1]; t = level > .98 ? 'Muy fuerte: baja un poco la entrada.' : now - heard > 5000 ? 'No te oigo. Revisa el micrófono.' : 'Grabando ' + h.label(p.key) + ' · compás ' + (p.bar + 1) + ' · ' + Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }
      else if (!note && !take && !done) t = stream ? 'Prende ● arriba y canta ' + h.from() + '. Usa audífonos.' : 'Canta con la banda y la letra. Tu voz queda grabada en la canción.'; if (t && ui.say.textContent !== t) ui.say.textContent = t;
    }
    // Sobre la partitura: por dónde fue la voz. Aguamarina, afinada; amarillo, alta o baja.
    function ink() {
      const host = gone ? null : h.sheet(), cv = host?.querySelector('canvas:not(.s936mv-ink)'), spot = root.Studio936Pentagram?.spot; let top = host?.querySelector('.s936mv-ink'); if (!cv || !spot || !cv.clientWidth || (!trail.length && !top)) return;
      if (!top) { top = el('canvas', 's936mv-ink'); host.append(top); } const w = cv.clientWidth, y = cv.clientHeight, k = root.devicePixelRatio || 1; if (top.width !== Math.round(w * k)) { top.width = Math.round(w * k); top.height = Math.round(y * k); top.style.width = w + 'px'; top.style.height = y + 'px'; }
      const g = top.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, y); g.lineWidth = 3.500; g.lineCap = g.lineJoin = 'round'; let last = null;
      trail.forEach((p) => { const s = spot(cv, p.key, p.bar, p.beat, p.midi); if (!s) { last = null; return; } const q = { x: s.x, y: s.y - Math.max(-2, Math.min(2, p.d)) * 5, at: p.at, in: Math.abs(p.d) <= IN }; if (last && p.at - last.at < .5 && q.x > last.x) { g.strokeStyle = q.in ? 'rgba(38,232,224,.95)' : 'rgba(255,200,87,.95)'; g.beginPath(); g.moveTo(last.x, last.y); g.lineTo(q.x, q.y); g.stroke(); } last = q; });
    }
    draw();
    const api = { box, rec, step, stop, draw, ink, busy, on: () => shown(), hides: (id) => (state === 'cuenta' || state === 'graba' || !!take) && h.on() && !!id && hidden().includes(id), pending: () => !!take || state === 'graba',
      // Al salir no se pierde nada: lo que esté sin decidir queda guardado en su canal.
      async close() { if (gone) return;  clearTimeout(timer); clearInterval(clock); hush(); if (state === 'graba') ending = finish(); if (state === 'cuenta') { run?.off?.(); run = null; state = ''; } gone = true; live = null; $('mainRecBtn')?.classList.remove('is-recording'); ['s936ToStart', 's936Back', 's936Next'].forEach((id) => { const b = $(id); if (b) b.disabled = false; }); await ending; drop(); if (take) await keep(false); } };
    // Mientras se graba o se escucha la toma nueva, la mía anterior en esos compases no suena encima.
    let mineAt = 0, mineIds = []; function hidden() { if (performance.now() - mineAt > 1500) { mineAt = performance.now(); mineIds = lanes().filter((l) => l.mine).map((l) => l.id); } return mineIds; }
    return (live = api);
  }
  let live = null;
  addEventListener('beforeunload', (e) => { if (live?.pending()) { e.preventDefault(); e.returnValue = ''; } });
  root.Studio936MiVoz = { create, into: () => (live?.on() ? 'Mi voz' : '') };
})(typeof window !== 'undefined' ? window : globalThis);
