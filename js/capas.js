// El Looper en la práctica: con un pedazo marcado para repetir, cada vuelta que grabas queda sonando y tocas encima de ella.
// Cuando te gustan, pasan a los canales. Vive en la entrada (js/practica.js); graba con el mismo oído de js/bloques.js y guarda con js/suite-pro-track-recorder.js.
(function (root) {
  'use strict';
  const N = () => root.Studio936Compas?.n?.() || 4; // negras por compás: cuatro, o tres en el bambuco y el pasillo
  const KEY = 's936_capas_v1', PREFS = 's936_capas_gusto_v1', PAD = .25; // cada capa guarda un poco de más a los lados, por si hay que correrla

  // ── Lo que se puede probar sin navegador ──
  const LANE = { piano: 'piano', guitar: 'guitarra', guitarSteel: 'guitarra', guitarElectric: 'guitarra', lead: 'guitarra', ukulele: 'guitarra', banjo: 'guitarra', bass: 'bajo', contrabajo: 'bajo', bajoSub: 'bajo', bajoUrbano: 'bajo', bajoAcido: 'bajo', bajoReese: 'bajo', bajoWobble: 'bajo', violin: 'violin', cello: 'violin', cuerdas: 'violin', sax: 'saxo', epiano: 'tecladomidi', rhodes: 'tecladomidi', organ: 'tecladomidi', tres: 'guitarra', tiple: 'guitarra', tipleSolo: 'guitarra', synth: 'sintetizador', stab: 'sintetizador', pluck: 'sintetizador', colchon: 'sintetizador', rhodes70: 'tecladomidi', rhodesFase: 'tecladomidi', clavi: 'tecladomidi', cuerdas70: 'sintetizador', metales80: 'sintetizador', cristal80: 'tecladomidi', campanas80: 'sintetizador', colchon80: 'sintetizador', lider80: 'sintetizador', bajo70: 'bajo', bajo80: 'bajo', bateria: 'bateria', voz: 'voz' };
  const laneOf = (inst) => LANE[inst] || 'otro', same = (a, b) => a.length === b.length && a.every((k, i) => k === b[i]);
  // ¿Esta capa cabe en lo que suena ahora? Lo grabado no cambia de tempo; de tono, solo la batería.
  const fits = (l, zone, bpm, tone) => same(l.zone, zone) && Math.abs(l.bpm - bpm) < .01 && (l.lane === 'bateria' || l.tone === tone);
  function title(name, list) { const used = list.map((l) => l.name); if (!used.includes(name)) return name; let n = 2; while (used.includes(name + ' ' + n)) n++; return name + ' ' + n; }
  // Cómo llegan a los canales: cada voz en el suyo; lo demás se junta por instrumento.
  function groups(list) { const out = []; list.forEach((l) => { const g = l.lane !== 'voz' && out.find((x) => x.lane === l.lane); if (g) g.list.push(l); else out.push({ lane: l.lane, list: [l] }); }); return out; }
  // Suma varias capas en un solo sonido, sin que se reviente. from: segundos dentro de cada una.
  function mix(list, rate, seconds) {
    const n = Math.round(seconds * rate), out = new Float32Array(n); let top = 0;
    list.forEach(({ x, vol, from }) => { const a = Math.round(from * rate); for (let i = Math.max(0, -a); i < n && a + i < x.length; i++) out[i] += x[a + i] * vol; });
    for (const v of out) top = Math.max(top, Math.abs(v)); if (top > .99) for (let i = 0; i < n; i++) out[i] *= .99 / top; return out;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { laneOf, fits, title, groups, mix }; return; }

  const T = () => root.Studio936TrackRecorder, B = () => root.Studio936AppBridge, actx = () => root.__studio936AudioCtx, $ = (id) => document.getElementById(id);
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (_) { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (text, name, fn, cls) => { const b = el('button', cls || 'is-b', text); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.onclick = fn; return b; };
  const all = () => { const l = read(KEY, []); return Array.isArray(l) ? l : []; };
  const EAR = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7.500h3l4-3.500v12l-4-3.500H3z" fill="currentColor"/><path class="on" d="M13 7.200a4 4 0 0 1 0 5.600M15.300 5a7 7 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round"/><path class="off" d="M13 8l4 4M17 8l-4 4" stroke="currentColor" stroke-width="1.600" stroke-linecap="round"/></svg>';

  function styles() {
    if ($('s936cp-css')) return; const s = el('style'); s.id = 's936cp-css'; s.textContent = `
.s936cp{display:flex;align-items:center;gap:10px;min-height:58px;padding:7px 12px;border-radius:14px;background:#0f191b}.s936cp *{box-sizing:border-box}
.s936cp>*{flex:none}.s936cp h4{margin:0;font:800 14px/1 Inter,system-ui,sans-serif;color:#ffc857;letter-spacing:0;text-transform:none}
.s936cp-say{display:flex;align-items:center;gap:9px;flex:0 1 auto;color:#c5d6d3;font-size:14px}.s936cp-say.is-rec{color:#ffb4ae;font-weight:700}.s936cp-say.is-rec::before{content:'';flex:none;width:11px;height:11px;border-radius:50%;background:#ff5148;box-shadow:0 0 9px #ff5148}.s936cp-say.is-bad{color:#ffd58a}
.s936cp-list{display:flex;flex:1 1 0;min-width:120px;gap:8px;overflow-x:auto;scrollbar-width:thin;scrollbar-color:#35585b transparent}.s936cp-list>*{flex:none}.s936cp-list:empty{display:none}
.s936cp-one{position:relative;display:flex;align-items:center;gap:6px;height:44px;padding:0 5px 0 8px;border-radius:11px;background:#16282b;box-shadow:inset 0 0 0 1px rgba(38,232,224,.4);transition:opacity .3s;animation:s936cpIn .5s cubic-bezier(.3,.1,.1,1)}.s936cp-one.is-mute,.s936cp-one.is-off{opacity:.5;box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}
@keyframes s936cpIn{from{opacity:0;transform:scale(.94)}}
.s936cp-one .s936ic{width:28px;height:28px}.s936cp-one>b{font-size:13px;font-weight:700;color:#fff;white-space:nowrap}.s936cp-one canvas{width:92px;height:26px;border-radius:5px}.s936cp-one input{width:62px;height:26px;margin:0;accent-color:#26e8e0;cursor:pointer}
.s936cp-one button{display:flex;align-items:center;justify-content:center;width:32px;height:34px;padding:0!important;border:0;border-radius:8px;background:none!important;color:#cfe0dd;font-size:14px!important}.s936cp-one button:hover{background:rgba(255,255,255,.1)!important}.s936cp-one button svg{flex:none;width:21px;height:21px}.s936cp-one .off,.is-mute .on{display:none}.is-mute .off{display:inline!important}
.s936cp-one.is-new{width:150px;overflow:hidden;background:#2b1517;box-shadow:inset 0 0 0 1.500px #ff5148}.s936cp-one.is-new::before{content:'';position:absolute;inset:0;background:rgba(255,81,72,.36);transform:scaleX(var(--p,0));transform-origin:0 50%}.s936cp-one.is-new>*{position:relative}
.s936cp-end{display:flex;align-items:center;gap:8px;margin-left:auto}.s936cp-two{display:flex;border-radius:10px;background:rgba(255,255,255,.055)}
.s936cp-two.is-ask{gap:8px;background:none}.s936cp .is-b{height:40px;padding:0 13px;border:0;border-radius:10px;background:rgba(255,255,255,.055);color:#b9cbc8;font:650 13px/1 Inter,system-ui,sans-serif;white-space:nowrap}.s936cp .is-b:hover{background:rgba(255,255,255,.12)}.s936cp .is-b[aria-pressed=true]{background:rgba(38,232,224,.18);color:#eafffc}.s936cp .is-b.is-go{background:#26e8e0;color:#04211f;font-weight:800}.s936cp .is-b:disabled{opacity:.45;cursor:default}
.s936cp-time{display:flex;align-items:center;font-size:12.500px;color:#9fb8b4}.s936cp-time span{padding:0 4px}.s936cp-time button{width:32px;height:34px;padding:0!important;border:0;border-radius:8px;background:none;color:#fff;font-size:17px!important}.s936cp-time button:hover{background:rgba(255,255,255,.1)}
@media (prefers-reduced-motion:reduce){.s936cp-one{animation:none}}
@media (max-width:760px){.s936cp{flex-wrap:wrap;overflow:visible}.s936cp-list{flex:1 1 100%;order:3;overflow-x:auto}.s936cp-say{flex:1 1 60%}.s936cp-end{flex-wrap:wrap;margin-left:0}}`; document.head.append(s);
  }

  // h: lo que sabe la entrada: { zone(), inst(), name(), beat() en segundos, beats(), bpm(), tone(), songBpm(), playing(), spans(), start(), changed() }
  function create(h) {
    styles(); let gusto = Object.assign({ with: {}, more: false, late: 0 }, read(PREFS, {})), last = -1, lapAt = 0, state = '', run = null, note = '', bad = false, asked = false, undo = null, gone = false, passing = false, clock = 0, count = 0; const voices = new Map(), bufs = new Map();
    const box = el('div', 's936cp'), say = el('div', 's936cp-say'), list = el('div', 's936cp-list'), end = el('div', 's936cp-end'); say.setAttribute('role', 'status'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Looper'); box.append(el('h4', '', 'Looper'), say, list, end);
    const on = () => !gone && h.zone().length > 0, mine = () => all().filter((l) => same(l.zone, h.zone())), long = () => h.beats() * h.beat(), ok = (l) => fits(l, h.zone(), h.bpm(), h.tone());
    const keys = () => gusto.with[h.inst()] ?? (['piano', 'bateria', 'epiano'].includes(h.inst()) ? 'teclas' : 'micro'), shift = (l) => (l.mic ? gusto.late / 1000 : 0);
    // La barra solo sale cuando hace falta: al prender ●, mientras se graba y cuando ya hay capas.
    const choosing = () => asked && !state && !note && !undo && !mine().length, shown = () => on() && (asked || !!state || !!note || !!undo || mine().length > 0);
    const NAMES = { guitarra: 'Con mi guitarra o micrófono', bajo: 'Con mi bajo o micrófono', voz: 'Con mi micrófono' };
    const change = (id, patch) => write(KEY, all().map((l) => (l.id === id ? { ...l, ...patch } : l)));
    const audio = (l) => bufs.get(l.id) || T().getTakeBuffer({ id: l.id, savedLocal: true }).then((b) => { if (b) bufs.set(l.id, b); return b; });

    // ── Sonar ──
    function hush(id) { const v = voices.get(id); if (!v) return; voices.delete(id); const t = actx().currentTime; v.edge.gain.cancelScheduledValues(t); v.edge.gain.setTargetAtTime(0, t, .004); try { v.src.stop(t + .04); } catch (_) {} }
    const quiet = () => [...voices.keys()].forEach(hush);
    async function voice(l) {
      const lap = lapAt, b = bufs.get(l.id) || await audio(l); if (!b || lap !== lapAt || last < 0 || gone || !all().some((x) => x.id === l.id)) return; const ctx = actx(), L = long(), t = Math.max(ctx.currentTime + .005, lapAt), off = t - lapAt; if (off > L - .03) return; hush(l.id);
      const src = ctx.createBufferSource(), edge = ctx.createGain(), g = ctx.createGain(), from = PAD + shift(l) + off, wait = Math.max(0, -from); src.buffer = b; g.gain.value = l.mute ? 0 : l.vol; src.connect(edge); edge.connect(g); g.connect(root.__studio936MasterBus || ctx.destination);
      edge.gain.setValueAtTime(0, t); edge.gain.linearRampToValueAtTime(1, t + .006); edge.gain.setValueAtTime(1, t + L - off - .006); edge.gain.linearRampToValueAtTime(0, t + L - off); src.start(t + wait, Math.max(0, from), L - off - wait); const v = { src, edge, g }; voices.set(l.id, v); src.onended = () => { g.disconnect(); if (voices.get(l.id) === v) voices.delete(l.id); };
    }
    // La canción va en el tiempo i de la zona. Al volver al comienzo, todas las capas vuelven con ella.
    function step(i) {
      const natural = i === last + 1; last = i; if (natural && i) return; const ctx = actx(); if (!ctx || !on()) return; lapAt = ctx.currentTime + .03 - i * h.beat();
      if (state === 'graba') { if (i === 0) turn(); else finish(); } if (state === 'espera' && i === 0) { run.at = lapAt; state = 'graba'; run.first = run.first ?? true; draw(); } mine().filter(ok).forEach(voice);
    }
    function stop() { if (state === 'graba') finish(); else if (state === 'espera') cancel(); last = -1; quiet(); }

    // ── Grabar ──
    async function rec() {
      if (!on() || passing) return; if (state === 'graba') return finish(); if (state) return cancel(); if (h.inst() !== 'voz' && !asked && !mine().length) { asked = true; note = ''; undo?.end?.(); undo = null; return draw(); } const ctx = actx(), inst = h.inst(), me = run = { chunks: [], inst, name: h.name(), mic: keys() === 'micro', zone: h.zone().slice() }; state = 'abre'; undo = null; tell('Abriendo la entrada…');
      try {
        ctx.resume(); let node;
        if (me.mic) { me.stream = root.Studio936Entrada ? await root.Studio936Entrada.open({ title: inst === 'voz' ? '¿Por dónde entra tu voz?' : '¿Por dónde entra «' + me.name + '»?', go: '● Grabar la capa' }) : await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); if (!me.stream) { if (run === me) { state = ''; run = null; tell(''); } return; } node = me.src = ctx.createMediaStreamSource(me.stream); }
        else { node = me.src = ctx.createGain(); node.channelCount = 1; node.channelCountMode = 'explicit'; B().tapLive(node); }
        const off = await root.Studio936Bloques.listen(ctx, node, (c) => me.chunks.push(c)); me.off = off; if (run !== me || gone || !on()) { release(me); if (run === me) { run = null; state = ''; } return; }
      } catch (e) { console.warn('[Capas]', e); release(me); if (run === me) { run = null; state = ''; tell('No se pudo abrir la entrada. Dale permiso al navegador y prueba otra vez.', true); } return; }
      // Uno toca con lo que oye, y lo que se oye sale un poco tarde: se corre lo mismo para que caiga en su tiempo.
      me.late = me.mic ? root.Studio936Grabar.base(ctx, me.stream) : Math.min(.25, ctx.outputLatency || ctx.baseLatency || 0);
      state = 'espera'; tell(''); if (!h.playing() && !h.start()) cancel();
    }
    function release(r) { if (!r) return; r.off?.(); try { r.src?.disconnect(); } catch (_) {} if (!r.mic) B().tapLive(null); r.stream?.getTracks().forEach((t) => t.stop()); }
    function cancel() { release(run); run = null; state = ''; asked = false; tell(''); }
    const cut = (r, at, until) => { const rate = actx().sampleRate, x = root.Studio936Bloques.trim(r.chunks, rate, at + r.late - PAD, r.long + 2 * PAD); if (until != null) { const n = Math.max(0, Math.round((until + PAD) * rate)), f = Math.min(n, Math.round(.02 * rate)); for (let i = n - f; i < x.length; i++) x[i] *= i < n ? (n - i) / f : 0; } return x; };
    const loud = (x) => { let p = 0; for (let i = 0; i < x.length; i += 5) p = Math.max(p, Math.abs(x[i])); return p; };
    // Se cierra una vuelta: la capa suena de una vez y, un instante después, llega completa y queda guardada.
    function turn(until) {
      const r = run, at = r.at, ctx = actx(), first = r.first; r.long = long(); r.first = false; const more = gusto.more && until == null, x = cut(r, at, until), p = loud(x);
      if (p < (first ? .002 : .012)) { if (more && !first) { state = 'espera'; return; } release(r); run = null; state = ''; tell(first ? (r.mic ? 'No llegó sonido. Revisa el micrófono o la entrada del Flow 8.' : 'No tocaste nada en esta vuelta. Prende ● y prueba otra vez.') : '', first); return; }
      const wrap = (d) => { const b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.copyToChannel(d, 0); return b; }, l = { id: 'capa' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), inst: r.inst, lane: laneOf(r.inst), name: title(r.name, all().filter((q) => same(q.zone, r.zone))), zone: r.zone, bpm: h.bpm(), tone: h.tone(), sec: r.long, mic: r.mic, vol: 1, mute: false, saving: true };
      bufs.set(l.id, wrap(x)); write(KEY, [...all(), l]); state = more ? 'espera' : 'guarda'; note = ''; const w = more ? r : { ...r, chunks: r.chunks };
      if (!more) run = null; if (until != null) voice(l);
      setTimeout(async () => {
        const full = wrap(cut(w, at, until)); if (!more) { release(r); if (state === 'guarda') state = ''; } else r.chunks = r.chunks.filter((c) => c.t > ctx.currentTime - 2 * PAD - 1); bufs.set(l.id, full); if (last >= 0 && on() && ok(l)) voice(l); draw();
        const kept = await T().keepAudio(l.id, T().wav(full)); change(l.id, { saving: undefined }); if (!kept) tell('«' + l.name + '» suena, pero no quedó guardada: el navegador no tiene espacio.', true);
      }, (until != null ? .06 : r.late + PAD + .06) * 1000); draw();
    }
    // Parar a mitad de la vuelta: queda lo que se alcanzó a tocar.
    function finish() { const got = Math.min(long(), actx().currentTime - run.at - run.late); if (got < .3) return cancel(); turn(got); }

    // ── Arreglar las capas ──
    function remove(l) { hush(l.id); undo = { say: 'Quitaste «' + l.name + '».', back: () => { write(KEY, [...all(), l]); if (last >= 0 && ok(l)) voice(l); }, end: () => { bufs.delete(l.id); T().forgetAudio(l.id); } }; write(KEY, all().filter((x) => x.id !== l.id)); note = ''; draw(); }
    const ready = () => mine().filter((l) => !l.mute && Math.abs(l.bpm - h.songBpm()) < .01 && (!l.tone || l.lane === 'bateria'));
    async function pass() {
      const go = ready(); if (!go.length || passing || state) return; passing = true; tell('Pasando a los canales…'); const ctx = actx(), job = T().beginImport(), done = []; let fail = false;
      try {
        for (const g of groups(go)) {
          const parts = []; for (const l of g.list) { const b = await audio(l); if (b) parts.push({ x: b.getChannelData(0), vol: l.vol, from: PAD + shift(l), rate: b.sampleRate }); } if (parts.length < g.list.length) throw new Error('sin audio');
          const rate = parts[0].rate, x = mix(parts, rate, g.list[0].sec), b = ctx.createBuffer(1, x.length, rate); b.copyToChannel(x, 0); const lane = g.lane === 'voz' ? T().nextVoice() : g.lane; let from = 0;
          for (const s of h.spans()) { await job.add(lane, { key: s.key, from: s.from || 0, bars: s.bars }, b, from, 'Capa: ' + g.list.map((l) => l.name).join(' + '), true); from += s.bars * N() * 60 / h.songBpm(); } done.push(...g.list);
        }
      } catch (e) { console.warn('[Capas]', e); fail = true; }
      job.end(); passing = false;
      if (fail) { T().undoTracks(); h.changed(); return tell('No se pudieron pasar: el sonido no está completo o no hay espacio. Tus capas siguen aquí.', true); }
      done.forEach((l) => hush(l.id)); write(KEY, all().filter((l) => !done.some((d) => d.id === l.id)));
      undo = { say: (done.length === 1 ? 'Ya está' : 'Ya están') + ' en los canales, con el resto de la canción.', back: () => { T().undoTracks(); write(KEY, [...all(), ...done]); h.changed(); }, end: () => done.forEach((l) => { bufs.delete(l.id); T().forgetAudio(l.id); }) }; note = ''; h.changed(); draw();
    }

    // ── La barra ──
    function tell(t, isBad) { note = t; bad = !!isBad; draw(); }
    function status() {
      const L = long(), bars = Math.round(h.beats() / N()), i = Math.max(0, last), name = h.name(); say.className = 's936cp-say'; let t = note;
      if (state === 'graba') { say.classList.add('is-rec'); t = 'Grabando ' + run.name + ' · compás ' + (Math.floor(i / N()) + 1) + ' de ' + bars; } else if (state === 'espera') { const left = last < 0 ? 0 : Math.ceil((h.beats() - i) / N()); say.classList.add('is-rec'); t = last < 0 ? 'Prepárate: ' + run.name : 'Entras en la próxima vuelta: ' + (left === 1 ? 'falta 1 compás' : 'faltan ' + left + ' compases'); }
      else if (note) say.classList.toggle('is-bad', bad); else if (undo) t = undo.say; else { const l = mine(), off = l.filter((x) => !ok(x)); t = choosing() ? 'Lo que toques queda sonando en lo que repites, y puedes grabar otra encima. ¿Con qué vas a tocar?' : !l.length ? 'Prende ● y toca ' + (h.inst() === 'voz' ? 'tu voz' : name) + '.' + (keys() === 'micro' ? ' Usa audífonos.' : '') : off.length ? 'En gris: se grabaron a otra velocidad o en otro tono.' : ''; }
      if (say.textContent !== t) say.textContent = t; say.hidden = !t; const n = list.querySelector('.is-new'); if (n) n.style.setProperty('--p', state === 'graba' ? Math.max(0, Math.min(1, (actx().currentTime - run.at) / L)) : 0);
    }
    function draw() {
      if (gone) return; const red = $('mainRecBtn'), hot = !!state && state !== 'guarda'; red?.classList.toggle('is-recording', hot); clearInterval(clock); if (hot) clock = setInterval(status, 60);
      h.shown?.(shown()); if (!on()) return; const layers = mine(), art = (x) => root.Studio936Iconos.art(x);
      list.replaceChildren(...layers.map((l) => {
        const c = el('div', 's936cp-one' + (l.mute ? ' is-mute' : '') + (ok(l) ? '' : ' is-off')), cv = el('canvas'), vol = el('input'), ear = button('', (l.mute ? 'Volver a oír ' : 'Callar ') + l.name, () => { change(l.id, { mute: !l.mute }); const v = voices.get(l.id); if (v) v.g.gain.setTargetAtTime(l.mute ? l.vol : 0, actx().currentTime, .015); draw(); }, ''); ear.innerHTML = EAR; c.dataset.id = l.id; if (seen.has(l.id)) c.style.animation = 'none'; seen.add(l.id);
        vol.type = 'range'; vol.min = 0; vol.max = 1.5; vol.step = .05; vol.value = l.vol; vol.setAttribute('aria-label', 'Volumen: ' + l.name); vol.oninput = () => { l.vol = Number(vol.value); const v = voices.get(l.id); if (v && !l.mute) v.g.gain.setTargetAtTime(l.vol, actx().currentTime, .015); }; vol.onchange = () => change(l.id, { vol: l.vol });
        Promise.resolve(audio(l)).then((b) => { if (b) { T().drawSlice(cv, b, { startSec: PAD, endSec: PAD + l.sec }, 92); cv.style.height = '26px'; } else { cv.remove(); c.classList.add('is-off'); vol.replaceWith(el('span', '', 'Sin audio aquí')); } });
        c.append(art(l.inst), el('b', '', l.name), cv, vol, ear, button('✕', 'Quitar ' + l.name, () => remove(l), '')); return c;
      })); if (hot) { const c = el('div', 's936cp-one is-new'); c.append(art(run.inst), el('b', '', run.name)); list.append(c); } if (list.childElementCount > count) requestAnimationFrame(() => list.scrollTo({ left: list.scrollWidth, behavior: 'smooth' })); count = list.childElementCount;
      const two = el('div', 's936cp-two'), k = keys(); [['teclas', h.inst() === 'bateria' ? 'Con los tambores' : 'Con mi teclado MIDI', 'Grabar lo que toques aquí en la pantalla o en tu teclado conectado, con el sonido de ' + h.name()], ['micro', NAMES[laneOf(h.inst())] || 'Con micrófono o cable', 'Grabar lo que entra por el micrófono, el cable o el Flow 8']].forEach(([id, t, title]) => { if (id === 'teclas' && h.inst() === 'voz') return; const b = button(t, title, () => { const go = choosing(); gusto.with[h.inst()] = id; write(PREFS, gusto); draw(); if (go) rec(); }, choosing() ? 'is-b is-go' : 'is-b'); if (!choosing()) b.setAttribute('aria-pressed', String(k === id || h.inst() === 'voz')); b.disabled = hot; two.append(b); });
      const more = button('Seguir sumando', 'Cada vuelta queda como otra capa, hasta que apagues ●', () => { gusto.more = !gusto.more; write(PREFS, gusto); draw(); }); more.setAttribute('aria-pressed', String(gusto.more)); end.replaceChildren(two, more); if (hot) { end.replaceChildren(more); return status(); } if (choosing()) { two.classList.add('is-ask'); end.replaceChildren(two); }
      if (layers.some((l) => l.mic)) { const t = el('div', 's936cp-time'), move = (d) => () => { gusto.late = Math.max(-200, Math.min(200, gusto.late + d)); write(PREFS, gusto); if (last >= 0) mine().filter((l) => l.mic && ok(l)).forEach(voice); draw(); }; t.append(button('−', 'Lo grabado suena adelantado: atrasarlo', move(-10), ''), el('span', '', gusto.late ? (gusto.late > 0 ? '+' : '−') + Math.abs(gusto.late) + ' ms' : 'A tiempo'), button('+', 'Lo grabado suena atrasado: adelantarlo', move(10), '')); end.append(t); }
      if (undo) end.append(button('Deshacer', 'Deshacer', () => { const u = undo; undo = null; u.back(); draw(); }));
      if (layers.length) { const b = button('Pasar a los canales', 'Dejar estas capas en los canales de la canción', pass, 'is-b is-go'); b.disabled = !!state || passing || !ready().length; if (!ready().length) b.title = 'Para pasarlas, tienen que estar a la velocidad y en el tono de la canción'; end.append(b); }
      if (h.big && !state) end.append(button('En grande', 'Abrir el Looper completo: varias pistas, escenas y hacer la canción', h.big, 'is-b'));
      if (!layers.length) end.append(button('✕', 'Cerrar', () => { asked = false; undo?.end?.(); undo = null; tell(''); }));
      status();
    }
    const seen = new Set(mine().map((l) => l.id));
    const api = { box, on, rec, list: () => (on() ? mine().map((l) => ({ ...l })) : []), step, stop, draw, busy: () => !!state && state !== 'guarda', status, fresh() { undo?.end?.(); undo = null; note = ''; asked = false; draw(); }, close() { stop(); undo?.end?.(); gone = true; clearInterval(clock); $('mainRecBtn')?.classList.remove('is-recording'); live = null; } }; live = api; api.into = () => (on() ? 'capa de ' + h.name() : ''); return api;
  }
  let live = null;
  root.Studio936Capas = { create, into: () => live?.into() || '' };
})(typeof window !== 'undefined' ? window : globalThis);
