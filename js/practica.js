// Practicar a tu gusto: cada quien elige qué ver y qué suena, para ir tocando y cantando.
// Usa el mismo motor, los mismos mapas y la misma orquesta del Chart; aquí solo se muestra grande.
(function (root) {
  'use strict';
  const chart = () => root.Studio936SuiteProChart, engine = () => chart().practice, guide = () => chart().guide;
  const PREFS = 's936_practica_v1', SPEEDS = [.5, .75, .9, 1];
  let ui = null, prefs = { rate: 1, loop: true, see: {}, hear: {} }, menu = '', part = '', song = null, at = -1, playing = false, counting = null, timers = [], lock = null, before = null;
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS) || '{}')); } catch (_) {}
  // Lo que cada quien quiere ver y oír se recuerda. Lo de antes («Solo letra», «Solo instrumento») se respeta.
  const SEE = [['acorde', 'Acorde grande', true], ['sigue', 'El que sigue', true], ['letra', 'Letra', true], ['melodia', 'Melodía en partitura', false], ['grabado', 'Lo grabado', false]];
  if (prefs.view === 'letra') prefs.see = { acorde: false, sigue: false }; else if (prefs.view === 'instrumento') prefs.see = { letra: false }; delete prefs.view;
  const sees = (k) => prefs.see[k] ?? SEE.find((x) => x[0] === k)[2];
  const save = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (_) {} };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (text, title, fn, cls) => { const b = el('button', 's936pr-btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.onclick = fn; return b; };

  // ── Lo que hay que tocar y cantar, tiempo por tiempo ──
  // steps: [{instance, section, bar, beat, chord}]. notes(instance) y lyric(section, bar) traen la letra; text(section), la que no tiene tiempos.
  function score(steps, notes, lyric, text) {
    const chords = [], lines = []; let last = null;
    steps.forEach((s, i) => { const name = s.chord || ''; if (!last || name !== last.name || s.instance !== last.instance) chords.push(last = { at: i, name, instance: s.instance, section: s.section, bar: s.bar, beat: s.beat }); });
    const bars = []; steps.forEach((s, i) => { const b = bars[bars.length - 1]; if (b && b.instance === s.instance && b.bar === s.bar && s.beat > b.beat) b.beat = s.beat; else bars.push({ at: i, instance: s.instance, section: s.section, bar: s.bar, beat: s.beat }); });
    const blocks = []; bars.forEach((b) => { const k = blocks[blocks.length - 1]; if (k && k[0].instance === b.instance && b.bar > k[k.length - 1].bar) k.push(b); else blocks.push([b]); });
    blocks.forEach((block) => {
      const sung = (notes(block[0].instance) || []).filter((n) => String(n.syllable || '').trim()).sort((a, b) => a.bar - b.bar || a.beat - b.beat), words = [];
      if (sung.length) block.forEach((b) => sung.filter((n) => n.bar === b.bar).forEach((n) => { const raw = n.syllable.trim(), join = /-$/.test(raw); words.push({ at: b.at + n.beat, bar: b.bar, text: join ? raw.slice(0, -1) : raw, join }); }));
      else block.forEach((b) => { const l = lyric(b.section, b.bar) || {}; if ((l.beats || []).some(Boolean)) l.beats.forEach((t, i) => t && words.push({ at: b.at + i, bar: b.bar, text: t })); else if (l.text) words.push({ at: b.at, bar: b.bar, text: l.text }); });
      if (words.length) { for (let i = block[0].bar; i <= block[block.length - 1].bar; i += 2) { const w = words.filter((x) => x.bar >= i && x.bar < i + 2); if (w.length) lines.push({ at: w[0].at, words: w }); } return; }
      const free = String(text(block[0].section) || '').split(/\n+/).map((t) => t.trim()).filter(Boolean), size = block.length * 4;
      free.forEach((t, i) => { const start = block[0].at + Math.floor(i * size / free.length); lines.push({ at: start, words: [{ at: start, text: t }] }); });
    });
    return { steps, chords, lines };
  }
  // La línea que se canta en este tiempo: entra un tiempo antes, para alcanzar a leerla.
  const lineAt = (lines, i) => { let n = 0; lines.forEach((l, k) => { if (l.at <= i + 1) n = k; }); return n; };
  const chordAt = (chords, i) => { let n = 0; chords.forEach((c, k) => { if (c.at <= i) n = k; }); return n; };
  if (typeof module !== 'undefined' && module.exports) { module.exports = { score, lineAt, chordAt }; return; }

  function songText(section) {
    try { return (root.Studio936AppBridge?.getEditorState?.()?.lyrics || JSON.parse(localStorage.getItem('studio936ComposerV25SongStructure') || '{}').lyrics || {})[section] || ''; } catch (_) { return ''; }
  }
  const parts = () => { try { return root.Studio936Pentagram.parts(); } catch (_) { return []; } };
  function load() { song = score(engine().steps(part), (k) => root.Studio936Pentagram?.getNotes(k), engine().lyric, songText); at = -1; }

  function styles() {
    if (document.getElementById('s936pr-css')) return; const s = el('style'); s.id = 's936pr-css'; s.textContent = `
.s936pr{position:fixed;inset:0;z-index:99990;display:flex;flex-direction:column;gap:14px;padding:max(14px,env(safe-area-inset-top)) max(20px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left));background:#07090b;color:#e8f4f2;font:500 14px/1.35 Inter,system-ui,sans-serif;overflow:auto}
.s936pr *{box-sizing:border-box}
.s936pr-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px}
.s936pr-group{display:flex;align-items:center;gap:4px}
.s936pr-bpm{padding-left:8px;font-weight:700;color:#9fb3af}
.s936pr-parts{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;flex-shrink:0}
.s936pr-btn,.s936pr select{height:40px;padding:0 13px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:#11171a;color:#dbe9e6;font:700 14px/1 inherit;cursor:pointer;white-space:nowrap;flex-shrink:0}
.s936pr-btn:hover{background:#1a2327}
.s936pr-btn.is-on{border-color:#00ffcc;color:#7dffe0;background:rgba(0,255,204,.12)}
.s936pr-btn.is-main{min-width:118px;border-color:#00ffcc;background:#00ffcc;color:#00201a;font-size:15px}
.s936pr-btn:focus-visible,.s936pr select:focus-visible{outline:2px solid #00ffcc;outline-offset:2px}
.s936pr-stage{flex:1 1 auto;display:flex;flex-direction:column;justify-content:center;gap:clamp(16px,3.5vh,40px);min-height:0}
.s936pr-play{display:flex;align-items:stretch;justify-content:center;gap:clamp(16px,3vw,48px)}
.s936pr-now,.s936pr-next{display:flex;flex-direction:column;gap:10px;min-width:0}
.s936pr-now{flex:0 1 760px}
.s936pr-next{flex:0 1 300px;justify-content:flex-end;opacity:.72}
.s936pr-name{display:flex;align-items:baseline;gap:14px;font-weight:800;color:#fff;line-height:1}
.s936pr-now .s936pr-name{font-size:clamp(44px,8vh,84px)}
.s936pr-next .s936pr-name{font-size:clamp(24px,4vh,38px)}
.s936pr-name small{font:600 14px/1.2 Inter,system-ui,sans-serif;color:#9fb3af}
.s936pr-map{display:flex;flex-direction:column}
.s936pr-map>*{width:100%!important;max-width:none!important}
.s936pr-now .s936-ch-piano-mini,.s936pr-now .s936-ch-fret-mini{height:clamp(170px,30vh,300px)!important;width:100%!important;max-width:none!important}
.s936pr-next .s936-ch-piano-mini,.s936pr-next .s936-ch-fret-mini{height:clamp(80px,14vh,130px)!important;width:100%!important;max-width:none!important}
.s936pr-map .s936-ch-pw{display:flex;align-items:flex-end;justify-content:center}
.s936pr-map .s936-ch-pw b{padding-bottom:8px;font:800 13px/1 Inter,system-ui,sans-serif;color:#00201a}
.s936pr-next .s936-ch-pw b{display:none}
.s936pr-now .s936-ch-fd{width:26px;height:26px}
.s936pr-next .s936-ch-fd{width:13px;height:13px}
.s936pr-now .s936-ch-fm{font-size:20px}
.s936pr-now .s936-ch-string-label-mini{font-size:12px}
.s936pr-next .s936-ch-string-label-mini{display:none}
.s936pr-map .s936-ch-fret-label-outer{font-size:15px!important}
.s936pr-beats{display:flex;gap:8px;height:10px}
.s936pr-beats i{flex:1;border-radius:5px;background:rgba(255,255,255,.12)}
.s936pr-beats i.is-on{background:#ffe066}
.s936pr-words{display:flex;flex-direction:column;gap:12px;text-align:center;align-self:center;max-width:1200px;width:100%}
.s936pr-line{font-weight:750;line-height:1.2;color:#fff;font-size:clamp(28px,5.2vh,56px);text-wrap:balance}
.s936pr-line+.s936pr-line{font-size:clamp(20px,3.4vh,34px);color:#7f938f}
.s936pr-line span.is-on{color:#ffe066}
.s936pr-line span.is-sung{color:#7dffe0}
.s936pr [hidden]{display:none!important}
.s936pr.sin-mapa .s936pr-line{font-size:clamp(36px,8.5vh,92px)}
.s936pr.sin-mapa .s936pr-line+.s936pr-line{font-size:clamp(26px,5.5vh,56px)}
.s936pr.solo-mapa .s936pr-now .s936-ch-piano-mini,.s936pr.solo-mapa .s936pr-now .s936-ch-fret-mini{height:clamp(200px,44vh,440px)!important}
.s936pr.con-hoja .s936pr-now .s936-ch-piano-mini,.s936pr.con-hoja .s936pr-now .s936-ch-fret-mini{height:clamp(130px,20vh,220px)!important}
.s936pr-menu{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px;border-radius:12px;background:#11171a}
.s936pr-menu p{margin:0;flex:1 1 100%;color:#9fb3af;font-size:13px}
.s936pr-menu .s936pr-btn:not(.is-on){color:#8fa5a0}
.s936pr-hoja{display:flex;flex-direction:column;gap:8px;width:100%;max-width:1200px;align-self:center}
.s936pr-hoja .s936-ch-sheetline{pointer-events:none}
.s936pr-cuatro{display:flex;gap:4px}
.s936pr-cuatro i{flex:1;height:5px;border-radius:3px;background:rgba(255,255,255,.12)}
.s936pr-cuatro i.is-on{background:#ffe066}
.s936pr-canal{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#9fb3af}
.s936pr-empty{color:#9fb3af;font-size:17px;text-align:center}
.s936pr-count{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:34vh;font-weight:800;color:#ffe066;background:rgba(7,9,11,.72);pointer-events:none}
.s936pr-count[hidden]{display:none}
@media (max-width:760px){.s936pr-play{flex-direction:column}.s936pr-now,.s936pr-next{flex:0 0 auto}.s936pr-next .s936pr-map{display:none}}`;
    document.head.append(s);
  }

  // El piano con las teclas de verdad (su octava y su inversión), no solo las notas del acorde.
  const NAMES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'], BLACK = [1, 3, 6, 8, 10], isBlack = (m) => BLACK.includes(((m % 12) + 12) % 12);
  function piano(midis) {
    let low = Math.floor(Math.min(...midis) / 12) * 12, high = Math.ceil((Math.max(...midis) + 1) / 12) * 12; if (high - low < 24) high = low + 24;
    const box = el('div', 's936-ch-piano-mini'), whites = []; for (let m = low; m < high; m++) if (!isBlack(m)) whites.push(m); const w = 100 / whites.length;
    for (let m = low; m < high; m++) {
      const black = isBlack(m), hit = midis.includes(m), k = el('div', 's936-ch-pw ' + (black ? 'black-k' : 'white-k') + (hit ? ' hit-k' : '')), i = whites.filter((x) => x < m).length;
      k.style.left = (black ? i * w - w * .3 : i * w) + '%'; k.style.width = (black ? w * .6 : w) + '%'; if (hit) k.append(el('b', '', NAMES[((m % 12) + 12) % 12])); box.append(k);
    }
    return box;
  }
  function map(c) {
    const saved = guide().saved(c.section, c.bar, c.beat), drawn = guide().draw(c.name, saved), midis = (guide().midis(c.name, saved) || []).map(Number).filter(Number.isFinite);
    return drawn.classList.contains('s936-ch-piano-mini') && midis.length ? piano(midis) : drawn;
  }
  function chordBox(host, c, note) {
    host.replaceChildren(); if (!c) return;
    const name = el('div', 's936pr-name', c.name || 'Silencio'); if (note) name.append(el('small', '', note)); host.append(name);
    if (c.name) { const holder = el('div', 's936pr-map'); try { holder.append(map(c)); } catch (e) { console.warn('[Práctica]', e); } host.append(holder); }
  }
  let shown = '';
  function paint() {
    if (!ui) return;
    const i = Math.max(0, at), k = chordAt(song.chords, i), now = song.chords[k], next = song.chords[k + 1] || (prefs.loop ? song.chords[0] : null), id = part + k + guide().sound();
    if (id !== shown) { shown = id; chordBox(ui.now, now); const beats = el('div', 's936pr-beats'); beats.append(el('i'), el('i'), el('i'), el('i')); if (now) ui.now.append(beats); chordBox(ui.next, next === now ? null : next, 'Sigue'); }
    const step = song.steps[i]; ui.now.querySelectorAll('.s936pr-beats i').forEach((d, b) => d.classList.toggle('is-on', at >= 0 && step && b <= step.beat));
    const n = lineAt(song.lines, i), lines = song.lines.slice(n, n + 2);
    if (ui.words.dataset.line !== part + n || !ui.words.childElementCount) {
      ui.words.dataset.line = part + n; ui.words.replaceChildren();
      lines.forEach((l) => { const p = el('div', 's936pr-line'); l.words.forEach((w, x) => { const s = el('span', '', w.text); s.dataset.at = w.at; p.append(s); if (!w.join && x < l.words.length - 1) p.append(' '); }); ui.words.append(p); });
      if (!lines.length) ui.words.append(el('div', 's936pr-empty', 'Esta parte todavía no tiene letra. Escríbela en la fila «Letra y melodía».'));
    }
    if (!song.chords.some((c) => c.name)) ui.now.replaceChildren(el('div', 's936pr-empty', 'Esta parte todavía no tiene acordes.'));
    sheet(step); sing(i);
  }
  // Los 4 compases donde vamos: la melodía escrita y lo que ya está grabado, solo para mirar.
  function sheet(step) {
    const h = ui.sheet; h.hidden = !step || !(sees('melodia') || sees('grabado')); if (h.hidden) { h.dataset.at = ''; return; }
    const from = Math.floor(step.bar / 4) * 4, total = parts().find((p) => p.key === step.instance)?.bars || from + 4, bars = Math.min(4, total - from), id = [step.instance, from, sees('melodia'), sees('grabado')].join();
    if (h.dataset.at !== id) {
      h.dataset.at = id; h.replaceChildren(); const four = el('div', 's936pr-cuatro'); for (let b = 0; b < 4; b++) { const d = el('i'); if (b >= bars) d.style.visibility = 'hidden'; four.append(d); }
      if (sees('melodia')) root.Studio936Pentagram?.renderSheetLine(h, step.instance, { from, bars, cols: 4 }); h.append(four);
      if (sees('grabado')) { const T = root.Studio936TrackRecorder, all = T?.blockParts(step.instance, from, bars) || {}; Object.keys(all).forEach((k) => { const info = T.laneInfo(k), r = el('div', 's936pr-canal', info.icon + ' ' + info.label); r.append(root.Studio936Bloques.track(all[k], info, 4)); h.append(r); }); if (!Object.keys(all).length) h.append(el('div', 's936pr-canal', 'Nada grabado en estos compases.')); }
    }
    h.querySelectorAll('.s936pr-cuatro i').forEach((d, b) => d.classList.toggle('is-on', at >= 0 && b === step.bar - from));
  }
  function view() {
    const map = sees('acorde') || sees('sigue'), low = sees('melodia') || sees('grabado'); ui.now.hidden = !sees('acorde'); ui.next.hidden = !sees('sigue'); ui.play.hidden = !map; ui.words.hidden = !sees('letra');
    ui.box.classList.toggle('sin-mapa', !map); ui.box.classList.toggle('con-hoja', map && low); ui.box.classList.toggle('solo-mapa', map && !low && !sees('letra'));
  }
  // ── Qué suena ──
  function sounds() {
    const T = root.Studio936TrackRecorder, h = prefs.hear, on = (id, def) => h[id] ?? def, out = [['tu', 'Mi instrumento', on('tu', true)]];
    if (root.Studio936Orquesta?.on()) out.push(['banda', 'La orquesta', on('banda', true)]); out.push(['bateria', 'Batería', on('bateria', true)]);
    if (T?.lanesOfSong) { out.push(['guia', 'Melodía guía', on('guia', !T.guideMuted())]); T.lanesOfSong().forEach((id) => { const i = T.laneInfo(id); out.push(['canal:' + id, i.icon + ' ' + i.label + ' grabada', on('canal:' + id, !T.laneMuted(id))]); }); }
    return out;
  }
  function hear() {
    const list = sounds(), on = (id) => !list.some((x) => x[0] === id && !x[2]), mix = {}; list.forEach(([id, , v]) => { if (id === 'guia') mix.guia = v; else if (id.startsWith('canal:')) mix[id.slice(6)] = v; });
    engine().quiet({ tu: !on('tu'), banda: !on('banda'), bateria: !on('bateria') }); root.Studio936TrackRecorder?.setPractice?.(mix);
  }
  // Ilumina la sílaba exacta, también las que caen entre dos tiempos.
  function sing(i) {
    timers.splice(0).forEach(clearTimeout); const all = [...ui.words.querySelectorAll('[data-at]')], beat = 60000 / (chart().getCurrentChartBpm() || 95);
    const mark = (t) => { let on = null; all.forEach((s) => { s.className = at >= 0 && Number(s.dataset.at) <= t ? 'is-sung' : ''; if (s.className) on = s; }); if (on) on.className = 'is-on'; };
    mark(i); if (at >= 0) all.map((s) => Number(s.dataset.at)).filter((t) => t > i && t < i + 1).forEach((t) => timers.push(setTimeout(() => mark(t), (t - i) * beat)));
  }

  function tick(ctx, when, strong) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = strong ? 1500 : 1000; g.gain.setValueAtTime(.22, when); g.gain.exponentialRampToValueAtTime(.001, when + .07); o.connect(g); g.connect(root.__studio936MasterBus || ctx.destination); o.start(when); o.stop(when + .08); }
  function stop() { if (counting) { counting.forEach(clearTimeout); counting = null; } if (ui) ui.count.hidden = true; if (playing) chart().stopChartRhythmConsole({}); playing = false; at = -1; paint(); controls(); }
  // Un compás de conteo para acomodar las manos, y arranca.
  function play() {
    if (playing || counting) return stop();
    chart().stopChartRhythmConsole({}); root.Studio936AppBridge?.stopPlayback?.(); const beat = 60 / chart().getCurrentChartBpm(), ctx = root.__studio936AudioCtx; if (ctx) ctx.resume(); counting = [];
    for (let i = 0; i < 4; i++) { if (ctx) counting.push(setTimeout(() => tick(ctx, ctx.currentTime, !i), i * beat * 1000)); counting.push(setTimeout(() => { ui.count.hidden = false; ui.count.textContent = i + 1; }, i * beat * 1000)); }
    counting.push(setTimeout(() => { counting = null; ui.count.hidden = true; if (!engine().start(part, prefs.loop)) controls(); }, 4 * beat * 1000)); controls();
  }
  const again = (change) => { const was = playing || counting; stop(); if (change) change(); load(); shown = ''; paint(); controls(); if (was) play(); };

  function controls() {
    if (!ui) return; const mix = document.getElementById('instrumentSelect'), top = ui.top, busy = playing || !!counting; top.replaceChildren();
    const group = (...items) => { const g = el('div', 's936pr-group'); g.append(...items); return g; }, pick = (text, title, on, fn) => { const b = button(text, title, fn, on ? 'is-on' : ''); b.setAttribute('aria-pressed', String(!!on)); return b; };
    const inst = el('select'); inst.setAttribute('aria-label', 'Mi instrumento'); if (mix) { [...mix.options].filter((o) => o.value !== 'drums').forEach((o) => { const c = el('option', '', o.textContent); c.value = o.value; inst.append(c); }); inst.value = mix.value; }
    inst.onchange = () => { mix.value = inst.value; mix.dispatchEvent(new Event('change', { bubbles: true })); again(); };
    const bpm = Math.round(chart().getCurrentChartBpm() / engine().rate());
    top.append(button('← Volver', 'Volver a la canción', close), button(busy ? '■ Parar' : '▶ Tocar', busy ? 'Parar (espacio)' : 'Tocar (espacio)', play, 'is-main'),
      pick('↻ Repetir', 'Repetir esta parte sin parar', prefs.loop, () => { prefs.loop = !prefs.loop; save(); again(); }),
      group(...SPEEDS.map((v) => pick(Math.round(v * 100) + '%', 'Velocidad: ' + Math.round(bpm * v), prefs.rate === v, () => again(() => { prefs.rate = v; engine().rate(v); save(); }))), el('span', 's936pr-bpm', Math.round(bpm * prefs.rate) + ' BPM')),
      inst, ...[['ver', 'Qué ver'], ['suena', 'Qué suena']].map(([k, t]) => { const b = button(t + (menu === k ? ' ▴' : ' ▾'), t, () => { menu = menu === k ? '' : k; controls(); }, menu === k ? 'is-on' : ''); b.setAttribute('aria-expanded', String(menu === k)); return b; }));
    ui.menu.hidden = !menu; ui.menu.replaceChildren();
    if (menu === 'ver') ui.menu.append(...SEE.map(([k, t]) => pick((sees(k) ? '✓ ' : '') + t, 'Ver: ' + t, sees(k), () => { prefs.see[k] = !sees(k); save(); view(); paint(); controls(); })));
    if (menu === 'suena') {
      ui.menu.append(...sounds().map(([k, t, v]) => pick((v ? '✓ ' : '') + t, 'Suena: ' + t, v, () => { prefs.hear[k] = !v; save(); hear(); controls(); })), button('Elegir músicos…', 'Los músicos de la orquesta', () => root.Studio936Orquesta?.open()));
      if (prefs.rate < 1 && sounds().some((x) => x[0].startsWith('canal:'))) ui.menu.append(el('p', '', 'Lo grabado solo suena a velocidad 100%.'));
    }
    ui.parts.replaceChildren(...[{ key: '', label: 'Toda la canción' }, ...parts()].map((p) => pick(p.label, 'Practicar: ' + p.label, part === p.key, () => { part = p.key; again(); ui.parts.querySelector('.is-on')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); })));
  }

  const onStep = (e) => { if (!playing) return; at = Number(e.detail.index) || 0; paint(); };
  const onStart = () => { playing = true; controls(); }, onStop = () => { if (!playing) return; playing = false; at = -1; paint(); controls(); };
  const onKey = (e) => {
    if (document.querySelector('.s936oq') || /^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) play(); }
  };
  function open(instance) {
    root.Studio936Secciones?.pause(true);
    if (ui || !chart()?.practice) return; styles(); part = instance || ''; before = { focus: document.activeElement }; menu = ''; chart().stopChartRhythmConsole({});
    const box = el('section', 's936pr'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Practicar');
    ui = { box, top: el('div', 's936pr-bar'), menu: el('div', 's936pr-menu'), parts: el('div', 's936pr-parts'), sheet: el('div', 's936pr-hoja'), play: el('div', 's936pr-play'), now: el('div', 's936pr-now'), next: el('div', 's936pr-next'), words: el('div', 's936pr-words'), count: el('div', 's936pr-count') }; ui.count.hidden = true;
    const stage = el('div', 's936pr-stage'), row = ui.play; row.append(ui.now, ui.next); stage.append(row, ui.sheet, ui.words); box.append(ui.top, ui.menu, ui.parts, stage, ui.count); document.body.append(box);
    engine().rate(prefs.rate); shown = ''; hear(); view(); load(); paint(); controls(); box.querySelector('.is-main').focus();
    addEventListener('studio936:chart-practice-step', onStep); addEventListener('studio936:chart-practice-start', onStart); addEventListener('studio936:chart-practice-stop', onStop); addEventListener('keydown', onKey, true);
    navigator.wakeLock?.request('screen').then((l) => { if (ui) lock = l; else l.release(); }).catch(() => {}); // que el iPad no se apague mientras tocas
  }
  function close() {
    root.Studio936Secciones?.pause(false);
    if (!ui) return; stop(); engine().rate(1); engine().quiet({}); root.Studio936TrackRecorder?.setPractice?.(null);
    removeEventListener('studio936:chart-practice-step', onStep); removeEventListener('studio936:chart-practice-start', onStart); removeEventListener('studio936:chart-practice-stop', onStop); removeEventListener('keydown', onKey, true);
    timers.splice(0).forEach(clearTimeout); ui.box.remove(); ui = null; if (lock) lock.release().catch(() => {}); lock = null; if (before.focus?.isConnected) before.focus.focus();
  }
  root.Studio936Practica = { open, close };
})(typeof window !== 'undefined' ? window : globalThis);
