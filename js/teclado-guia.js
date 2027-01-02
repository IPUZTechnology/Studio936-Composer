// Tocar la melodía con un teclado de verdad y que quede escrita en Letra y melodía. Entra por USB (MIDI) o por sonido
// (Flow 8, cable o micrófono, con el mismo oído de Cántalo). También sirven las teclas del computador y las de la pantalla.
// La letra de la parte va arriba, en sílabas: cada nota se lleva la que sigue (js/letra.js).
// «Paso a paso»: cada tecla escribe una nota con la figura elegida. «A tiempo»: se toca con el metrónomo y se ajusta sola al compás.
(function (root) {
  'use strict';
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
  const FIG = [[4, 'Redonda'], [2, 'Blanca'], [1, 'Negra'], [.5, 'Corchea'], [.25, 'Semi']], LEN = [.25, .5, 1, 1.5, 2, 3, 4], NAMES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
  const PC = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14 };
  const CSS = `.s936tk{position:fixed;left:0;right:0;bottom:0;z-index:100010;display:flex;flex-direction:column;gap:10px;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:#0b0f10;border-top:1px solid rgba(0,255,204,.35);box-shadow:0 -18px 50px rgba(0,0,0,.6);color:#e8f4f2;font-size:13px}
.s936tk-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.s936tk-bar b{font-size:15px}.s936tk-say{flex:1;min-width:180px;color:#a9bcb8;line-height:1.35}
.s936tk button,.s936tk select{font:inherit;color:#e8f4f2;background:#151b1d;border:1px solid rgba(255,255,255,.14);border-radius:9px;min-height:38px;padding:0 12px;cursor:pointer}.s936tk button:focus-visible,.s936tk select:focus-visible{outline:2px solid #00ffcc;outline-offset:2px}.s936tk button:disabled{opacity:.4;cursor:default}
.s936tk .is-on{background:#00ffcc;border-color:#00ffcc;color:#04110e;font-weight:700}.s936tk .is-rec{background:#e24b4a;border-color:#e24b4a;color:#fff;font-weight:700}.s936tk-group{display:flex;gap:4px}
.s936tk .s936tk-keys{display:flex;touch-action:none;user-select:none;-webkit-user-select:none}
.s936tk .s936tk-keys .keyboard{display:flex;flex:1 1 auto!important;min-width:0!important;width:100%;height:clamp(110px,20vh,190px)!important;min-height:0!important;transform:none!important;filter:none}
.s936tk .s936tk-keys .key.white{flex:1 1 0;width:auto!important;min-width:0}.s936tk .s936tk-keys .key.black{flex:0 0 var(--negra)!important;width:var(--negra)!important;margin:0 calc(var(--negra) / -2)!important}.s936tk .s936tk-keys .key.fuera{display:none}
.s936tk [hidden]{display:none!important}.s936tk-letra{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:12px;background:#11171a}.s936tk-line{display:flex;flex-wrap:wrap;align-items:center;gap:4px 2px}.s936tk-line+.s936tk-line{opacity:.55}
.s936tk .s936tk-line button{min-height:36px;padding:0 3px;border:0;border-radius:8px;background:none;color:#e8f4f2;font-size:19px;font-weight:650}.s936tk .s936tk-line button.fin{margin-right:9px}.s936tk .s936tk-line button.ya{color:#6fcdb9}.s936tk .s936tk-line button.va{background:#ffe066;color:#0b0f10;padding:0 8px}.s936tk .s936tk-line+.s936tk-line button{font-size:15px;min-height:28px}
.s936tk-tools{display:flex;flex-wrap:wrap;gap:6px}
.s936tk-golpes{display:flex;flex:1;gap:8px;min-width:0}.s936tk .s936tk-golpes button{flex:1 1 0;min-width:0;min-height:clamp(110px,20vh,170px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:8px 4px;border-radius:14px;font-size:15px;line-height:1.15;text-align:center;background:#1b1410;border-color:#8a5a2c;touch-action:none}.s936tk .s936tk-golpes .es-hembra{background:#14181f;border-color:#3d6f8c}.s936tk-golpes kbd{font:600 12px inherit;color:#a9bcb8}@media(hover:none){.s936tk-golpes kbd{display:none}}@media(max-width:700px){.s936tk .s936tk-golpes button{font-size:13px}}
.key.is-down{background:var(--accent,#00ffcc)!important;color:#000}`;
  let box = null, S = null, midi = null, ports = [], held = new Map(), undo = [], rec = null, ui = {};
  const P = () => root.Studio936Pentagram, TR = () => root.Studio936TrackRecorder, now = () => root.__studio936AudioCtx ? root.__studio936AudioCtx.currentTime : 0, bpm = () => Number(root.Studio936AppBridge?.getBpm?.()) || 95, part = () => S.parts.find((p) => p.key === S.key) || S.parts[0];
  const mano = () => (S && S.lane && root.Studio936Bongos?.es(TR().guideInstrument(S.key)) ? root.Studio936Bongos : null); // un bongó: cinco golpes en vez de un piano
  const say = (t) => { if (ui.say) ui.say.textContent = t; }, name = (m) => mano()?.nombre(m) || NAMES[m % 12] + ' ' + (Math.floor(m / 12) - 1), N = () => root.Studio936Compas?.n?.() || 4, total = () => part().bars * N(); // N: negras por compás
  // ── La letra ──
  const L = () => root.Studio936Letra, words = () => (S.letra === false || S.lane || !L() ? [] : S.syl && S.sylKey === S.key ? S.syl : (S.sylKey = S.key, S.syl = L().of(S.key)));
  const nextSyl = () => (S.pick != null ? S.pick : L().next(P().getNotes(S.key), words(), rec ? rec.start : S.at) + (rec ? rec.sung || 0 : 0));
  function change(fn, done, no) { const l = fn(P().getNotes(S.key), words(), S.at); if (!l) { say(no); return; } keep(); P().setNotes(S.key, l); S.pick = null; say(done); paint(); }
  const others = () => { if (S.lane) return []; const type = S.key.replace(/__occ\d+$/, ''); return S.parts.filter((p) => p.key !== S.key && p.key.replace(/__occ\d+$/, '') === type); };
  function copyTo(p) { undo.push({ key: p.key, notes: JSON.parse(JSON.stringify(P().getNotes(p.key))), at: S.at, back: S.key }); P().setNotes(p.key, JSON.parse(JSON.stringify(P().getNotes(S.key).filter((n) => n.bar < p.bars)))); say('La melodía y su letra quedaron también en ' + p.label + '.'); paint(); }
  function lyric() {
    const syl = words(), notes = P().getNotes(S.key), k = syl.length ? nextSyl() : 0, line = syl.length ? syl[Math.min(k, syl.length - 1)].line : 0, last = syl.length ? syl[syl.length - 1].line : 0; ui.letra.hidden = !syl.length && !(notes.length && others().length); ui.letra.replaceChildren(); if (ui.letra.hidden) return;
    [line, line + 1].filter((n) => syl.length && n <= last).forEach((n) => { const r = el('div', 's936tk-line'); syl.forEach((q, i) => { if (q.line !== n) return; const b = el('button', (i === k ? 'va' : i < k ? 'ya' : '') + (q.join ? '' : ' fin'), q.text + (q.join ? '-' : '')); b.type = 'button'; b.title = 'Seguir desde «' + q.text + '»'; b.setAttribute('aria-label', b.title); if (i === k) b.setAttribute('aria-current', 'true'); b.disabled = !!rec; b.onclick = () => { S.pick = i; b.blur(); say('La próxima nota lleva «' + q.text + '».'); lyric(); }; r.append(b); }); ui.letra.append(r); });
    if (rec) return; const tools = el('div', 's936tk-tools'), add = (t, title, run) => { const b = el('button', '', t); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.onclick = () => { b.blur(); run(); }; tools.append(b); };
    if (syl.length && notes.some((n) => n.syllable)) {
      add('Alargar', 'La última nota sigue en la misma sílaba', () => change(L().hold, 'Esa nota alarga la sílaba anterior.', 'Primero toca dos notas: la segunda alarga la sílaba de la primera.')); add('Juntar', 'La última nota lleva también la sílaba que sigue', () => change(L().joinNext, 'Las dos sílabas quedaron en la misma nota.', 'Primero toca una nota con su sílaba.'));
    } else if (syl.length && notes.length) add('Poner la letra a estas notas', 'Una sílaba por nota, en orden', () => change((l, y) => L().give(l, y, l.map((n) => n.bar * N() + n.beat), 0), 'La letra quedó puesta. Si una sílaba lleva varias notas, usa Alargar.', ''));
    if (notes.length) others().forEach((p) => { const full = P().getNotes(p.key).length; add((full ? 'Reemplazar en ' : 'Copiar a ') + p.label, 'La misma melodía y letra en ' + p.label + (full ? ', en lugar de la que tiene' : ''), () => copyTo(p)); }); if (tools.childElementCount) ui.letra.append(tools);
  }
  const changed = () => { root.dispatchEvent(new CustomEvent('studio936:guide-cursor')); };

  // Escribe una nota quitando lo que hubiera en su lugar; la sílaba que ya estaba ahí se queda.
  function place(list, at, dur, m) {
    const bar = Math.floor(at / N() + 1e-6), beat = +(at - bar * N()).toFixed(4), d = Math.min(dur, N() - beat), over = list.filter((n) => { const s = n.bar * N() + n.beat; return s < at + d - 1e-6 && s + n.duration > at + 1e-6; }), word = over.find((n) => Math.abs(n.bar * N() + n.beat - at) < 1e-6);
    const kept = list.filter((n) => !over.includes(n)).concat(over.filter((n) => n.bar * N() + n.beat < at - 1e-6).map((n) => ({ ...n, duration: at - n.bar * N() - n.beat })));
    return { list: kept.concat({ bar, beat, duration: d, midi: m, syllable: word?.syllable || '' }).sort((a, b) => a.bar - b.bar || a.beat - b.beat), dur: d };
  }
  function keep() { undo.push({ key: S.key, notes: JSON.parse(JSON.stringify(P().getNotes(S.key))), at: S.at }); if (undo.length > 60) undo.shift(); }
  // Lo tocado a tiempo, ajustado a la rejilla. Cada nota llega como mucho hasta la que sigue.
  function quantize(played, grid, max) {
    const q = played.map((n) => ({ at: Math.max(0, Math.round(n.at / grid) * grid), dur: n.dur, midi: n.midi })).filter((n) => n.at < max).sort((a, b) => a.at - b.at || b.midi - a.midi), out = [];
    q.forEach((n) => { if (!out.length || out[out.length - 1].at !== n.at) out.push(n); });
    return out.map((n, i) => { const room = Math.min((out[i + 1] ? out[i + 1].at : max) - n.at, N() - n.at % N()), near = LEN.filter((l) => l <= room + 1e-6 && l >= Math.min(grid, room)); return { ...n, dur: near.reduce((a, b) => (Math.abs(b - n.dur) < Math.abs(a - n.dur) ? b : a), near[0] || room) }; });
  }

  // mudo: la nota llegó por sonido, así que ya se está oyendo en el teclado de verdad.
  function down(m, vel, mudo) {
    if (!box || m < 36 || m > 96) return; if (held.has(m)) up(m);
    const h = mudo ? null : P().playNote(m, 8, 0, { inst: TR().guideInstrument(S.key), volume: .35 + (vel == null ? .7 : vel) * .5 }), o = { h, at: now() }; held.set(m, o); light(m, true);
    if (rec) { o.rec = !mudo; if (now() > rec.t0 - .3) { rec.sung = (rec.sung || 0) + 1; lyric(); } return; }
    if (S.mode !== 'paso') { say(name(m) + '. Pulsa Grabar para que quede escrita.'); return; }
    if (S.at >= total()) { say('Esa parte ya está llena. Elige otra o vuelve atrás con ◀.'); return; }
    keep(); const r = place(P().getNotes(S.key), S.at, S.fig, m); const syl = words(), k = syl.length ? nextSyl() : 0, sung = syl[k]; P().setNotes(S.key, sung ? L().give(r.list, syl, [S.at], k) : r.list); S.pick = null; S.at += r.dur; say(name(m) + (sung ? ' con «' + sung.text + '»' : ' escrita') + '. Sigue ' + where() + '.'); paint();
  }
  function up(m) {
    const o = held.get(m); if (!o) return; held.delete(m); light(m, false); try { o.h && o.h.stop(now() + .02); } catch (_) {}
    if (rec && o.rec) { const spb = 60 / rec.bpm, at = (o.at - rec.t0) / spb; if (at > -.4) rec.notes.push({ at: Math.max(0, at), dur: (now() - o.at) / spb, midi: m }); }
  }
  const where = () => (S.at >= total() ? 'el final de la parte' : 'compás ' + (Math.floor(S.at / N()) + 1) + ', tiempo ' + (Math.floor(S.at % N()) + 1) + (S.at % 1 ? ' y ' + ({ .25: '¼', .5: '½', .75: '¾' }[+(S.at % 1).toFixed(2)] || '') : ''));
  const light = (m, on) => { neck?.enciende(m, on); const k = document.querySelector('#piano .key[data-midi="' + m + '"]') || pads?.querySelector('[data-midi="' + (mano()?.GOLPES.find((g) => g[2] === mano().nombre(m)) || [])[0] + '"]'); if (k) k.classList.toggle('is-down', on); };
  function move(d) { S.pick = null; S.at = Math.max(0, Math.min(total(), S.at + d)); say('Sigue ' + where() + '.'); paint(); }
  function back() { const u = undo.pop(); if (!u) return; S.key = u.back || u.key; S.at = u.at; S.pick = null; P().setNotes(u.key, u.notes); say('Deshecho. Sigue ' + where() + '.'); paint(); }

  function record() {
    if (rec) { finish(); return; }
    const E = root.Studio936AudioEngine, start = Math.floor(S.at / N()) * N() >= total() ? 0 : Math.floor(S.at / N()) * N(); P().playNote(60, .05, 0, { volume: .0001 });
    rec = { bpm: bpm(), notes: [], chunks: [], first: null, start, len: total() - start, next: -N() }; const spb = 60 / rec.bpm; rec.t0 = now() + .15 + N() * spb; S.at = start; paint();
    rec.timer = setInterval(() => {
      const beat = (now() - rec.t0) / spb; while (rec.next < rec.len && rec.next < beat + .5) { if (root.Studio936Compas?.clic(rec.next * 4) ?? 1) E?.playMetronomeClick?.(rec.next % N() === 0, Math.max(now(), rec.t0 + rec.next * spb)); rec.next++; }
      if (beat < 0) say('Entra en ' + Math.ceil(-beat) + '…'); else { const at = rec.start + Math.floor(beat); if (at !== S.at && at < total()) { S.at = at; say('Grabando: ' + where() + '.'); changed(); } if (beat >= rec.len + .15) finish(); }
    }, 40);
  }
  function finish() {
    if (!rec) return; clearInterval(rec.timer); [...held.keys()].forEach(up); const r = rec; rec = null; if (ear) r.notes.push(...listen(r)); const q = quantize(r.notes, S.grid, r.len);
    if (!q.length) { S.at = r.start; say('No tocaste ninguna nota; no cambié nada.'); paint(); return; }
    // Solo se reemplaza lo que cubre lo tocado, compás por compás.
    keep(); const from = r.start / N(), to = Math.floor((r.start + q[q.length - 1].at) / N()), before = P().getNotes(S.key); let list = before.filter((n) => n.bar < from || n.bar > to); q.forEach((n) => { list = place(list, r.start + n.at, n.dur, n.midi).list; });
    list.forEach((n) => { if (!n.syllable) { const w = before.find((b) => b.bar === n.bar && Math.abs(b.beat - n.beat) < 1e-6 && b.syllable); if (w) n.syllable = w.syllable; } });
    // La letra: si se tocó en los mismos tiempos de antes queda igual; si no, una sílaba por nota desde donde iba.
    const syl = words(), at = q.map((n) => r.start + n.at), same = at.every((t) => before.some((b) => Math.abs(b.bar * N() + b.beat - t) < 1e-6)) && before.some((b) => b.syllable && b.bar >= from && b.bar <= to);
    if (syl.length && !same) list = L().give(list, syl, at, S.pick != null ? S.pick : L().next(before, syl, r.start)); S.pick = null;
    P().setNotes(S.key, list); S.at = Math.min(total(), (to + 1) * N()); say(q.length + (q.length === 1 ? ' nota escrita' : ' notas escritas') + '. Si no te gustó, Deshacer y otra vez.'); paint();
  }

  // ── Por sonido: Flow 8, cable o micrófono. Una nota a la vez ──
  let ear = null;
  // El piano de la pantalla es para cuando no hay teclado: con uno conectado se esconde, salvo que se pida lo contrario.
  // Es el piano de la aplicación, el mismo de la pantalla principal: viene a esta barra y al cerrar vuelve a su lugar.
  function piano(here) {
    const k = document.getElementById('piano'), home = document.getElementById('pianoContainer'); if (!k || !home) return; const to = here ? ui.keys : home; if (k.parentNode !== to) to.append(k);
    const lo = !here ? 0 : root.innerWidth < 700 ? 60 : root.innerWidth < 1100 ? 48 : 36, all = [...k.querySelectorAll('.key')]; all.forEach((e) => e.classList.toggle('fuera', Number(e.dataset.midi) < lo)); if (here) k.style.setProperty('--negra', 62 / all.filter((e) => e.classList.contains('white') && !e.classList.contains('fuera')).length + '%'); else k.style.removeProperty('--negra');
  }
  // Con un tiple escogido, arriba o para la melodía, las notas se escriben en su mástil y no en el piano. Se puede cambiar ahí mismo.
  let neck = null, host = null; const mainInst = () => document.getElementById('instrumentSelect')?.value, isTiple = (i) => !!root.Studio936Tiple?.is(i), tiple = () => (!S.lane && isTiple(mainInst())) || isTiple(TR().guideInstrument(S.key)), onNeck = () => tiple() && S.neck !== false;
  function mastil(here) {
    if (!here) { neck?.quitar(); host?.remove(); neck = host = null; return; } if (host) return; const h = host = el('div'); h.style.cssText = 'display:flex;flex:1;min-width:0;min-height:190px'; ui.keys.append(h);
    root.Studio936PantallaAcordes.mastil(h, { inst: 'tiple', desliza: () => S.mode !== 'paso', sube: up, baja: (m) => { if (!S.lane && isTiple(mainInst())) TR().guideDefault('tipleSolo'); down(m); } }).then((n) => { if (host !== h) return n.quitar(); neck = n; setTimeout(tall, 60); }).catch(() => { if (host !== h || !box) return; S.neck = false; showKeys(); say('No pude abrir el mástil. Revisa el internet; mientras tanto, usa el piano.'); });
  }
  let pads = null;
  function golpes(here) {
    if (!here) { pads?.remove(); pads = null; return; } if (pads) return; pads = el('div', 's936tk-golpes'); pads.setAttribute('role', 'group'); pads.setAttribute('aria-label', 'Los golpes del bongó');
    mano().GOLPES.forEach(([m, , n], i) => { const b = el('button', 'key' + (i < 3 ? ' es-macho' : ' es-hembra')); b.type = 'button'; b.dataset.midi = m; b.append(el('b', '', n), el('kbd', '', 'ASDFG'[i])); b.onclick = (e) => { if (!e.detail) { down(m); setTimeout(() => up(m), 120); } }; pads.append(b); }); ui.keys.append(pads);
  }
  const tall = () => { if (box) document.documentElement.style.setProperty('--s936tk-h', box.offsetHeight + 'px'); };
  // Le cambiaron el instrumento al canal: el botón lo dice y, si es un tiple, sale su mástil.
  function lanes() { if (!box || !S.lane) return; ui.inst.textContent = 'Suena con ' + TR().laneInfo(S.lane).label + ' ▾'; showKeys(); }
  function showKeys() { const on = S.keys == null ? !(ear || ui.midiName) : S.keys, hand = !!mano(), nk = !hand && onNeck(), what = hand ? 'bongós' : nk ? 'mástil' : 'piano'; ui.keys.style.display = on ? '' : 'none'; piano(on && !nk && !hand); mastil(on && nk); golpes(on && hand); ui.surf.hidden = hand || !tiple(); ui.surfB.forEach(([v, b]) => { b.classList.toggle('is-on', v === nk); b.setAttribute('aria-pressed', String(v === nk)); }); ui.eye.textContent = (on ? 'Ocultar ' : 'Mostrar ') + what; ui.eye.setAttribute('aria-expanded', String(on)); document.documentElement.style.setProperty('--s936tk-h', box.offsetHeight + 'px'); }
  const status = () => { if (!box) return; showKeys(); const t = ear ? '● Oyendo ' + ear.name : ui.midiName ? '● ' + ui.midiName : ui.no || 'Conecta tu teclado por USB y préndelo'; ui.midi.textContent = t; ui.midi.style.color = ear || ui.midiName ? '#00ffcc' : ''; };
  const detector = () => root.CantaloDetector ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'cantalo/detector.js?v=8'; s.onload = ok; s.onerror = no; document.head.append(s); });
  function deaf() { if (!ear) return; const e = ear; ear = null; try { e.src.disconnect(); e.node.disconnect(); } catch (_) {} e.stream.getTracks().forEach((t) => t.stop()); if (e.now) up(e.now); }
  async function inputs() {
    if (mano()) { ui.from.replaceChildren(new Option('Entra por USB (MIDI)', 'midi')); return; } let l = []; try { l = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications'); } catch (_) {} if (!box) return;
    ui.from.replaceChildren(new Option('Entra por USB (MIDI)', 'midi')); if (!l.length || !l[0].label) ui.from.append(new Option('Entra por sonido (Flow 8 o micrófono)', 'audio:')); else l.forEach((d) => ui.from.append(new Option('Entra por ' + d.label, 'audio:' + d.deviceId))); ui.from.value = ear ? 'audio:' + ear.id : 'midi'; if (ui.from.selectedIndex < 0) ui.from.selectedIndex = 1;
  }
  async function hear(id) {
    deaf(); status(); try {
      P().playNote(60, .05, 0, { volume: .0001 }); await detector(); const c = root.__studio936AudioCtx, stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: id ? { exact: id } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); if (!box) { stream.getTracks().forEach((t) => t.stop()); return; }
      const src = c.createMediaStreamSource(stream), mute = c.createGain(), track = stream.getAudioTracks()[0], set = track.getSettings ? track.getSettings() : {}; mute.gain.value = 0; mute.connect(c.destination); let node;
      try { await c.audioWorklet.addModule('cantalo/worklet.js'); node = new AudioWorkletNode(c, 'grabador'); node.port.onmessage = (e) => sound(e.data.x, e.data.end); } catch (_) { node = c.createScriptProcessor(1024, 1, 1); node.onaudioprocess = (e) => sound(new Float32Array(e.inputBuffer.getChannelData(0)), c.currentTime); }
      src.connect(node); node.connect(mute); ear = { id: set.deviceId || id, name: track.label || 'el sonido', stream, src, node, sr: c.sampleRate, delay: (set.latency || .01) + (c.outputLatency || c.baseLatency || 0), buf: new Float32Array(8192), now: 0, same: 0, last: 0, low: 0, quiet: 0 };
      await inputs(); say('Toca una nota a la vez: la oigo y la escribo.');
    } catch (_) { deaf(); say('No pude abrir esa entrada. Revisa el permiso del micrófono y que el Flow 8 esté conectado.'); inputs(); } status();
  }
  // Una nota nueva es una altura que se sostiene un momento, o la misma tecla cuando el sonido vuelve a saltar.
  function sound(x, end) {
    const e = ear; if (!e) return; e.buf.copyWithin(0, x.length); e.buf.set(x, e.buf.length - x.length); if (rec) { if (rec.first == null) rec.first = end - e.delay - x.length / e.sr; rec.chunks.push(x); }
    e.wait = (e.wait || 0) + x.length; if (e.wait < e.sr * .02) return; e.wait = 0;
    const l = root.CantaloDetector.live(e.buf.subarray(e.buf.length - Math.round(e.sr * .1)), e.sr); let pk = 0; for (let i = e.buf.length - Math.round(e.sr * .025); i < e.buf.length; i++) pk = Math.max(pk, Math.abs(e.buf[i]));
    if (pk < .008) { if (++e.quiet > 3 && e.now) { up(e.now); e.now = 0; } e.last = 0; e.same = 0; e.low = pk; return; } e.quiet = 0;
    if (now() - (e.at || 0) < .16) { e.low = pk; e.hit = false; } else { if (!e.hit && pk > e.low * 1.7 + .01) { e.hit = true; e.hitAt = now(); } e.low = Math.min(pk, e.low * 1.02 + .0005); } const m = l.midi ? Math.round(l.midi) : 0; if (!m) { e.same = 0; e.last = 0; return; } e.same = m === e.last ? e.same + 1 : 1; e.last = m;
    // Tras un golpe se espera a que lo que se analiza (0,1 s) ya no traiga la tecla anterior.
    if (e.hit && now() - e.hitAt < .1) { e.same = 0; return; }
    if (e.same >= 4 && (m !== e.now || e.hit)) { if (e.now) up(e.now); e.now = m; e.at = now(); e.hit = false; e.low = pk; down(m, Math.min(1, pk * 2), true); }
  }
  // Al terminar de grabar se vuelve a oír todo con calma: sale más exacto que en vivo.
  function listen(r) {
    if (r.first == null) return []; let n = 0; r.chunks.forEach((c) => { n += c.length; }); const x = new Float32Array(n); n = 0; r.chunks.forEach((c) => { x.set(c, n); n += c.length; }); if (x.length < ear.sr * .3) return []; const spb = 60 / r.bpm;
    return root.CantaloDetector.analyze(x, ear.sr, { split: .5 }).notes.map((q) => ({ at: (r.first + q.start - r.t0) / spb, dur: q.dur / spb, midi: Math.round(q.pitch) })).filter((q) => q.at > -.4).map((q) => ({ ...q, at: Math.max(0, q.at) }));
  }

  async function connect() {
    if (!navigator.requestMIDIAccess) { ui.no = 'Aquí no entra el USB: usa Chrome en el computador, o entra por sonido'; status(); return; }
    try { midi = midi || await navigator.requestMIDIAccess(); } catch (_) { ui.no = 'Falta el permiso para el teclado USB'; status(); return; } if (!box) return;
    const hook = () => { if (!box) return; ports.forEach((i) => i.removeEventListener('midimessage', onMidi)); ports = [...midi.inputs.values()]; ports.forEach((i) => { i.addEventListener('midimessage', onMidi); if (i.open) i.open(); }); ui.midiName = ports.map((i) => i.name).join(' · '); status(); }; midi.onstatechange = hook; hook();
  }
  // El canal 10 es la batería de los ritmos del teclado: eso no es melodía.
  function onMidi(e) { const [st, n, v] = e.data, c = st & 240; if ((st & 15) === 9 && !mano()) return; if (c === 144 && v) down(n, v / 127); else if (c === 128 || c === 144) up(n); }
  const typing = (t) => t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
  function key(e) {
    if (!box || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return; const m = PC[e.code], dn = e.type === 'keydown'; let used = true;
    if (m != null) { if (!e.repeat) dn ? down(60 + m) : up(60 + m); } else if (!dn) return; else if (e.code === 'ArrowLeft') move(-S.fig); else if (e.code === 'ArrowRight') move(S.fig); else if (e.code === 'Backspace') back(); else if (e.key === 'Escape') close(); else used = false;
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }

  function paint() {
    if (!box) return; const step = S.mode === 'paso', p = part(); ui.modes.forEach(([m, b]) => { b.classList.toggle('is-on', S.mode === m); b.setAttribute('aria-pressed', String(S.mode === m)); b.disabled = !!rec; });
    ui.figs.style.display = ui.rest.style.display = step ? '' : 'none'; ui.grid.style.display = ui.rec.style.display = step ? 'none' : ''; ui.figB.forEach(([d, b]) => b.classList.toggle('is-on', d === S.fig)); ui.part.value = p.key; ui.part.disabled = !!rec; ui.undo.disabled = !undo.length || !!rec;
    ui.rec.textContent = rec ? '■ Terminar' : '● Grabar'; ui.rec.classList.toggle('is-rec', !!rec); ui.words.classList.toggle('is-on', S.letra !== false); ui.words.setAttribute('aria-pressed', String(S.letra !== false)); ui.words.disabled = !!rec; ui.words.hidden = !!S.lane; lyric(); document.documentElement.style.setProperty('--s936tk-h', box.offsetHeight + 'px'); changed();
  }
  function open(where) {
    const parts = P().parts(); if (!parts.length) { P().openBigEditor(null, 0, null); return; }
    close(); const lane = (where && where.lane) || '', R = root.Studio936Papeles; if (lane) { parts.forEach((p) => { p.key = R.keyOf(p.key, lane); }); where = { ...where, key: R.keyOf(where.key || '', lane) }; } // un músico (js/papeles.js): lo que se toca queda en sus propias notas, sin letra
    // by: por dónde entran las notas, si se escogió en la ventana del instrumento (escoger/src/papel.jsx).
    S = Object.assign({ mode: 'paso', fig: 1, grid: .5 }, S || {}, { parts, at: 0, pick: null, syl: null, lane }); const by = (where && where.by) || ''; if (by) { S.keys = by === 'pantalla' ? true : null; S.mode = by === 'oido' ? 'tiempo' : 'paso'; } S.key = (where && where.key && parts.some((p) => p.key === where.key) && where.key) || (parts.some((p) => p.key === S.key) ? S.key : parts[0].key); undo = [];
    // Empieza donde se acaba lo que ya está escrito, para seguir y no borrar.
    const n = P().getNotes(S.key), end = n.reduce((a, q) => Math.max(a, q.bar * N() + q.beat + q.duration), 0); S.at = end < total() ? end : 0;
    if (!document.getElementById('s936tk-css')) { const s = el('style'); s.id = 's936tk-css'; s.textContent = CSS; document.head.append(s); }
    box = el('section', 's936tk'); box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Tocar la melodía'); const btn = (t, run, l) => { const b = el('button', '', t); b.type = 'button'; if (l) { b.title = l; b.setAttribute('aria-label', l); } b.onclick = () => { run(); b.blur(); }; return b; }, group = (...k) => { const g = el('div', 's936tk-group'); g.append(...k); return g; };
    const top = el('div', 's936tk-bar'), low = el('div', 's936tk-bar'); ui = {}; ui.part = el('select'); ui.part.setAttribute('aria-label', 'Parte de la canción'); parts.forEach((p) => ui.part.append(new Option(p.label, p.key))); ui.part.onchange = () => { S.key = ui.part.value; S.at = 0; S.pick = null; ui.part.blur(); say('Sigue ' + where_() + '.'); paint(); };
    ui.inst = lane ? btn('Suena con ' + TR().laneInfo(lane).label + ' ▾', () => TR().playerSound(lane, ui.inst)) : TR().guideSoundButton('');
    ui.modes = [['paso', btn('Paso a paso', () => { S.mode = 'paso'; say('Elige la figura y toca: cada tecla escribe una nota.'); paint(); })], ['tiempo', btn('A tiempo', () => { S.mode = 'tiempo'; say('Pulsa Grabar, espera el compás de conteo y toca.'); paint(); })]];
    ui.from = el('select'); ui.from.setAttribute('aria-label', 'Por dónde entra tu teclado'); ui.from.append(new Option('Entra por USB (MIDI)', 'midi')); ui.from.onchange = () => { const v = ui.from.value; ui.from.blur(); if (v === 'midi') { deaf(); status(); say('Toca en tu teclado: cada nota queda escrita.'); } else hear(v.slice(6)); };
    ui.midi = el('span', '', 'Buscando teclado…'); top.append(el('b', '', lane ? (mano() ? 'Los golpes de ' : 'Las notas de ') + TR().laneInfo(lane).label : 'Tocar la melodía'), ui.from, ui.part, group(...ui.modes.map((m) => m[1])), ui.inst, ui.say = el('span', 's936tk-say'), ui.midi, btn('✕', close, 'Cerrar')); ui.say.setAttribute('role', 'status');
    ui.figB = FIG.map(([d, t]) => [d, btn(t, () => { S.fig = d; paint(); })]); ui.figs = group(...ui.figB.map((f) => f[1])); ui.rest = btn('Silencio', () => { if (S.at < total()) move(Math.min(S.fig, N() - S.at % N())); }, 'Dejar un silencio y seguir'); ui.rec = btn('● Grabar', record);
    ui.grid = el('select'); ui.grid.setAttribute('aria-label', 'Ajustar a'); [[.5, 'Ajustar a corcheas'], [.25, 'Ajustar a semicorcheas'], [1, 'Ajustar a negras']].forEach(([v, t]) => ui.grid.append(new Option(t, v))); ui.grid.value = S.grid; ui.grid.onchange = () => { S.grid = Number(ui.grid.value); ui.grid.blur(); };
    ui.words = btn('Con letra', () => { S.letra = S.letra === false; S.pick = null; paint(); }, 'Que cada nota se lleve una sílaba de la letra'); ui.undo = btn('Deshacer', back); ui.eye = btn('Ocultar piano', () => { S.keys = ui.keys.style.display === 'none'; showKeys(); }); low.append(ui.figs, ui.rest, ui.rec, ui.grid, group(btn('◀', () => move(-(S.mode === 'paso' ? S.fig : N())), 'Atrás'), btn('▶', () => move(S.mode === 'paso' ? S.fig : N()), 'Adelante')), ui.undo, ui.words, ui.eye);
    ui.surfB = [[true, btn('En el tiple', () => { S.neck = true; S.keys = true; showKeys(); })], [false, btn('En el piano', () => { S.neck = false; S.keys = true; showKeys(); })]]; ui.surf = group(...ui.surfB.map((x) => x[1])); ui.surf.setAttribute('role', 'group'); ui.surf.setAttribute('aria-label', 'Dónde escribes las notas'); low.insertBefore(ui.surf, ui.eye);
    const keys = ui.keys = el('div', 's936tk-keys');
    const touch = new Map(), at = (e) => { const k = document.elementFromPoint(e.clientX, e.clientY)?.closest('.key'); return k && keys.contains(k) ? Number(k.dataset.midi) : null; };
    // Mientras está aquí, sus teclas escriben en el canal en vez de tocar el instrumento de los acordes.
    ['touchstart', 'touchmove', 'mousedown'].forEach((t) => keys.addEventListener(t, (e) => e.stopPropagation(), { capture: true, passive: true }));
    keys.addEventListener('pointerdown', (e) => { const m = at(e); if (m == null) return; e.preventDefault(); e.stopPropagation(); touch.set(e.pointerId, m); down(m); }, true); const off = (e) => { const m = touch.get(e.pointerId); if (m != null) { touch.delete(e.pointerId); up(m); } }; box._off = off; root.addEventListener('pointerup', off); root.addEventListener('pointercancel', off);
    // Deslizar el dedo por las teclas solo suena de corrido al grabar a tiempo; paso a paso escribiría notas sin querer.
    keys.addEventListener('pointermove', (e) => { const old = touch.get(e.pointerId); if (old == null || S.mode === 'paso') return; const m = at(e); if (m != null && m !== old) { up(old); touch.set(e.pointerId, m); down(m); } });
    ui.letra = el('div', 's936tk-letra'); box.append(top, ui.letra, low, keys); document.body.append(box); document.addEventListener('keydown', key, true); document.addEventListener('keyup', key, true); document.documentElement.style.setProperty('--s936tk-h', box.offsetHeight + 'px'); document.body.classList.add('s936tk-open');
    say(S.mode === 'paso' ? 'Elige la figura y toca: cada tecla escribe una nota. Sigue ' + where_() + '.' : 'Pulsa Grabar, espera el compás de conteo y toca.'); root.Studio936AppBridge?.warmInstrument?.(TR().guideInstrument(S.key)); paint(); status(); root.addEventListener('resize', showKeys); root.addEventListener('studio936:guide-changed', showKeys); root.addEventListener('studio936:musicos', lanes); document.getElementById('instrumentSelect')?.addEventListener('change', showKeys); if (by === 'oido') hear(''); else { inputs(); connect(); }
  }
  const where_ = where;
  function close() {
    if (!box) return; if (rec) finish(); deaf(); [...held.keys()].forEach(up); piano(false); mastil(false); golpes(false); root.removeEventListener('resize', showKeys); root.removeEventListener('studio936:guide-changed', showKeys); root.removeEventListener('studio936:musicos', lanes); document.getElementById('instrumentSelect')?.removeEventListener('change', showKeys); ports.forEach((i) => i.removeEventListener('midimessage', onMidi)); ports = []; root.removeEventListener('pointerup', box._off); root.removeEventListener('pointercancel', box._off); document.removeEventListener('keydown', key, true); document.removeEventListener('keyup', key, true); box.remove(); box = null; document.body.classList.remove('s936tk-open'); changed();
    // Los acordes sugeridos se vuelven a mirar con la melodía nueva.
    root.dispatchEvent(new CustomEvent('studio936:section-chords-updated', { detail: { full: true } }));
  }
  root.Studio936Teclado = { open, close, place, quantize, cursor: (k) => (box && S.key === k ? { at: S.at, dur: S.mode === 'paso' ? Math.min(S.fig, N() - S.at % N()) : 1 } : null), isOpen: () => !!box };
})(window);
