// Practicar a tu gusto: cada quien elige qué ver y qué suena, para ir tocando y cantando.
// Usa el mismo motor, los mismos mapas y la misma orquesta del Chart; aquí solo se muestra grande.
(function (root) {
  'use strict';
  const chart = () => root.Studio936SuiteProChart, engine = () => chart().practice, guide = () => chart().guide;
  const PREFS = 's936_practica_v1', SPEEDS = [.5, .75, .9, 1];
  let looks = null; // el botón de Visuales, prestado mientras se practica
  let ui = null, prefs = { rate: 1, loop: true, see: {}, hear: {} }, menu = '', part = '', song = null, at = -1, playing = false, counting = null, timers = [], board = null, lock = null, before = null;
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS) || '{}')); } catch (_) {}
  // Lo que cada quien quiere ver y oír se recuerda. Lo de antes («Solo letra», «Solo instrumento») se respeta.
  const SEE = [['acorde', 'Acorde grande', true], ['completo', 'Instrumento completo', true], ['canta', 'La nota que se canta', true], ['sigue', 'El que sigue', true], ['letra', 'Letra', true], ['encima', 'Acordes sobre la letra', true], ['melodia', 'Melodía en partitura', false], ['grabado', 'Lo grabado', false]];
  if (prefs.view === 'letra') prefs.see = { acorde: false, sigue: false }; else if (prefs.view === 'instrumento') prefs.see = { letra: false }; delete prefs.view;
  const sees = (k) => prefs.see[k] ?? SEE.find((x) => x[0] === k)[2];
  const save = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (_) {} };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (text, title, fn, cls) => { const b = el('button', 's936pr-btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.onclick = fn; return b; };

  // ── Lo que hay que tocar y cantar, tiempo por tiempo ──
  // steps: [{instance, section, bar, beat, chord}]. notes(instance) y lyric(section, bar) traen la letra; text(section), la que no tiene tiempos.
  function score(steps, notes, lyric, text) {
    const chords = [], lines = []; let last = null;
    steps.forEach((s, i) => { const name = s.chord || ''; if (!last || name !== last.name || s.instance !== last.instance || (s.look || '') !== last.look) chords.push(last = { at: i, name, was: s.was || name, look: s.look || '', instance: s.instance, section: s.section, bar: s.bar, beat: s.beat }); });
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
  // La melodía sobre los mismos tiempos: [{at, end, midi}]. Una nota larga sigue encendida hasta que termina.
  function tune(steps, notes, tone) {
    const out = []; steps.forEach((s, i) => (notes(s.instance) || []).forEach((n) => { if (n.bar === s.bar && Math.floor(n.beat + 1e-6) === s.beat) out.push({ at: i + n.beat - s.beat, end: i + n.beat - s.beat + n.duration, midi: n.midi + tone }); })); return out;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { score, lineAt, chordAt, tune }; return; }

  function songText(section) {
    try { return (root.Studio936AppBridge?.getEditorState?.()?.lyrics || JSON.parse(localStorage.getItem('studio936ComposerV25SongStructure') || '{}').lyrics || {})[section] || ''; } catch (_) { return ''; }
  }
  // En qué tono se está practicando, por su nombre: el de la canción más lo que se haya subido o bajado.
  const KEYS = [['C', 'Do'], ['C#', 'Do sostenido'], ['D', 'Re'], ['D#', 'Re sostenido'], ['E', 'Mi'], ['F', 'Fa'], ['F#', 'Fa sostenido'], ['G', 'Sol'], ['G#', 'Sol sostenido'], ['A', 'La'], ['A#', 'La sostenido'], ['B', 'Si']];
  function keyName(tone) {
    const at = KEYS.findIndex((k) => k[0] === document.getElementById('s936KeySelect')?.value), move = (tone > 0 ? '+' : '−') + Math.abs(tone); if (at < 0) return el('span', 's936pr-tono', !tone ? 'Tono original' : 'Tono ' + move);
    const k = KEYS[(at + tone + 12) % 12], s = el('span', 's936pr-tono'); s.append(el('b', '', k[0]), el('small', '', !tone ? 'original' : move)); s.title = 'Estás en ' + k[1] + (tone ? '. La canción es en ' + KEYS[at][1] + '.' : ', el tono de la canción.'); return s;
  }
  const parts = () => { try { return root.Studio936Pentagram.parts(); } catch (_) { return []; } };
  function load() { const looks = new Map(), look = (s) => { const id = [s.section, s.bar, s.beat, s.chord].join(); if (!looks.has(id)) looks.set(id, s.chord ? JSON.stringify(guide().voicing({ ...s, name: s.chord })) || '' : ''); return looks.get(id); }; song = score(engine().steps(part).map((s) => ({ ...s, look: look(s) })), // el mismo acorde en otra posición es otro mapa
      (k) => root.Studio936Pentagram?.getNotes(k), engine().lyric, songText); song.tune = tune(song.steps, (k) => root.Studio936Pentagram?.getNotes(k), engine().tone()); board = null; at = -1; }

  function styles() {
    if (document.getElementById('s936pr-css')) return; const s = el('style'); s.id = 's936pr-css'; s.textContent = `
.s936pr{position:fixed;inset:0;z-index:99990;display:flex;flex-direction:column;gap:14px;padding:max(14px,env(safe-area-inset-top)) max(20px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left));background:#07090b;color:#e8f4f2;font:500 14px/1.35 Inter,system-ui,sans-serif;overflow:auto}
.s936pr *{box-sizing:border-box}
.s936pr-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;width:100%;max-width:1680px;align-self:center;flex-shrink:0}
.s936pr-seg{display:flex;align-items:center;gap:2px;height:46px;padding:4px;border-radius:12px;background:#12191c}
.s936pr .s936pr-seg :is(.s936pr-btn,select){height:38px;border-color:transparent;background:none;border-radius:9px}
.s936pr .s936pr-seg>.s936pr-btn:hover{background:#1f2a2e}.s936pr .s936pr-seg>.s936pr-btn.is-on{background:rgba(0,255,204,.16)}
.s936pr-seg .s936pr-field{padding-left:10px;gap:2px}
.s936pr-group{display:flex;align-items:center;gap:4px}
.s936pr-bpm{padding-left:8px;font-weight:700;color:#9fb3af}
.s936pr-parts{display:flex;min-width:0;width:100%;max-width:1680px;align-self:center;flex-shrink:0}
.s936pr-set{display:contents}
.s936pr-set select{max-width:170px}
.s936pr-push{margin-left:auto}
.s936pr-bar>#s936viBtn{position:static;width:46px;height:46px;flex:none}
.s936pr-btn,.s936pr select{height:46px;padding:0 13px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:#11171a;color:#dbe9e6;font:700 14px/1 inherit;cursor:pointer;white-space:nowrap;flex-shrink:0}
.s936pr-btn:hover{background:#1a2327}
.s936pr-btn.is-on{border-color:#00ffcc;color:#7dffe0;background:rgba(0,255,204,.12)}
.s936pr-btn.is-main{min-width:118px;border-color:#00ffcc;background:#00ffcc;color:#00201a;font-size:15px}
.s936pr-btn:focus-visible,.s936pr select:focus-visible{outline:2px solid #00ffcc;outline-offset:2px}
.s936pr-stage{flex:1 0 auto;display:flex;flex-direction:column;justify-content:center;gap:clamp(14px,2.8vh,34px)}
.s936pr-play{display:flex;align-items:stretch;justify-content:center;gap:clamp(16px,3vw,48px)}
.s936pr-now,.s936pr-next{display:flex;flex-direction:column;gap:10px;min-width:0}
.s936pr-now{flex:0 1 760px}
.s936pr-next{flex:0 1 300px;justify-content:flex-end;opacity:.72}
.s936pr-name{display:flex;align-items:baseline;gap:14px;font-weight:800;color:#fff;line-height:1}
.s936pr-now .s936pr-name{font-size:clamp(44px,8vh,84px)}
.s936pr.completo .s936pr-now .s936pr-name{font-size:clamp(38px,6.4vh,66px)}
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
.s936pr-full{display:flex;flex-direction:column;gap:12px;width:100%;max-width:1680px;align-self:center}
.s936pr.completo .s936pr-play{flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:clamp(4px,.9vh,10px);width:100%;max-width:1680px;align-self:center}
.s936pr.completo .s936pr-now{flex:0 0 auto}
.s936pr.completo .s936pr-next{flex:0 1 auto}
.s936pr.completo .s936pr-next .s936-ch-piano-mini,.s936pr.completo .s936pr-next .s936-ch-fret-mini{height:clamp(56px,9vh,90px)!important}
.s936pr-keys.s936-ch-piano-mini{width:100%!important;max-width:none!important;height:clamp(150px,30vh,320px)!important;touch-action:none;user-select:none;-webkit-user-select:none}
.s936pr.con-hoja .s936pr-keys.s936-ch-piano-mini{height:clamp(110px,18vh,200px)!important}
.s936pr-keys .s936-ch-pw{display:flex;align-items:flex-end;justify-content:center;cursor:pointer}
.s936pr-keys .s936-ch-pw b{display:none;padding-bottom:8px;font:800 13px/1 Inter,system-ui,sans-serif;color:#00201a;pointer-events:none}
.s936pr-keys .s936-ch-pw:is(.hit-k,.is-mel) b,.s936pr-keys .s936-ch-pw.is-do b{display:block}
.s936pr-keys .s936-ch-pw.is-do:not(.hit-k,.is-mel) b{color:#8a9693;font-weight:600;font-size:11px}
.s936pr-keys .is-soon{box-shadow:inset 0 -11px 0 #00c9a2}
.s936pr-keys .is-mel{background:#ffd23f!important}
.s936pr-keys .is-down{filter:brightness(.8)}
.s936pr-neck{display:flex;flex-direction:column;padding:6px 0 4px;border-radius:12px;background:linear-gradient(180deg,#2c1c10,#1d120a);touch-action:manipulation;user-select:none;-webkit-user-select:none}
.s936pr-cuerda{display:flex;align-items:stretch;height:clamp(26px,5.4vh,52px)}
.s936pr.con-hoja .s936pr-cuerda{height:clamp(22px,3.4vh,34px)}
.s936pr-cuerda button{position:relative;display:flex;align-items:center;justify-content:center;flex:1 1 0;min-width:0;padding:0;border:0;border-left:2px solid #8f8a80;background:linear-gradient(transparent calc(50% - 1px),#cfc6b2 calc(50% - 1px),#cfc6b2 calc(50% + 1px),transparent calc(50% + 1px));cursor:pointer}
.s936pr-cuerda button:first-child{border-left:0}
.s936pr-cuerda button.is-open{flex:0 0 clamp(44px,5vw,76px);border-left:6px solid #00e0b6;background:none;gap:4px;color:#d8c7a0;font:700 13px/1 Inter,system-ui,sans-serif}
.s936pr-cuerda button:focus-visible{outline:2px solid #00ffcc;outline-offset:-2px}
.s936pr-cuerda i{display:none;align-items:center;justify-content:center;height:clamp(22px,4.4vh,40px);min-width:clamp(22px,4.4vh,40px);border-radius:99px;font:800 clamp(10px,1.7vh,14px)/1 Inter,system-ui,sans-serif;pointer-events:none}
.s936pr.con-hoja .s936pr-cuerda i{height:21px;min-width:21px;font-size:10px}
.s936pr-cuerda .hit-k i{display:flex;background:#00ffcc;color:#00201a;box-shadow:0 0 14px rgba(0,255,204,.55)}
.s936pr-cuerda .is-soon i{display:flex;border:2px solid #00ffcc99;background:#1d120a;color:#8fe9d5}
.s936pr-cuerda .is-mute i{display:flex;color:#ff8f8f}
.s936pr-cuerda .hit-k span,.s936pr-cuerda .is-soon span,.s936pr-cuerda .is-mute span{display:none}
.s936pr-trastes{display:flex}
.s936pr-trastes span{flex:1 1 0;text-align:center;font:600 12px/1.4 Inter,system-ui,sans-serif;color:#7f938f}
.s936pr-trastes span.is-dot{color:#7dffe0}
.s936pr-trastes span:last-child{flex:0 0 clamp(44px,5vw,76px)}
.s936pr-keys .hit-k.late,.s936pr-cuerda .hit-k.late i{animation:s936prA .28s ease-out}
.s936pr-keys .hit-k.late.dos,.s936pr-cuerda .hit-k.late.dos i{animation-name:s936prB}
@keyframes s936prA{from{filter:brightness(1.7)}to{filter:none}}@keyframes s936prB{from{filter:brightness(1.7)}to{filter:none}}
@media (prefers-reduced-motion:reduce){.s936pr-keys .late,.s936pr-cuerda .late i{animation:none!important}}
.s936pr-clave{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:12.5px;color:#9fb3af}
.s936pr-clave span{display:flex;align-items:center;gap:7px}
.s936pr-clave i{width:12px;height:12px;border-radius:50%;background:#00ffcc}
.s936pr-clave .es-sigue i{background:none;border:2px solid #00ffcc99}.s936pr-clave .es-canta i{background:#ffd23f}
.s936pr-tono{display:flex;align-items:baseline;justify-content:center;gap:5px;min-width:104px;white-space:nowrap;font-weight:700;color:#dbe9e6}.s936pr-tono b{font-size:19px;color:#26e8e0}.s936pr-tono small{font-size:12px;color:#9fb5b1}
.s936pr-field{display:flex;align-items:center;gap:7px;color:#9fb3af;font-size:13px}
.s936pr-beats{display:flex;gap:8px;height:10px}
.s936pr-beats i{flex:1;border-radius:5px;background:rgba(255,255,255,.12)}
.s936pr-beats i.is-on{background:#ffe066}
.s936pr-words{display:flex;flex-direction:column;gap:clamp(6px,1.2vh,14px);text-align:center;align-self:center;max-width:1200px;width:100%}
.s936pr-line{font-weight:750;line-height:1.15;color:#fff;font-size:clamp(30px,6.2vh,68px);text-wrap:balance}
.s936pr-w{display:inline-flex;flex-direction:column;align-items:flex-start;vertical-align:bottom}
.s936pr-w em{height:1.35em;font:700 clamp(14px,.4em,25px)/1.35 Inter,system-ui,sans-serif;color:#4fe3c4;white-space:nowrap;padding-right:.5em}
.s936pr-w.is-join em{width:0;padding:0}.s936pr-w em.is-now{color:#ffe066}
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
.s936pr-count{position:absolute;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;font-size:34vh;font-weight:800;color:#ffe066;background:rgba(7,9,11,.72);pointer-events:none}
.s936pr-count[hidden]{display:none}
@media (max-width:1420px){.s936pr-field span{display:none}.s936pr-seg .s936pr-field{padding:0}.s936pr-bar{gap:10px 8px}.s936pr-seg .s936pr-btn{padding:0 10px}.s936pr-set select{max-width:150px}}
@media (max-width:1240px){.s936pr-set select{max-width:122px;padding:0 6px!important}.s936pr-seg .s936pr-btn{padding:0 7px}.s936pr-bpm{padding-left:4px}.s936pr-btn.is-main{min-width:98px}.s936pr-bar>.s936pr-btn{padding:0 10px}.s936pr-tono{min-width:88px}}
@media (max-width:760px){.s936pr-seg .s936pr-field{flex:1}.s936pr-btn.is-main{flex:1}.s936pr:not(.completo) .s936pr-play{flex-direction:column}.s936pr-now,.s936pr-next{flex:0 0 auto}.s936pr-next .s936pr-map{display:none}.s936pr-seg .s936pr-btn{padding:0 10px}.s936pr-push{margin-left:0}.s936pr-keys .s936-ch-pw b{font-size:10px}.s936pr-play{gap:12px}}`;
    document.head.append(s);
  }

  // El piano con las teclas de verdad (su octava y su inversión), no solo las notas del acorde.
  const NAMES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'], BLACK = [1, 3, 6, 8, 10], isBlack = (m) => BLACK.includes(((m % 12) + 12) % 12);
  function piano(midis, chord) {
    let low = Math.floor(Math.min(...midis) / 12) * 12, high = Math.ceil((Math.max(...midis) + 1) / 12) * 12; if (high - low < 24) high = low + 24;
    const box = el('div', 's936-ch-piano-mini'), whites = []; for (let m = low; m < high; m++) if (!isBlack(m)) whites.push(m); const w = 100 / whites.length;
    for (let m = low; m < high; m++) {
      const black = isBlack(m), hit = midis.includes(m), k = el('div', 's936-ch-pw ' + (black ? 'black-k' : 'white-k') + (hit ? ' hit-k' : '')), i = whites.filter((x) => x < m).length;
      k.style.left = (black ? i * w - w * .3 : i * w) + '%'; k.style.width = (black ? w * .6 : w) + '%'; if (hit) k.append(el('b', '', spanish(m, chord))); box.append(k);
    }
    return box;
  }
  function map(c) {
    const saved = guide().voicing(c), drawn = guide().draw(c.name, saved), midis = (guide().midis(c.name, saved) || []).map(Number).filter(Number.isFinite);
    return drawn.classList.contains('s936-ch-piano-mini') && midis.length ? piano(midis, c.name) : drawn;
  }
  function chordBox(host, c, note, bare) {
    host.replaceChildren(); if (!c) return;
    const name = el('div', 's936pr-name', c.name || 'Silencio'); if (note) name.append(el('small', '', note)); host.append(name);
    if (c.name && !bare) { const holder = el('div', 's936pr-map'); try { holder.append(map(c)); } catch (e) { console.warn('[Práctica]', e); } host.append(holder); }
  }
  // ── El instrumento completo: el acorde de ahora, el que sigue en borde y la nota que se canta. También se puede tocar ──
  const midisOf = (c) => (c && c.name ? (guide().midis(c.name, guide().voicing(c)) || []).map(Number).filter(Number.isFinite) : []);
  const shapeOf = (c) => guide().shape(c?.name || 'C', c?.name ? guide().voicing(c) : null);
  // El nombre de la nota según el acorde: en E7 es Sol♯; en Fm, La♭.
  const SHARP = { 1: 'Do♯', 3: 'Re♯', 6: 'Fa♯', 8: 'Sol♯', 10: 'La♯' }, FLAT = { 1: 'Re♭', 3: 'Mi♭', 6: 'Sol♭', 8: 'La♭', 10: 'Si♭' }, ROOT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function spanish(m, chord) {
    const pc = ((m % 12) + 12) % 12, r = /^([A-G])([#♯b♭]?)/.exec(chord || ''); if (!r || !SHARP[pc]) return NAMES[pc];
    if (r[2]) return (/[#♯]/.test(r[2]) ? SHARP : FLAT)[pc]; const gap = (pc - ROOT[r[1]] + 12) % 12; return ([2, 4, 6, 9, 11].includes(gap) || (gap === 7) ? SHARP : FLAT)[pc];
  }
  function sound(b) { b.addEventListener('pointerdown', () => { root.Studio936AppBridge?.playNoteTo?.(root.__studio936MasterBus, guide().sound(), Number(b.dataset.midi), .9, 0, .8); b.classList.add('is-down'); setTimeout(() => b.classList.remove('is-down'), 220); }); }
  function build() {
    const host = ui.full; host.replaceChildren(); const sh = shapeOf(song.chords.find((c) => c.name)), cells = new Map();
    if (sh) {
      const top = Math.max(12, ...song.chords.flatMap((c) => (c.name ? shapeOf(c).frets : []).map(Number).filter(Number.isFinite))), neck = el('div', 's936pr-neck s936vi-keep'), nums = el('div', 's936pr-trastes');
      for (let k = sh.open.length - 1; k >= 0; k--) {
        const line = el('div', 's936pr-cuerda');
        for (let f = top; f >= 0; f--) { const b = el('button', f ? '' : 'is-open'), m = sh.open[k] + f; b.type = 'button'; b.tabIndex = -1; b.dataset.midi = m; b.setAttribute('aria-label', spanish(m) + ', cuerda ' + (k + 1) + (f ? ', traste ' + f : ' al aire')); if (!f) b.append(el('span', '', sh.strings[k].replace(/\d/, ''))); b.append(el('i', '', spanish(m))); sound(b); cells.set(k + '_' + f, b); line.append(b); }
        neck.append(line);
      }
      for (let f = top; f >= 0; f--) nums.append(el('span', [3, 5, 7, 9, 12, 15].includes(f) ? 'is-dot' : '', f ? String(f) : '')); host.append(neck, nums);
    } else {
      const all = song.chords.flatMap(midisOf).concat(sees('canta') ? song.tune.map((n) => n.midi) : []), small = innerWidth < 760, lo = Math.floor(Math.min(small ? 48 : 36, ...all) / 12) * 12, hi = Math.ceil((Math.max(small ? 71 : 83, ...all) + 1) / 12) * 12;
      const box = el('div', 's936-ch-piano-mini s936pr-keys'), whites = []; for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m); const w = 100 / whites.length;
      for (let m = lo; m <= hi; m++) { const black = isBlack(m), k = el('div', 's936-ch-pw ' + (black ? 'black-k' : 'white-k') + (m % 12 ? '' : ' is-do')), i = whites.filter((x) => x < m).length; k.style.left = (black ? i * w - w * .3 : i * w) + '%'; k.style.width = (black ? w * .6 : w) + '%'; k.dataset.midi = m; k.append(el('b', '', spanish(m) + (m % 12 ? '' : ' ' + (m / 12 - 1)))); sound(k); cells.set(m, k); box.append(k); }
      host.append(box);
    }
    const beats = el('div', 's936pr-beats'); beats.append(el('i'), el('i'), el('i'), el('i')); const help = el('div', 's936pr-clave'), tip = (cls, t) => { const x = el('span', cls); x.append(el('i'), t); help.append(x); };
    tip('', 'Ahora'); tip('es-sigue', 'Sigue'); if (!sh && sees('canta') && song.tune.length) tip('es-canta', 'Lo que se canta'); host.append(beats, help); board = { cells, sh, id: '' };
  }
  function full(k, now, next, i) {
    if (!board) build(); const { cells, sh } = board;
    const marks = (c) => (!c || !c.name ? [] : sh ? shapeOf(c).frets.map((f, n) => [n, f]).filter(([, f]) => Number.isFinite(parseInt(f, 10))).map(([n, f]) => n + '_' + Number(f)) : midisOf(c));
    if (board.id !== String(k)) {
      board.id = String(k); const on = marks(now), soon = next && next !== now ? marks(next).filter((m) => !on.includes(m)) : [];
      cells.forEach((b, m) => { b.classList.toggle('hit-k', on.includes(m)); b.classList.toggle('is-soon', soon.includes(m)); b.classList.remove('is-mute', 'late', 'dos'); const was = on.includes(m) || soon.includes(m); if (was) b.lastElementChild.textContent = spanish(Number(b.dataset.midi), (on.includes(m) ? now : next).name); });
      if (sh && now?.name) shapeOf(now).frets.forEach((f, n) => { const o = cells.get(n + '_0'), mute = !Number.isFinite(parseInt(f, 10)); o.classList.toggle('is-mute', mute && !o.classList.contains('is-soon')); o.querySelector('i').textContent = o.classList.contains('is-mute') ? '×' : spanish(Number(o.dataset.midi), (o.classList.contains('is-soon') ? next : now).name); });
    }
    if (at >= 0 && song.steps[i]?.rhythm !== 'rest') cells.forEach((b) => { if (b.classList.contains('hit-k')) { b.classList.add('late'); b.classList.toggle('dos', i % 2 === 1); } });
  }
  // La nota de la melodía, en su tiempo exacto (solo en las teclas).
  function light(i) {
    if (!board || board.sh || !sees('completo')) return; const beat = 60000 / (chart().getCurrentChartBpm() || 95), mark = (t) => { const on = at < 0 || !sees('canta') ? [] : song.tune.filter((n) => n.at <= t + .001 && n.end - .06 > t).map((n) => n.midi); board.cells.forEach((b, m) => b.classList.toggle('is-mel', on.includes(m))); };
    mark(i); if (at >= 0) [...new Set(song.tune.flatMap((n) => [n.at, n.end - .06]))].filter((t) => t > i && t < i + 1).forEach((t) => timers.push(setTimeout(() => mark(t), (t - i) * beat)));
  }
  // El acorde que toca encima de cada palabra, donde entra. El primero de la línea se repite aunque venga de atrás.
  function above(l, after) {
    const first = l.words[0]?.at ?? 0, end = after?.words[0]?.at ?? Infinity, out = l.words.map(() => null), list = song.chords.map((c, k) => ({ name: c.name, at: c.at, end: song.chords[k + 1]?.at ?? Infinity })).filter((c) => c.name && c.end > first && c.at < end);
    list.forEach((c) => { let x = 0; l.words.forEach((w, i) => { if (w.at <= c.at + .01) x = i; }); if (!out[x]) out[x] = { ...c }; else if (out[x].name !== c.name && out[x].name.split(' · ').length < 3) { out[x].name += ' · ' + c.name; out[x].end = c.end; } });
    return out;
  }
  // Por dónde va la canción, en la fila de partes.
  function where(step) { ui.parts.querySelectorAll('.s936sc-chip').forEach((c) => { const on = at >= 0 && step && c.dataset.key === step.instance, bars = on && parts().find((p) => p.key === step.instance)?.bars || 4; c.classList.toggle('is-now', !!on); c.style.setProperty('--p', on ? Math.min(1, (step.bar + (step.beat + 1) / 4) / bars) : 0); if (on && !part && c.dataset.key !== where.last) { where.last = c.dataset.key; c.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } }); }
  let shown = '';
  function paint() {
    if (!ui) return;
    const i = Math.max(0, at), k = chordAt(song.chords, i), now = song.chords[k], next = song.chords[k + 1] || (prefs.loop ? song.chords[0] : null), id = part + k + guide().sound() + sees('completo');
    if (id !== shown) { shown = id; chordBox(ui.now, now, '', sees('completo')); const beats = el('div', 's936pr-beats'); beats.append(el('i'), el('i'), el('i'), el('i')); if (now && !sees('completo')) ui.now.append(beats); chordBox(ui.next, next === now ? null : next, now && '', sees('completo')); ui.next.setAttribute('aria-label', next && next !== now ? 'Sigue ' + (next.name || 'silencio') + (now && next.name === now.name ? ', en otra posición' : '') : ''); ui.next.title = ui.next.getAttribute('aria-label'); }
    if (sees('completo')) full(k, now, next, i); const step = song.steps[i]; ui.box.querySelectorAll('.s936pr-beats i').forEach((d, b) => d.classList.toggle('is-on', at >= 0 && step && b <= step.beat));
    const n = lineAt(song.lines, i), lines = song.lines.slice(n, n + 2);
    if (ui.words.dataset.line !== part + n || !ui.words.childElementCount) {
      ui.words.dataset.line = part + n; ui.words.replaceChildren();
      lines.forEach((l, y) => {
        const p = el('div', 's936pr-line'), over = sees('encima') ? above(l, song.lines[n + y + 1]) : null, some = over && over.some(Boolean);
        l.words.forEach((w, x) => {
          const s = el('span', '', w.text); s.dataset.at = w.at; if (some) { const u = el('span', 's936pr-w' + (w.join ? ' is-join' : '')), c = el('em', '', over[x] ? over[x].name : ''); if (over[x]) { c.dataset.from = over[x].at; c.dataset.to = over[x].end; } u.append(c, s); p.append(u); } else p.append(s);
          if (!w.join && x < l.words.length - 1) p.append(' ');
        }); ui.words.append(p);
      });
      if (!lines.length) ui.words.append(el('div', 's936pr-empty', 'Esta parte todavía no tiene letra. Escríbela en la fila «Letra y melodía».'));
    }
    if (!song.chords.some((c) => c.name)) ui.now.replaceChildren(el('div', 's936pr-empty', 'Esta parte todavía no tiene acordes.'));
    ui.words.querySelectorAll('em[data-from]').forEach((c) => c.classList.toggle('is-now', at >= Number(c.dataset.from) && at < Number(c.dataset.to))); where(step);
    sheet(step); sing(i); light(i);
  }
  // Los 4 compases donde vamos: la melodía escrita y lo que ya está grabado, solo para mirar.
  function sheet(step) {
    const h = ui.sheet; h.hidden = !step || !(sees('melodia') || sees('grabado')); if (h.hidden) { h.dataset.at = ''; return; }
    const from = Math.floor(step.bar / 4) * 4, total = parts().find((p) => p.key === step.instance)?.bars || from + 4, bars = Math.min(4, total - from), id = [step.instance, from, sees('melodia'), sees('grabado')].join();
    if (h.dataset.at !== id) {
      h.dataset.at = id; h.replaceChildren(); const four = el('div', 's936pr-cuatro'); for (let b = 0; b < 4; b++) { const d = el('i'); if (b >= bars) d.style.visibility = 'hidden'; four.append(d); }
      if (sees('melodia')) root.Studio936Pentagram?.renderSheetLine(h, step.instance, { from, bars, cols: 4, tone: engine().tone() }); h.append(four);
      if (sees('grabado')) { const T = root.Studio936TrackRecorder, all = T?.blockParts(step.instance, from, bars) || {}; Object.keys(all).forEach((k) => { const info = T.laneInfo(k), r = el('div', 's936pr-canal', info.icon + ' ' + info.label); r.append(root.Studio936Bloques.track(all[k], info, 4)); h.append(r); }); if (!Object.keys(all).length) h.append(el('div', 's936pr-canal', 'Nada grabado en estos compases.')); }
    }
    h.querySelectorAll('.s936pr-cuatro i').forEach((d, b) => d.classList.toggle('is-on', at >= 0 && b === step.bar - from));
  }
  function view() {
    ui.full.hidden = !sees('completo'); ui.box.classList.toggle('completo', sees('completo')); const map = sees('acorde') || sees('sigue') || sees('completo'), low = sees('melodia') || sees('grabado'); ui.now.hidden = !sees('acorde'); ui.next.hidden = !sees('sigue'); ui.play.hidden = !(sees('acorde') || sees('sigue')); ui.words.hidden = !sees('letra');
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
  const again = (change) => { const was = playing || counting; stop(); if (change) change(); load(); shown = ''; ui.words.dataset.line = '?'; paint(); controls(); if (was) play(); };

  function controls() {
    if (!ui) return; const mix = document.getElementById('instrumentSelect'), top = ui.top, busy = playing || !!counting; top.replaceChildren();
    const group = (...items) => { const g = el('div', 's936pr-group'); g.append(...items); return g; }, pick = (text, title, on, fn) => { const b = button(text, title, fn, on ? 'is-on' : ''); b.setAttribute('aria-pressed', String(!!on)); return b; };
    const inst = el('select'); inst.setAttribute('aria-label', 'Mi instrumento'); if (mix) { [...mix.options].filter((o) => o.value !== 'drums').forEach((o) => { const c = el('option', '', o.textContent); c.value = o.value; inst.append(c); }); inst.value = mix.value; }
    inst.onchange = () => { mix.value = inst.value; mix.dispatchEvent(new Event('change', { bubbles: true })); again(); };
    const mine = document.getElementById('styleSelect'), style = el('select'), tone = engine().tone(); style.setAttribute('aria-label', 'Estilo'); if (mine) { [...mine.options].forEach((o) => { const c = el('option', '', o.textContent + (o.value === mine.value ? ' (original)' : '')); c.value = o.value; style.append(c); }); style.value = engine().style() || mine.value; }
    style.onchange = () => again(() => engine().style(style.value === mine.value ? '' : style.value));
    const field = (name, box) => { const f = el('label', 's936pr-field'); f.append(el('span', '', name), box); return f; }, shift = (d) => { if (Math.abs(tone + d) <= 6) again(() => engine().tone(tone + d)); };
    const bpm = Math.round(chart().getCurrentChartBpm() / engine().rate());
    const seg = (...items) => { const g = el('div', 's936pr-seg'); g.append(...items); return g; };
    top.append(button('← Volver', 'Volver a la canción', close), button(busy ? '■ Parar' : '▶ Tocar', busy ? 'Parar (espacio)' : 'Tocar (espacio)', play, 'is-main'),
      pick('↻ Repetir', 'Repetir esta parte sin parar', prefs.loop, () => { prefs.loop = !prefs.loop; save(); again(); }),
      seg(...SPEEDS.map((v) => pick(Math.round(v * 100) + '%', 'Velocidad: ' + Math.round(bpm * v), prefs.rate === v, () => again(() => { prefs.rate = v; engine().rate(v); save(); }))), el('span', 's936pr-bpm', Math.round(bpm * prefs.rate) + ' BPM')),
      group(...[['ver', 'Qué ver'], ['suena', 'Qué suena']].map(([k, t]) => { const b = button(t.slice(4).replace(/^./, (x) => x.toUpperCase()) + (menu === k ? ' ▴' : ' ▾'), t, () => { menu = menu === k ? '' : k; controls(); }, menu === k ? 'is-on' : ''); b.setAttribute('aria-expanded', String(menu === k)); return b; })));
    top.lastElementChild.classList.add('s936pr-push'); if (looks) top.append(looks); ui.set.replaceChildren(seg(field('Instrumento', inst)), seg(field('Estilo', style)), seg(button('−', 'Bajar el tono medio paso', () => shift(-1)), keyName(tone), button('+', 'Subir el tono medio paso', () => shift(1)))); top.lastElementChild.before(ui.set);
    ui.menu.hidden = !menu; ui.menu.replaceChildren();
    if (menu === 'ver') ui.menu.append(...SEE.map(([k, t]) => pick((sees(k) ? '✓ ' : '') + t, 'Ver: ' + t, sees(k), () => { prefs.see[k] = !sees(k); save(); view(); board = null; ui.words.dataset.line = '?'; paint(); controls(); })));
    if (menu === 'suena') {
      ui.menu.append(...sounds().map(([k, t, v]) => pick((v ? '✓ ' : '') + t, 'Suena: ' + t, v, () => { prefs.hear[k] = !v; save(); hear(); controls(); })), button('Elegir músicos…', 'Los músicos de la orquesta', () => root.Studio936Orquesta?.open()));
      if (sounds().some((x) => x[0].startsWith('canal:'))) { if (prefs.rate < 1) ui.menu.append(el('p', '', 'Lo grabado solo suena a velocidad 100%.')); else if (tone) ui.menu.append(el('p', '', 'En otro tono, de lo grabado solo suena la batería.')); }
    }
    ui.parts.replaceChildren(root.Studio936Secciones.choose(parts(), part, (key) => { again(() => { part = key; }); ui.parts.querySelector('.is-pick')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); })); where(song.steps[Math.max(0, at)]);
  }

  const onStep = (e) => { if (!playing) return; at = Number(e.detail.index) || 0; paint(); };
  const onStart = () => { playing = true; controls(); }, onStop = () => { if (!playing) return; playing = false; at = -1; paint(); controls(); };
  const onKey = (e) => {
    if (document.querySelector('.s936oq') || /^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) play(); }
  };
  let wide = 0; const onSize = () => { if (ui && wide !== innerWidth < 760) { wide = innerWidth < 760; board = null; paint(); } };
  function open(instance) {
    if (ui || !chart()?.practice) return; const list = parts(), only = root.Studio936Secciones?.pick(list) || list; part = instance || (list.length > 1 && only.length === 1 ? only[0].key : ''); // si en el Chart se ve una sola parte, se practica esa
    root.Studio936Secciones?.pause(true); styles(); before = { focus: document.activeElement }; menu = ''; looks = document.getElementById('s936viBtn'); chart().stopChartRhythmConsole({});
    const box = el('section', 's936pr'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Practicar');
    ui = { box, top: el('div', 's936pr-bar'), menu: el('div', 's936pr-menu'), parts: el('div', 's936pr-parts'), set: el('div', 's936pr-set'), sheet: el('div', 's936pr-hoja'), full: el('div', 's936pr-full'), play: el('div', 's936pr-play'), now: el('div', 's936pr-now'), next: el('div', 's936pr-next'), words: el('div', 's936pr-words'), count: el('div', 's936pr-count') }; ui.count.hidden = true;
    // La letra primero: quien canta y se acompaña lee la letra.
    const stage = el('div', 's936pr-stage'), row = ui.play; row.append(ui.now, ui.next); stage.append(ui.words, ui.sheet, row, ui.full); box.append(ui.top, ui.parts, ui.menu, stage, ui.count); document.body.append(box);
    engine().rate(prefs.rate); engine().tone(0); engine().style(''); shown = ''; hear(); view(); load(); paint(); controls(); box.querySelector('.is-main').focus();
    addEventListener('studio936:chart-practice-step', onStep); addEventListener('studio936:chart-practice-start', onStart); addEventListener('studio936:chart-practice-stop', onStop); addEventListener('keydown', onKey, true); wide = innerWidth < 760; addEventListener('resize', onSize);
    navigator.wakeLock?.request('screen').then((l) => { if (ui) lock = l; else l.release(); }).catch(() => {}); // que el iPad no se apague mientras tocas
  }
  function close() {
    root.Studio936Secciones?.pause(false);
    if (!ui) return; stop(); engine().rate(1); engine().tone(0); engine().style(''); engine().quiet({}); root.Studio936TrackRecorder?.setPractice?.(null);
    removeEventListener('studio936:chart-practice-step', onStep); removeEventListener('studio936:chart-practice-start', onStart); removeEventListener('studio936:chart-practice-stop', onStop); removeEventListener('keydown', onKey, true); removeEventListener('resize', onSize);
    timers.splice(0).forEach(clearTimeout); if (looks) (document.querySelector('.s936util') || document.body).append(looks); ui.box.remove(); ui = null; if (lock) lock.release().catch(() => {}); lock = null; if (before.focus?.isConnected) before.focus.focus();
  }
  // Para la hoja impresa (js/hoja.js): la canción completa, sin importar en qué posición va cada acorde.
  const printed = () => { const steps = engine().steps(''); return { steps, ...score(steps, (k) => root.Studio936Pentagram?.getNotes(k), engine().lyric, songText) }; };
  root.Studio936Practica = { open, close, sheet: printed };
})(typeof window !== 'undefined' ? window : globalThis);
