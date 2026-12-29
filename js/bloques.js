// Bloques: componer de a 4 compases en la vista por secciones.
// Debajo de cada bloque va una línea delgada con lo que suena ahí. Al tocarla salen sus instrumentos:
// grabarlos o cantarlos justo en esos compases, oírlos y quitarlos. Las tomas son las mismas de la
// vista lineal (suite-pro-track-recorder.js); aquí solo se guarda lo puesto y aún sin grabar.
(function (root) {
  'use strict';
  const KEY = 's936_bloques_v1', COUNT = 4;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { return {}; } };
  const write = (all) => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (_) {} };

  // ── Lo que se puede probar sin navegador ──
  // Reparte los pedazos de un canal en filas, para que dos tomas montadas no se tapen.
  function rows(parts) {
    const out = []; parts.slice().sort((a, b) => a.at - b.at).forEach((p) => { const r = out.find((q) => q[q.length - 1].at + q[q.length - 1].len <= p.at + .02); if (r) r.push(p); else out.push([p]); });
    return out;
  }
  // Qué parte del micrófono es el bloque: chunks [{t, x}] en el reloj de audio.
  function trim(chunks, rate, from, seconds) {
    const n = Math.max(1, Math.round(seconds * rate)), out = new Float32Array(n);
    chunks.forEach((c) => { const at = Math.round((c.t - from) * rate); for (let i = Math.max(0, -at); i < c.x.length && at + i < n; i++) out[at + i] = c.x[i]; });
    return out;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { rows, trim }; return; }

  const T = () => root.Studio936TrackRecorder, chart = () => root.Studio936SuiteProChart;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (text, title, fn, cls) => { const b = el('button', 's936bl-b' + (cls ? ' ' + cls : ''), text); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.onclick = (e) => { e.stopPropagation(); fn(b); }; return b; };
  const id = (o) => o.key + '@' + o.from, opened = new Set(), choosing = new Set(); let rec = null, undo = '';

  function styles() {
    if (document.getElementById('s936bl-css')) return; const s = el('style'); s.id = 's936bl-css'; s.textContent = `
.s936bl{display:flex;flex-direction:column;gap:8px;padding:4px 6px 10px}
.s936bl-line{display:flex;align-items:center;gap:6px;min-height:36px}
.s936bl-fold{display:flex;align-items:center;height:34px;padding:0 6px;border:0;background:none;color:#9fb3af;font:600 13px/1 Inter,system-ui,sans-serif;cursor:pointer}
.s936bl-fold:hover{color:#dbe9e6}
.s936bl-what{display:flex;align-items:center;gap:8px;height:40px;padding:0 10px;border:0;border-radius:10px;background:rgba(255,255,255,.05);color:#a9bcb8;font:600 13px/1 Inter,system-ui,sans-serif;cursor:pointer}
.s936bl-what:hover{background:rgba(255,255,255,.1)}
.s936bl-what i,.s936bl-pic{display:flex;width:32px;height:32px;flex:0 0 auto;font-style:normal;font-size:17px;line-height:1}
.s936bl-line .is-quiet,.s936bl-more .is-quiet{border-color:rgba(255,255,255,.12);color:#a9bcb8;font-size:16px}
.s936bl-line .is-quiet:hover,.s936bl-more .is-quiet:hover{color:#dbe9e6}
.s936bl-more{display:flex;align-items:center;gap:6px}
.s936bl-none{display:flex;align-items:center;gap:8px;min-height:34px;padding:0 12px;border-radius:8px;border:1px dashed rgba(255,255,255,.2);color:#9fb3af;font:500 12.5px/1.3 Inter,system-ui,sans-serif}
.s936bl-clip.is-none{border:1px dashed rgba(255,255,255,.28);background:none!important;align-items:center;justify-content:center;color:#9fb3af;font:500 11px/1 Inter,system-ui,sans-serif;white-space:nowrap}
.s936bl-what i.is-soon{opacity:.45}
.s936bl-b{display:flex;align-items:center;justify-content:center;gap:6px;min-width:34px;height:34px;padding:0 10px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:transparent;color:#dbe9e6;font:700 13px/1 Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}
.s936bl-b:hover{background:rgba(255,255,255,.1)}
.s936bl-b.is-on{border-color:#00ffcc;color:#7dffe0;background:rgba(0,255,204,.12)}
.s936bl-b.is-rec{border-color:#e24b4a;color:#ff9c9b}
.s936bl-b.is-rec.is-on{background:#e24b4a;color:#fff}
.s936bl-b:focus-visible,.s936bl-what:focus-visible,.s936bl-fold:focus-visible{outline:2px solid #00ffcc;outline-offset:2px}
.s936bl-b:disabled{opacity:.4;cursor:default}
.s936bl-end{display:flex;gap:6px;margin-left:auto}
.s936bl-pick{display:flex;flex-wrap:wrap;gap:6px;padding:10px;border-radius:12px;background:#11171a}
.s936bl-pick .s936bl-b{height:40px}
.s936bl-pick .is-file{border-color:rgba(0,255,204,.45);color:#7dffe0}
.s936bl-lane{display:flex;flex-direction:column;gap:5px}
.s936bl-head{display:flex;align-items:center;gap:6px}
.s936bl-name{display:flex;align-items:center;gap:7px;min-width:0;font:700 13px/1.2 Inter,system-ui,sans-serif;color:#e8f4f2}
.s936bl-hint{font:500 12px/1.3 Inter,system-ui,sans-serif;color:#9fb3af}
.s936bl-track{display:flex;flex-direction:column;gap:2px;border-radius:8px;background-color:rgba(255,255,255,.04);background-image:linear-gradient(90deg,rgba(255,255,255,.16) 1px,transparent 1px)}
.s936bl-take{display:flex;height:42px;min-width:0;overflow:hidden}
.s936bl-clip{display:flex;border-radius:6px;overflow:hidden;min-width:3px}
.s936bl-clip canvas{height:100%}
.s936bl-track.is-mute{opacity:.4}
.s936bl-live{display:flex;height:42px;background:rgba(226,75,74,.18);border-radius:6px}
@media (max-width:620px){.s936bl-head{flex-wrap:wrap}}`;
    document.head.append(s);
  }

  // ── Qué instrumentos hay en un bloque ──
  const soon = (o) => ((read()[o.key] || {})[o.from]) || [];
  function put(o, inst) { const all = read(), k = all[o.key] || (all[o.key] = {}), l = k[o.from] || (k[o.from] = []); if (!l.includes(inst)) l.push(inst); write(all); }
  function drop(o, inst) {
    const all = read(), k = all[o.key]; if (!k || !k[o.from]) return; k[o.from] = k[o.from].filter((x) => x !== inst);
    if (!k[o.from].length) delete k[o.from]; if (!Object.keys(k).length) delete all[o.key]; write(all);
  }
  const lanesOf = (o, parts) => { const on = new Set([...Object.keys(parts), ...soon(o)]), order = T().listInstruments().map((i) => i.id), at = (x) => { const v = T().laneInfo(x).voice; return v ? (Number(x.slice(3)) || 1) - 100 : order.indexOf(x); }; return [...on].sort((a, b) => at(a) - at(b)); };

  const pic = (inst, cls) => { const i = el(cls === undefined ? 'span' : 'i', cls === undefined ? 's936bl-pic' : cls); if (root.Studio936Iconos) i.append(root.Studio936Iconos.art(inst)); else i.textContent = T().laneInfo(inst).icon; return i; };
  // ¿Se puede oír algo de esto en este equipo? Lo que no tiene sonido no debe verse como si lo tuviera.
  const heard = (parts) => Promise.all(parts.map((p) => T().getTakeBuffer(p.take))).then((l) => l.some(Boolean));

  // La onda de un canal en esos compases, alineada con ellos.
  function track(parts, info, cols) {
    const box = el('div', 's936bl-track'); box.style.backgroundSize = 100 / cols + '% 100%';
    rows(parts).forEach((line) => {
      const r = el('div', 's936bl-take'); let end = 0;
      line.forEach((p) => {
        const c = el('div', 's936bl-clip'), cv = el('canvas'); c.style.flex = '0 0 ' + p.len / cols * 100 + '%'; c.style.marginLeft = Math.max(0, p.at - end) / cols * 100 + '%'; c.style.backgroundColor = info.color; end = p.at + p.len; c.append(cv); r.append(c);
        T().getTakeBuffer(p.take).then((b) => {
          if (!b) { c.classList.add('is-none'); c.title = 'El sonido de esta grabación no está en este equipo'; cv.remove(); if (p.len >= .5) c.append('Sin audio'); return; }
          let w = 0; new ResizeObserver(() => { const n = Math.round(c.clientWidth); if (n && n !== w) { w = n; T().drawSlice(cv, b, p, n); cv.style.height = '42px'; } }).observe(c);
        });
      });
      box.append(r);
    });
    if (!parts.length) box.append(el('div', 's936bl-take'));
    else heard(parts).then((yes) => { if (yes) return; const m = el('div', 's936bl-none', 'Aquí hay ' + (parts.length === 1 ? 'una grabación' : 'grabaciones') + ', pero el sonido no está en este equipo.'); m.setAttribute('role', 'note'); box.style.background = 'none'; box.replaceChildren(m); });
    return box;
  }

  // ── Dibujo ──
  function mount(row, o) { if (!T()?.blockParts) return; styles(); const box = el('div', 's936bl'); box.dataset.block = id(o); box._o = o; row.append(box); draw(box); }
  const redraw = (key) => document.querySelectorAll('.s936bl').forEach((b) => { if (!key || b.dataset.block === key) draw(b); });
  function draw(box) {
    const o = box._o, me = id(o), parts = T().blockParts(o.key, o.from, o.bars), lanes = lanesOf(o, parts), open = opened.has(me), busy = !!rec, where = 'compases ' + (o.from + 1) + ' a ' + (o.from + o.bars) + ' de ' + o.label;
    box.replaceChildren(); const line = el('div', 's936bl-line');
    // Un solo control a la vez: cerrado, los dibujos de lo que suena; abierto, los canales con su nombre y, debajo de ellos, el «+».
    const add = button('+', 'Agregar un instrumento en los ' + where, () => { if (choosing.has(me)) choosing.delete(me); else choosing.add(me); draw(box); }, choosing.has(me) ? 'is-on' : 'is-quiet'); add.setAttribute('aria-expanded', String(choosing.has(me))); add.disabled = busy;
    const flip = () => { if (open) opened.delete(me); else opened.add(me); choosing.delete(me); draw(box); }, fold = (open ? 'Esconder' : 'Ver') + ' los instrumentos de los ' + where;
    if (!lanes.length) line.append(add);
    else if (open) { const b = el('button', 's936bl-fold', 'Instrumentos ▴'); b.type = 'button'; b.title = fold; b.setAttribute('aria-label', fold); b.setAttribute('aria-expanded', 'true'); b.onclick = flip; line.append(b); }
    else {
      const what = el('button', 's936bl-what'); what.type = 'button'; what.setAttribute('aria-expanded', 'false'); what.title = fold; what.setAttribute('aria-label', fold);
      lanes.forEach((x) => { const i = pic(x, parts[x] ? '' : 'is-soon'); what.append(i); if (parts[x]) heard(parts[x]).then((yes) => i.classList.toggle('is-soon', !yes)); }); what.append(el('span', '', '▾')); what.onclick = flip; line.append(what);
    }
    if (undo === me) line.append(button('Deshacer', 'Recuperar lo que quitaste', () => { undo = ''; T().undoTracks(); redraw(); }));
    const end = el('div', 's936bl-end'), play = (loop) => (b) => { const on = b.classList.contains('is-on'); chart().stopChartRhythmConsole({}); if (on || !chart().practice.start(o.key, loop, { from: o.from, bars: o.bars })) return; b.classList.add('is-on'); b.textContent = '■'; };
    [['▶', 'Tocar los ' + where, false], ['↻', 'Repetir los ' + where, true]].forEach(([t, title, loop]) => { const b = button(t, title, play(loop)); b.dataset.sheetPlay = t; b.disabled = busy; end.append(b); }); line.append(end); box.append(line);

    if (open) lanes.forEach((x) => box.append(lane(o, x, parts[x] || [])));
    if (open && lanes.length) { const more = el('div', 's936bl-more'); more.append(add); box.append(more); }
    if (choosing.has(me)) {
      const pick = el('div', 's936bl-pick'); T().listInstruments().forEach((i) => {
        let inst = i.id; if (inst === 'voz') { let n = 1; while (lanes.includes(inst)) inst = 'voz' + ++n; } if (lanes.includes(inst)) return; const info = T().laneInfo(inst);
        pick.append(button(info.icon + ' ' + info.label, 'Poner ' + info.label + ' en este bloque', () => { put(o, inst); choosing.delete(me); opened.add(me); undo = ''; draw(box); }));
      }); if (root.Studio936Traer) pick.append(button('📂 Traer archivo', 'Traer un audio o un MIDI desde este compás', () => { choosing.delete(me); draw(box); root.Studio936Traer.open({ key: o.key, bar: o.from }); }, 'is-file')); box.append(pick); requestAnimationFrame(() => pick.scrollIntoView({ block: 'nearest' }));
    }
  }
  function lane(o, inst, parts) {
    const info = T().laneInfo(inst), box = el('div', 's936bl-lane'), head = el('div', 's936bl-head'), mine = rec && rec.me === id(o) && rec.inst === inst, mute = T().laneMuted(inst); box.dataset.inst = inst;
    const name = el('div', 's936bl-name'); name.append(pic(inst), el('span', '', info.label)); head.append(name);
    if (mine) { rec.say = el('span', 's936bl-hint', rec.text); rec.say.setAttribute('role', 'status'); head.append(rec.say); } else if (!parts.length) head.append(el('span', 's936bl-hint', 'Usa audífonos para que no se grabe lo que suena.'));
    const end = el('div', 's936bl-end');
    if (mine) end.append(button('■ Parar', 'Parar la grabación', finish, 'is-rec is-on'));
    else {
      const r = button('● ' + (parts.length ? 'Grabar otra vez' : 'Grabar'), 'Grabar ' + info.label + ' en estos compases. Cuenta 1, 2, 3, 4 y para solo', () => record(o, inst), 'is-rec'); r.disabled = !!rec; end.append(r);
      if (info.sing) { const c = button('Cantarlo', 'Cantarlo y que suene con ' + info.label, () => root.Studio936Cantalo.open({ lane: inst, key: o.key, bar: o.from })); c.disabled = !!rec; end.append(c); }
      if (parts.length) { const m = button(mute ? '🔇' : '🔊', (mute ? 'Volver a oír ' : 'Callar ') + info.label + ' en toda la canción', () => { T().setLaneMute('', inst, !mute); redraw(); }, mute ? 'is-on' : ''); end.append(m); }
      const x = button('✕', 'Quitar ' + info.label + ' de este bloque', () => { drop(o, inst); if (parts.length) { undo = id(o); T().cutBlock(o.key, inst, o.from, o.bars); } redraw(id(o)); }); x.disabled = !!rec; end.append(x);
    }
    head.append(end); box.append(head);
    if (mine) { const t = el('div', 's936bl-track'); t.style.backgroundSize = 100 / o.cols + '% 100%'; const live = el('div', 's936bl-live'); live.style.width = '0'; t.style.minHeight = '42px'; t.append(live); rec.live = live; box.append(t); }
    else { const t = track(parts, info, o.cols); if (mute) t.classList.add('is-mute'); box.append(t); }
    return box;
  }

  // ── Grabar esos compases ──
  const TAP = "registerProcessor('s936-tap', class extends AudioWorkletProcessor{process(i){const x=i[0][0];if(x)this.port.postMessage({t:currentTime,x:x.slice()});return true}})";
  let tapReady = null;
  // Oye un nodo muestra por muestra, en el reloj de audio. Devuelve cómo dejar de oírlo. También lo usan las capas (js/capas.js).
  async function listen(ctx, node, got) {
    if (!tapReady) { const url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })); tapReady = ctx.audioWorklet.addModule(url).catch((e) => { tapReady = null; throw e; }); } await tapReady;
    const tap = new AudioWorkletNode(ctx, 's936-tap', { numberOfOutputs: 1 }), hush = ctx.createGain(); hush.gain.value = 0; node.connect(tap); tap.connect(hush); hush.connect(ctx.destination); tap.port.onmessage = (e) => got(e.data);
    return () => { tap.port.onmessage = null; [tap, hush].forEach((n) => { try { n.disconnect(); } catch (_) {} }); };
  }
  function tick(ctx, when, strong) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = strong ? 1500 : 1000; g.gain.setValueAtTime(.22, when); g.gain.exponentialRampToValueAtTime(.001, when + .07); o.connect(g); g.connect(root.__studio936MasterBus || ctx.destination); o.start(when); o.stop(when + .08); }
  const say = (t) => { if (rec) { rec.text = t; if (rec.say) rec.say.textContent = t; } };
  async function record(o, inst) {
    if (rec || T().isRecordingActive()) return; const ctx = root.__studio936AudioCtx, me = id(o);
    chart().stopChartRhythmConsole({}); root.Studio936AppBridge?.stopPlayback?.();
    const run = rec = { o, me, inst, chunks: [], timers: [], text: 'Abriendo el micrófono…', state: 'cuenta', info: T().laneInfo(inst) }; undo = ''; opened.add(me); redraw();
    try {
      if (!ctx || !navigator.mediaDevices?.getUserMedia) throw 0; ctx.resume();
      run.stream = root.Studio936Entrada ? await root.Studio936Entrada.open({ title: '¿Por dónde entra «' + run.info.label + '»?' }) : await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (!run.stream) { release(run); rec = null; redraw(); return; } // el instrumento, sin que el navegador lo «limpie»
      run.src = ctx.createMediaStreamSource(run.stream); run.off = await listen(ctx, run.src, (c) => { if (rec === run) run.chunks.push(c); });
      if (rec !== run) { run.off(); run.stream.getTracks().forEach((t) => t.stop()); return; }
    } catch (e) { release(run); rec = null; redraw(); alertBox(o, 'No se pudo abrir el micrófono. Dale permiso al navegador y prueba otra vez.'); return; }
    const beat = 60 / chart().getCurrentChartBpm(), t0 = ctx.currentTime + .1; run.beat = beat; run.seconds = o.bars * 4 * beat;
    for (let i = 0; i < COUNT; i++) { tick(ctx, t0 + i * beat, !i); run.timers.push(setTimeout(() => say('Prepárate: ' + (i + 1)), (i * beat + .1) * 1000)); }
    run.timers.push(setTimeout(() => {
      T().skipLane(inst); // lo que se va a reemplazar no suena mientras se graba
      const began = () => { run.at = ctx.currentTime + .03; }; root.addEventListener('studio936:chart-practice-start', began, { once: true });
      const ok = chart().practice.start(o.key, false, { from: o.from, bars: o.bars }); root.removeEventListener('studio936:chart-practice-start', began);
      if (!ok || !run.at) run.at = ctx.currentTime + .03;
      // Lo que se oye sale un poco tarde, y uno toca con lo que oye: se corre lo mismo para que caiga en su tiempo.
      run.late = Math.min(.25, (ctx.outputLatency || ctx.baseLatency || 0) + (Number(run.stream.getAudioTracks()[0]?.getSettings?.().latency) || 0)); run.state = 'graba';
      run.meter = setInterval(() => { const t = ctx.currentTime - run.at; say('Grabando: compás ' + Math.min(o.bars, Math.floor(Math.max(0, t) / beat / 4) + 1) + ' de ' + o.bars); if (run.live) run.live.style.width = Math.min(1, Math.max(0, t) / run.seconds) * o.bars / o.cols * 100 + '%'; if (t >= run.seconds + run.late + .06) finish(); }, 60);
    }, (COUNT * beat + .1 - .03) * 1000));
  }
  function release(run) { run.timers.forEach(clearTimeout); clearInterval(run.meter); T().skipLane(null); run.off?.(); try { run.src?.disconnect(); } catch (_) {} run.stream?.getTracks().forEach((t) => t.stop()); }
  // Para sola al llegar al final; si se para antes, queda lo que se alcanzó a tocar. En el conteo, se cancela.
  async function finish() {
    const run = rec; if (!run || run.state === 'guarda') return; const { o, inst } = run, ctx = root.__studio936AudioCtx, was = run.state; run.state = 'guarda';
    const got = was === 'graba' ? Math.min(run.seconds, ctx.currentTime - run.at - run.late) : 0; release(run); chart().stopChartRhythmConsole({});
    if (got < .3) { rec = null; redraw(); return; }
    const x = trim(run.chunks, ctx.sampleRate, run.at + run.late, got), buffer = ctx.createBuffer(1, x.length, ctx.sampleRate); buffer.copyToChannel(x, 0); rec = null;
    let peak = 0; for (let i = 0; i < x.length; i += 7) peak = Math.max(peak, Math.abs(x[i]));
    if (peak < .002) { redraw(); alertBox(o, 'No llegó sonido. Revisa el micrófono o la entrada del Flow 8.'); return; }
    try { drop(o, inst); await T().addBlockTake(o.key, inst, buffer, o.from, o.bars); } catch (e) { console.warn('[Bloques]', e); put(o, inst); redraw(); alertBox(o, 'No se pudo guardar la grabación. Prueba otra vez.'); }
  }
  function alertBox(o, text) { const b = document.querySelector('.s936bl[data-block="' + CSS.escape(id(o)) + '"]'); if (!b) return; const m = el('div', 's936bl-hint', text); m.setAttribute('role', 'alert'); b.append(m); }
  document.addEventListener('keydown', (e) => { if (rec && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(); } }, true);

  // Al mover o quitar partes, lo puesto en cada bloque se va con su parte.
  root.Studio936Bloques = { listen, trim, mount, track, remap: (fn) => write(fn(read())), recording: () => !!rec };
})(typeof window !== 'undefined' ? window : globalThis);
