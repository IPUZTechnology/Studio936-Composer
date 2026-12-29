// La entrada del estudio: tu canción lista para tocar y cantar. La letra viene con sus acordes, y debajo está tu instrumento.
// Los mandos son los de arriba (▶, inicio, atrás, adelante, repetir, grabar). Sonando, sigue la canción; parada, tocas libre.
// Usa el mismo motor, los mismos mapas y la misma orquesta del Chart, que queda montado debajo.
(function (root) {
  'use strict';
  const chart = () => root.Studio936SuiteProChart, engine = () => chart().practice, guide = () => chart().guide, mandos = () => chart().mandos, T = () => root.Studio936TrackRecorder;
  const PREFS = 's936_entrada_vista_v1', SPEEDS = [.5, .75, 1], $ = (id) => (root.document ? document.getElementById(id) : null);
  let ui = null, capas = null, prefs = { rate: 1, loop: true, see: {}, hear: {}, vol: {}, bar: 'auto', face: '' }, sub = false, barOpen = true, zone = [], live = null, lone = false, mine = false, song = null, at = -1, still = 0, stamp = 0, playing = false, counting = null, timers = [], board = null, lock = null, kara = null, frame = 0, watch = 0, held = new Map(), state = '';
  try { Object.assign(prefs, JSON.parse(root.localStorage?.getItem(PREFS) || '{}')); } catch (_) {}
  const SEE = [['letra', 'Letra', true], ['encima', 'Acordes sobre la letra', true], ['completo', 'Instrumento', true], ['sigue', 'El acorde que sigue', false], ['canta', 'La nota que se canta', false], ['melodia', 'Partitura', false], ['grabado', 'Lo grabado', false]];
  const sees = (k) => prefs.see[k] ?? SEE.find((x) => x[0] === k)[2];
  const save = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (_) {} };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (text, title, fn, cls) => { const b = el('button', cls || 's936pr-btn', text); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.onclick = fn; return b; };

  // ── Lo que hay que tocar y cantar, tiempo por tiempo ──
  // steps: [{instance, section, bar, beat, chord}]. notes(instance) y lyric(section, bar) traen la letra; text(section), la que no tiene tiempos.
  // turn(instance): a qué renglón de la letra va cada sílaba; con eso cada frase se ve entera, como está escrita.
  function score(steps, notes, lyric, text, turn) {
    const chords = [], lines = []; let last = null;
    steps.forEach((s, i) => { const name = s.chord || ''; if (!last || name !== last.name || s.instance !== last.instance || (s.look || '') !== last.look) chords.push(last = { at: i, name, was: s.was || name, look: s.look || '', instance: s.instance, section: s.section, bar: s.bar, beat: s.beat }); });
    const bars = []; steps.forEach((s, i) => { const b = bars[bars.length - 1]; if (b && b.instance === s.instance && b.bar === s.bar && s.beat > b.beat) b.beat = s.beat; else bars.push({ at: i, instance: s.instance, section: s.section, bar: s.bar, beat: s.beat }); });
    const blocks = []; bars.forEach((b) => { const k = blocks[blocks.length - 1]; if (k && k[0].instance === b.instance && b.bar > k[k.length - 1].bar) k.push(b); else blocks.push([b]); });
    blocks.forEach((block) => {
      const sung = (notes(block[0].instance) || []).filter((n) => String(n.syllable || '').trim()).sort((a, b) => a.bar - b.bar || a.beat - b.beat), words = [], rows = [], row = (sung.length && turn && turn(block[0].instance)) || [];
      if (sung.length) block.forEach((b) => sung.filter((n) => n.bar === b.bar).forEach((n) => { const raw = n.syllable.trim(), join = /-$/.test(raw); words.push({ at: b.at + n.beat, bar: b.bar, text: join ? raw.slice(0, -1) : raw, join }); rows.push(row[n.s]); }));
      else block.forEach((b) => { const l = lyric(b.section, b.bar) || {}; if ((l.beats || []).some(Boolean)) l.beats.forEach((t, i) => t && words.push({ at: b.at + i, bar: b.bar, text: t })); else if (l.text) words.push({ at: b.at, bar: b.bar, text: l.text }); });
      if (words.length && rows.length && rows.every((r) => r != null)) { let was = null; words.forEach((w, i) => { if (rows[i] !== was) { was = rows[i]; lines.push({ at: w.at, words: [] }); } lines[lines.length - 1].words.push(w); }); return; }
      if (words.length) { for (let i = block[0].bar; i <= block[block.length - 1].bar; i += 2) { const w = words.filter((x) => x.bar >= i && x.bar < i + 2); if (w.length) lines.push({ at: w[0].at, words: w }); } return; }
      const free = String(text(block[0].section) || '').split(/\n+/).map((t) => t.trim()).filter(Boolean), size = block.length * 4;
      free.forEach((t, i) => { const start = block[0].at + Math.floor(i * size / free.length); lines.push({ at: start, words: [{ at: start, text: t }] }); });
    });
    return { steps, chords, lines };
  }
  // La línea que se canta en este tiempo: entra un tiempo antes, para alcanzar a leerla.
  const rowsOf = (key) => { try { return root.Studio936Letra.of(key).map((s) => s.line); } catch (_) { return null; } };
  const lineAt = (lines, i) => { let n = 0; lines.forEach((l, k) => { if (l.at <= i + 1) n = k; }); return n; };
  const chordAt = (chords, i) => { let n = 0; chords.forEach((c, k) => { if (c.at <= i) n = k; }); return n; };
  // La melodía sobre los mismos tiempos: [{at, end, midi}]. Una nota larga sigue encendida hasta que termina.
  function tune(steps, notes, tone) {
    const out = []; steps.forEach((s, i) => (notes(s.instance) || []).forEach((n) => { if (n.bar === s.bar && Math.floor(n.beat + 1e-6) === s.beat) out.push({ at: i + n.beat - s.beat, end: i + n.beat - s.beat + n.duration, midi: n.midi + tone }); })); return out;
  }
  // La zona que se repite son partes seguidas. Tocar otra la alarga hasta allá; tocar una punta la recorta; la única, vuelve toda la canción.
  function tap(keys, zone, key) {
    if (!zone.length) return [key]; const i = keys.indexOf(key), a = keys.indexOf(zone[0]), b = keys.indexOf(zone[zone.length - 1]); if (i < 0 || a < 0 || b < 0) return [key];
    if (i < a) return keys.slice(i, b + 1); if (i > b) return keys.slice(a, i + 1); if (a === b) return []; return i === a ? keys.slice(a + 1, b + 1) : i === b ? keys.slice(a, b) : [key];
  }
  // Qué acorde es lo que se está tocando: prueba cada nota como raíz y prefiere la que suena más abajo.
  const KINDS = [['', [0, 4, 7]], ['m', [0, 3, 7]], ['7', [0, 4, 7, 10]], ['maj7', [0, 4, 7, 11]], ['m7', [0, 3, 7, 10]], ['6', [0, 4, 7, 9]], ['m6', [0, 3, 7, 9]], ['sus4', [0, 5, 7]], ['sus2', [0, 2, 7]], ['dim', [0, 3, 6]], ['aug', [0, 4, 8]], ['m7b5', [0, 3, 6, 10]], ['dim7', [0, 3, 6, 9]], ['9', [0, 2, 4, 7, 10]], ['maj9', [0, 2, 4, 7, 11]], ['m9', [0, 2, 3, 7, 10]], ['add9', [0, 2, 4, 7]], ['7', [0, 4, 10]], ['maj7', [0, 4, 11]], ['m7', [0, 3, 10]]], LETTERS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  function nameOf(midis) {
    if (!midis.length) return ''; const low = ((Math.min(...midis) % 12) + 12) % 12, pcs = [...new Set(midis.map((m) => ((m % 12) + 12) % 12))]; if (pcs.length === 1) return LETTERS[low];
    let best = null; pcs.forEach((r) => KINDS.forEach(([k, set]) => { if (set.length !== pcs.length || !set.every((x) => pcs.includes((r + x) % 12))) return; const v = (r === low ? 0 : 1); if (!best || v < best.v) best = { v, name: LETTERS[r] + k + (v ? '/' + LETTERS[low] : '') }; }));
    return best ? best.name : pcs.length === 2 && pcs.includes((low + 7) % 12) ? LETTERS[low] + '5' : '';
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { score, lineAt, chordAt, tune, tap, nameOf }; return; }

  function songText(section) {
    try { return (root.Studio936AppBridge?.getEditorState?.()?.lyrics || JSON.parse(localStorage.getItem('studio936ComposerV25SongStructure') || '{}').lyrics || {})[section] || ''; } catch (_) { return ''; }
  }
  // «Intro instrumental sobre…», «Repetir dos veces»: son notas para el músico, no letra. Ahí mandan los acordes.
  const sungText = (section) => { const t = songText(section); return /\binstrumental\b|^final \/ outro/i.test(t) ? '' : t; };
  // En qué tono se está practicando, por su nombre: el de la canción más lo que se haya subido o bajado.
  const KEYS = [['C', 'Do'], ['C#', 'Do sostenido'], ['D', 'Re'], ['D#', 'Re sostenido'], ['E', 'Mi'], ['F', 'Fa'], ['F#', 'Fa sostenido'], ['G', 'Sol'], ['G#', 'Sol sostenido'], ['A', 'La'], ['A#', 'La sostenido'], ['B', 'Si']];
  function keyName(tone) {
    const at = KEYS.findIndex((k) => k[0] === document.getElementById('s936KeySelect')?.value), move = (tone > 0 ? '+' : '−') + Math.abs(tone); if (at < 0) return el('span', 's936pr-tono', !tone ? 'Tono original' : 'Tono ' + move);
    const k = KEYS[(at + tone + 12) % 12], s = el('span', 's936pr-tono'); s.append(el('b', '', k[0]), el('small', '', !tone ? 'original' : move)); s.title = 'Estás en ' + k[1] + (tone ? '. La canción es en ' + KEYS[at][1] + '.' : ', el tono de la canción.'); return s;
  }
  const parts = () => { try { return root.Studio936Pentagram.parts(); } catch (_) { return []; } }, bounds = () => chart().getSongSectionBoundaries();
  const face = () => prefs.face || ($('instrumentSelect')?.value === 'drums' ? 'bateria' : ''), map = () => sees('completo') && face() !== 'voz';
  // Lo que se está tocando: la canción completa o la zona. El mismo acorde en otra posición es otro mapa.
  function load() {
    const looks = new Map(), look = (s) => { const id = [s.section, s.bar, s.beat, s.chord].join(); if (!looks.has(id)) looks.set(id, s.chord ? JSON.stringify(guide().voicing({ ...s, name: s.chord })) || '' : ''); return looks.get(id); }, notes = (k) => root.Studio936Pentagram?.getNotes(k);
    mark(); const cut = zone.length && !live.whole; song = score(engine().steps(zone.length ? zone : '', cut).map((s) => ({ ...s, look: look(s) })), notes, engine().lyric, sungText, rowsOf); if (cut) song = rep().crop(song, live.parts); song.tune = tune(song.steps, notes, engine().tone()); board = null; at = -1; state = stateOf();
    const end = (t) => { const k = song.steps[Math.floor(t)]?.instance; let i = Math.floor(t); while (i < song.steps.length && song.steps[i].instance === k) i++; return i; };
    kara?.set({ lines: root.Studio936Karaoke.prepare(song.lines, song.steps.length, end), chords: song.chords, total: song.steps.length, loop: prefs.loop }); still = here();
  }
  // Dónde está la línea de la canción, para mostrar esa parte aunque esté parada.
  function here() { let left = Math.floor((mandos().bars() || 0) + .001); const b = bounds().find((x) => left < x.bars || ((left -= x.bars), false)), i = b ? song.steps.findIndex((s) => s.instance === b.instanceKey && s.bar === left) : -1; return Math.max(0, i); }
  const startOf = (key) => { let n = 0; for (const b of bounds()) { if (b.instanceKey === key) return n; n += Number(b.bars) || 0; } return 0; };

  function styles() {
    if ($('s936pr-css')) return; const s = el('style'); s.id = 's936pr-css'; s.textContent = `
.s936pr{position:fixed;left:0;right:0;bottom:0;top:var(--s936en-top,200px);z-index:900;display:flex;flex-direction:column;gap:12px;padding:14px max(20px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left));background:#07090b;color:#e8f4f2;font:500 14px/1.35 Inter,system-ui,sans-serif;overflow-x:hidden;overflow-y:auto}
.s936pr *,.s936en-cfg *,.s936en-rate *{box-sizing:border-box}.s936pr [hidden],.s936en-cfg [hidden]{display:none!important}
.s936pr>*{width:100%;max-width:1680px;align-self:center}
.s936pr button,.s936en-cfg button,.s936en-rate button{font:inherit;cursor:pointer}
:is(.s936pr,.s936en-cfg,.s936en-rate) :is(button,select,input):focus-visible{outline:2px solid #00ffcc;outline-offset:2px}
body.s936-en{overflow:hidden!important}body:is(#s936deck,.s936-en).s936-en header .song-center .song-row.song-row,body.s936-en header .tempo-zone .bpm-line .preset-btn.preset-btn,body:is(#s936deck,.s936-en) header .preset-btn.preset-btn,body.s936-en header #bpmDisplay{display:none!important}
/* La configuración: una sola línea, arriba. */
.s936en-cfg{display:none;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;font:600 14px/1 Inter,system-ui,sans-serif;color:#dbe9e6;margin-top:4px}body.s936-en .s936en-cfg,body.s936-en .s936en-rate{display:flex}
.s936en-cfg>*{display:flex;align-items:center;gap:8px;height:38px;padding:0 12px;border-radius:12px;background:rgba(0,0,0,.42);box-shadow:inset 0 0 0 1px rgba(38,232,224,.28);color:inherit;border:0;white-space:nowrap}.s936en-cfg span.is-name{color:#9fb8b4;font-weight:500}
.s936en-cfg select{height:36px;border:0;background:transparent;color:#fff;font:700 14px/1 Inter,system-ui,sans-serif;cursor:pointer;max-width:170px}.s936en-cfg select option{background:#11171a;color:#fff}
.s936en-cfg div button{width:34px;height:34px;border:0;border-radius:9px;background:none;color:#fff;font-size:18px;font-weight:700}.s936en-cfg div button.is-keep{width:auto;padding:0 10px;font-size:13px;color:#ffc857}.s936en-cfg div button:hover{background:rgba(255,255,255,.1)}
.s936en-cfg>button[aria-expanded=true]{background:#0d4a48;box-shadow:inset 0 0 0 1.500px #26e8e0}
.s936pr-tono{display:flex;align-items:baseline;justify-content:center;gap:5px;min-width:84px;white-space:nowrap;font-weight:700}.s936pr-tono b{font-size:19px;color:#26e8e0}.s936pr-tono small{font-size:12px;color:#9fb5b1}
.s936en-rate{display:none;gap:5px}.s936en-rate button{height:34px;min-width:44px;padding:0 6px;border:0;border-radius:9px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);color:#cfe0dd;font:700 12px/1 Inter,system-ui,sans-serif}.s936en-rate button[aria-pressed=true]{background:#26e8e0;color:#04211f;box-shadow:none}
.s936en-bpm{display:none;flex-direction:column;align-items:center;font:800 20px/1 Inter,system-ui,sans-serif;color:#00ffcc}.s936en-bpm small{font-size:10px;font-weight:700;color:#8fd9cf;margin-top:2px}body.s936-en .s936en-bpm{display:flex}
/* Lo que se ve y lo que se oye: una subbarra que baja, sin tapar la letra. */
.s936pr-fold{display:grid;grid-template-rows:0fr;opacity:0;margin-top:-12px;transition:grid-template-rows .5s cubic-bezier(.35,.02,.12,1),opacity .4s,margin .5s;visibility:hidden}.s936pr-fold>*{overflow:hidden;min-height:0}.s936pr-fold.is-open{grid-template-rows:1fr;opacity:1;margin-top:0;visibility:visible}
.s936pr-sub{display:flex;flex-direction:column;gap:8px;border-radius:14px;background:#0f191b}.s936pr-sub>div{display:flex;flex-wrap:wrap;align-items:center;gap:7px;padding:0 12px}.s936pr-sub>div:first-child{padding-top:10px}.s936pr-sub>div:last-child{padding-bottom:10px}.s936pr-sub h4{flex:0 0 40px;margin:0;font:800 14px/1 Inter,system-ui,sans-serif;color:#26e8e0;letter-spacing:0;text-transform:none}.s936pr-sub p{margin:0;flex:1 1 100%;padding-left:47px;font-size:12.500px;color:#ffd58a}
.s936pr-chip{display:flex;align-items:center;gap:9px;height:38px;padding:0 13px;border:0;border-radius:10px;background:rgba(255,255,255,.055);color:#93a9a5;font-weight:650!important;white-space:nowrap}.s936pr-chip::before{content:'';width:9px;height:9px;border-radius:50%;box-shadow:inset 0 0 0 1.500px #6d827e;flex:none}.s936pr-chip.is-on{background:rgba(38,232,224,.15);color:#eafffc}.s936pr-chip.is-on::before{background:#26e8e0;box-shadow:0 0 7px #26e8e0}
.s936pr-mix{display:flex;align-items:center;border-radius:10px;background:rgba(255,255,255,.055)}.s936pr-mix.is-on{background:rgba(38,232,224,.15)}.s936pr-mix .s936pr-chip{background:none}.s936pr-mix input{width:84px;height:30px;margin:0 12px 0 0;accent-color:#26e8e0;cursor:pointer}.s936pr-mix:not(.is-on) input{display:none}
.s936pr-gap{flex:0 0 1px;height:24px;margin:0 6px;background:rgba(255,255,255,.14)}
/* Los instrumentos: con sus dibujos cuando se escoge, recogidos cuando se toca. */
.s936pr-tiles{display:flex;gap:8px}.s936pr-tile{position:relative;display:flex;flex:1 1 0;min-width:84px;flex-direction:column;align-items:center;justify-content:center;gap:3px;height:76px;padding:6px;border:0;border-radius:13px;background:#0d1517;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);color:#b9cbc8;font-weight:650!important;font-size:13px!important;transition:background .25s}.s936pr-tile:hover{background:#142124}.s936pr-tile .s936ic{width:46px;height:42px}
.s936pr-tile.is-on{background:#0d3a3a;box-shadow:inset 0 0 0 2px #26e8e0;color:#fff}.s936pr-tile select{max-width:100%;border:0;background:transparent;color:#fff;font:650 13px/1.2 Inter,system-ui,sans-serif;text-align:center;cursor:pointer}.s936pr-tile select option{background:#11171a}
.s936pr-row{display:flex;align-items:center;gap:10px;flex:none;min-width:0}.s936pr-parts{display:flex;flex:1 1 0;min-width:0}.s936pr-pill{display:flex;align-items:center;gap:8px;flex:none;height:46px;padding:0 14px 0 9px;border:0;border-radius:12px;background:#0d3a3a;box-shadow:inset 0 0 0 1.500px #26e8e0;color:#fff;font-weight:750!important}.s936pr-pill .s936ic{width:30px;height:30px}.s936pr-pill i{font-style:normal;color:#7dffe0;transition:transform .4s}.s936pr-pill[aria-expanded=true]{padding:0;width:46px;justify-content:center;background:rgba(255,255,255,.055);box-shadow:none}.s936pr-pill[aria-expanded=true] span{display:none}.s936pr-pill[aria-expanded=true] i{transform:rotate(180deg)}
.s936pr-parts .is-zone{opacity:1;box-shadow:inset 0 0 0 2px #ffc857!important}
.s936pr-stage{position:relative;display:flex;flex:1 1 0;flex-direction:column;gap:12px;min-height:280px;container-type:size}
.s936pr-full{position:relative;display:flex;flex:none;flex-direction:column;gap:8px;width:100%}
.s936pr-full .tb-kit{flex:none;height:clamp(130px,50cqh,380px);min-height:0}
.s936pr-keys.s936-ch-piano-mini{width:100%!important;max-width:none!important;height:clamp(110px,46cqh,360px)!important;touch-action:none;user-select:none;-webkit-user-select:none}
.s936pr-keys .s936-ch-pw{display:flex;align-items:flex-end;justify-content:center;cursor:pointer}
.s936pr-keys .s936-ch-pw b{display:none;padding-bottom:8px;font:800 13px/1 Inter,system-ui,sans-serif;color:#00201a;pointer-events:none}
.s936pr-keys .s936-ch-pw:is(.hit-k,.is-mel) b,.s936pr-keys .s936-ch-pw.is-do b{display:block}
.s936pr-keys .s936-ch-pw.is-do:not(.hit-k,.is-mel) b{color:#8a9693;font-weight:600;font-size:11px}
.s936pr-keys .is-soon{box-shadow:inset 0 -11px 0 #00c9a2}
.s936pr-keys .is-mel{background:#ffd23f!important}
.s936pr-keys .is-down{background:#8fd8ff!important}.s936pr-keys .is-down b{display:block}
.s936pr-neck{display:flex;flex-direction:column;padding:6px 0 4px;border-radius:12px;background:linear-gradient(180deg,#2c1c10,#1d120a);touch-action:manipulation;user-select:none;-webkit-user-select:none}
.s936pr-cuerda{display:flex;align-items:stretch;height:clamp(17px,6.8cqh,52px)}
.s936pr-cuerda button{position:relative;display:flex;align-items:center;justify-content:center;flex:1 1 0;min-width:0;padding:0;border:0;border-left:2px solid #8f8a80;background:linear-gradient(transparent calc(50% - 1px),#cfc6b2 calc(50% - 1px),#cfc6b2 calc(50% + 1px),transparent calc(50% + 1px));cursor:pointer}
.s936pr-cuerda button:first-child{border-left:0}
.s936pr-cuerda button.is-open{flex:0 0 clamp(44px,5vw,76px);border-left:6px solid #00e0b6;background:none;gap:4px;color:#d8c7a0;font:700 13px/1 Inter,system-ui,sans-serif}
.s936pr-cuerda button:focus-visible{outline:2px solid #00ffcc;outline-offset:-2px}
.s936pr-cuerda i{display:none;align-items:center;justify-content:center;height:clamp(17px,6cqh,40px);min-width:clamp(17px,6cqh,40px);border-radius:99px;font:800 clamp(10px,2.4cqh,14px)/1 Inter,system-ui,sans-serif;pointer-events:none}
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
@keyframes s936prA{from{filter:brightness(1.16)}to{filter:none}}@keyframes s936prB{from{filter:brightness(1.16)}to{filter:none}}
@media (prefers-reduced-motion:reduce){.s936pr-keys .late,.s936pr-cuerda .late i{animation:none!important}}
.s936pr-mine{position:absolute;left:50%;top:-6px;z-index:3;display:flex;align-items:baseline;gap:10px;padding:8px 18px;border-radius:99px;background:#0d3a3af0;box-shadow:0 6px 22px #000a,inset 0 0 0 1.500px #26e8e0;transform:translate(-50%,-100%);font-weight:600;color:#a9d8d2;opacity:0;transition:opacity .35s;pointer-events:none}.s936pr-mine.is-on{opacity:1}.s936pr-mine b{font-size:22px;color:#fff}
.s936pr-hoja{display:flex;flex-direction:column;gap:6px;width:100%;max-width:1200px;align-self:center;flex:none}.s936pr-hoja .s936-ch-sheetline{pointer-events:none}
.s936pr-cuatro{display:flex;gap:4px}.s936pr-cuatro i{flex:1;height:5px;border-radius:3px;background:rgba(255,255,255,.12)}.s936pr-cuatro i.is-on{background:#26e8e0}
.s936pr-canal{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#9fb3af}
.s936pr-count{position:absolute;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;max-width:none!important;pointer-events:none;background:rgba(7,9,11,.5)}.s936pr-count b{font-size:min(30vh,260px);font-weight:800;line-height:1;color:#26e8e0;animation:s936prN .62s cubic-bezier(.3,0,.2,1) both}
@keyframes s936prN{0%{opacity:0;transform:scale(1.35)}35%{opacity:1;transform:none}100%{opacity:.25;transform:scale(.94)}}
@media (prefers-reduced-motion:reduce){.s936pr-count b{animation:none}}
@media (max-width:900px){.s936pr{padding-inline:12px;gap:10px}.s936pr-tiles{overflow-x:auto;scrollbar-width:none}.s936pr-tile{flex:1 0 80px}.s936pr-keys .s936-ch-pw b{font-size:10px!important}}
@media (max-height:840px) and (min-width:761px){.s936pr-tile{flex-direction:row;gap:7px;height:50px}.s936pr-tile .s936ic{width:32px;height:32px}.s936pr-stage{min-height:236px}}
@media (max-width:760px){.s936pr-full .s936pr-keys.s936-ch-piano-mini{height:clamp(110px,38cqh,200px)!important}.s936pr-stage{min-height:380px}.s936pr-pill span:not(.s936ic){display:none}.s936pr-sub h4{flex-basis:100%}.s936pr-sub p{padding:0}}`;
    document.head.append(s);
  }

  // ── El instrumento completo: el acorde de ahora y, si se pide, el que sigue y la nota que se canta. También se puede tocar ──
  const NAMES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'], BLACK = [1, 3, 6, 8, 10], isBlack = (m) => BLACK.includes(((m % 12) + 12) % 12);
  const midisOf = (c) => (c && c.name ? (guide().midis(c.name, guide().voicing(c)) || []).map(Number).filter(Number.isFinite) : []);
  const shapeOf = (c) => guide().shape(c?.name || 'C', c?.name ? guide().voicing(c) : null);
  // El nombre de la nota según el acorde: en E7 es Sol♯; en Fm, La♭.
  const SHARP = { 1: 'Do♯', 3: 'Re♯', 6: 'Fa♯', 8: 'Sol♯', 10: 'La♯' }, FLAT = { 1: 'Re♭', 3: 'Mi♭', 6: 'Sol♭', 8: 'La♭', 10: 'Si♭' }, ROOT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function spanish(m, chord) {
    const pc = ((m % 12) + 12) % 12, r = /^([A-G])([#♯b♭]?)/.exec(chord || ''); if (!r || !SHARP[pc]) return NAMES[pc];
    if (r[2]) return (/[#♯]/.test(r[2]) ? SHARP : FLAT)[pc]; const gap = (pc - ROOT[r[1]] + 12) % 12; return ([2, 4, 6, 9, 11].includes(gap) || (gap === 7) ? SHARP : FLAT)[pc];
  }
  function sound(b) { b.addEventListener('pointerdown', () => { root.Studio936AppBridge?.playNoteTo?.(root.Studio936AppBridge.liveOut?.() || root.__studio936MasterBus, guide().sound(), Number(b.dataset.midi), .9, 0, .8); const m = Number(b.dataset.midi), id = Symbol(); press(m, id, true); b.classList.add('is-down'); setTimeout(() => { b.classList.remove('is-down'); press(m, id, false); }, 900); }); }
  // Lo que se toca en la pantalla o en el teclado conectado: parada la canción, dice qué acorde es.
  function press(m, id, on) {
    if (on) held.set(id, m); else held.delete(id); if (!ui) return; const name = playing || counting || held.size < 2 ? '' : nameOf([...held.values()]);
    if (name) ui.mine.replaceChildren('Estás tocando', el('b', '', name)); ui.mine.classList.toggle('is-on', !!name);
  }
  function onLive(e) {
    const { midi, on } = e.detail; press(midi, 'midi' + midi, on); if (!board || !map() || board.kit) return;
    if (!board.sh) { board.cells.get(midi)?.classList.toggle('is-down', on); return; }
    const same = [...board.cells.values()].filter((b) => Number(b.dataset.midi) === midi); (same.find((b) => b.classList.contains('hit-k')) || same[0])?.classList.toggle('is-down', on);
  }
  function build() {
    const host = ui.full; host.replaceChildren(ui.mine); if (face() === 'bateria') { const kit = root.Studio936Tambores.kit(); host.append(kit); board = { kit, cells: new Map() }; return; }
    const sh = shapeOf(song.chords.find((c) => c.name)), cells = new Map();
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
    board = { cells, sh, id: '' };
  }
  function full(k, now, next, i) {
    if (!board) build(); if (board.kit) return; const { cells, sh } = board;
    const marks = (c) => (!c || !c.name ? [] : sh ? (shapeOf(c)?.frets || []).map((f, n) => [n, f]).filter(([, f]) => Number.isFinite(parseInt(f, 10))).map(([n, f]) => n + '_' + Number(f)) : midisOf(c));
    if (board.id !== String(k)) {
      board.id = String(k); const on = marks(now), soon = sees('sigue') && next && next !== now ? marks(next).filter((m) => !on.includes(m)) : [];
      cells.forEach((b, m) => { b.classList.toggle('hit-k', on.includes(m)); b.classList.toggle('is-soon', soon.includes(m)); b.classList.remove('is-mute', 'late', 'dos'); const was = on.includes(m) || soon.includes(m); if (was) b.lastElementChild.textContent = spanish(Number(b.dataset.midi), (on.includes(m) ? now : next).name); });
      if (sh && now?.name) (shapeOf(now)?.frets || []).forEach((f, n) => { const o = cells.get(n + '_0'), mute = !Number.isFinite(parseInt(f, 10)); o.classList.toggle('is-mute', mute && !o.classList.contains('is-soon')); o.querySelector('i').textContent = o.classList.contains('is-mute') ? '×' : spanish(Number(o.dataset.midi), (o.classList.contains('is-soon') ? next : now).name); });
    }
    if (at >= 0 && song.steps[i]?.rhythm !== 'rest') cells.forEach((b) => { if (b.classList.contains('hit-k')) { b.classList.add('late'); b.classList.toggle('dos', i % 2 === 1); } });
  }
  // La nota de la melodía, en su tiempo exacto (solo en las teclas).
  function light(i) {
    if (!board || board.sh || board.kit || !map()) return; const beat = 60000 / (chart().getCurrentChartBpm() || 95), mark = (t) => { const on = at < 0 || !sees('canta') ? [] : song.tune.filter((n) => n.at <= t + .001 && n.end - .06 > t).map((n) => n.midi); board.cells.forEach((b, m) => b.classList.toggle('is-mel', on.includes(m))); };
    mark(i); if (at >= 0) [...new Set(song.tune.flatMap((n) => [n.at, n.end - .06]))].filter((t) => t > i && t < i + 1).forEach((t) => timers.push(setTimeout(() => mark(t), (t - i) * beat)));
  }
  const onHit = (e) => { if (!board?.kit || !ui) return; const id = e.detail.lane, wait = Math.max(0, e.detail.in * 1000); setTimeout(() => { const n = ui?.full.querySelector('[data-hit="' + CSS.escape(id) + '"]'); if (!n) return; n.classList.remove('is-hit'); void n.getBoundingClientRect(); n.classList.add('is-hit'); setTimeout(() => n.classList.remove('is-hit'), 170); }, wait); };

  // Por dónde va la canción, en la fila de partes.
  function where(step) {
    ui.parts.querySelectorAll('.s936sc-chip').forEach((c) => { const on = step && c.dataset.key === step.instance, bars = on && parts().find((p) => p.key === step.instance)?.bars || 4; c.classList.toggle('is-now', !!on); c.style.setProperty('--p', on && at >= 0 ? Math.min(1, (step.bar + (step.beat + 1) / 4) / bars) : 0); if (on && c.dataset.key !== where.last) { where.last = c.dataset.key; const box = c.parentNode, a = c.offsetLeft - 60; if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: a, behavior: 'smooth' }); } });
  }
  function paint() {
    if (!ui) return; const i = at >= 0 ? at : still, k = chordAt(song.chords, i), now = song.chords[k], next = song.chords[k + 1] || (prefs.loop ? song.chords[0] : null), step = song.steps[i];
    if (map()) full(k, now, next, i); where(step); ui.rep.now(step); sheet(step); light(i); if (at < 0) ui.kara.show(i, false, 600, step);
  }
  // El movimiento de la letra va cuadro a cuadro, con el mismo reloj de la canción.
  function run() { frame = requestAnimationFrame(run); if (!ui || at < 0 || !sees('letra')) return; const beat = 60000 / (chart().getCurrentChartBpm() || 95); ui.kara.show(at + Math.min(.999, (performance.now() - stamp) / beat), true, beat, song.steps[at]); }
  // Los 4 compases donde vamos: la melodía escrita y lo que ya está grabado, solo para mirar.
  function sheet(step) {
    const h = ui.sheet; h.hidden = !step || !(staff() || sees('grabado')); if (h.hidden) { h.dataset.at = ''; return; }
    const from = Math.floor(step.bar / 4) * 4, total = parts().find((p) => p.key === step.instance)?.bars || from + 4, bars = Math.min(4, total - from), id = [step.instance, from, staff(), sees('grabado')].join();
    if (h.dataset.at !== id) {
      h.dataset.at = id; h.replaceChildren(); const four = el('div', 's936pr-cuatro'); for (let b = 0; b < 4; b++) { const d = el('i'); if (b >= bars) d.style.visibility = 'hidden'; four.append(d); }
      if (staff()) root.Studio936Pentagram?.renderSheetLine(h, step.instance, { from, bars, cols: 4, tone: engine().tone() }); h.append(four);
      if (sees('grabado')) { const T = root.Studio936TrackRecorder, all = T?.blockParts(step.instance, from, bars) || {}; Object.keys(all).forEach((k) => { const info = T.laneInfo(k), r = el('div', 's936pr-canal', info.icon + ' ' + info.label); r.append(root.Studio936Bloques.track(all[k], info, 4)); h.append(r); }); if (!Object.keys(all).length) h.append(el('div', 's936pr-canal', 'Nada grabado en estos compases.')); }
    }
    h.querySelectorAll('.s936pr-cuatro i').forEach((d, b) => d.classList.toggle('is-on', at >= 0 && b === step.bar - from));
  }
  const staff = () => sees('melodia') || (face() === 'voz' && !!song?.tune.length);
  function view() {
    ui.kara.box.hidden = !sees('letra'); ui.kara.box.classList.toggle('no-chords', !sees('encima')); ui.full.hidden = !map(); ui.box.classList.toggle('sin-letra', !sees('letra'));
  }
  // ── Qué suena y a qué volumen, solo mientras se practica ──
  function sounds() {
    const h = prefs.hear, on = (id, def) => h[id] ?? def, out = [['tu', 'Tu instrumento', on('tu', true)]];
    if (root.Studio936Orquesta?.on()) out.push(['banda', 'La orquesta', on('banda', true)]); out.push(['bateria', 'Batería', on('bateria', true)], ['metro', 'Metrónomo', on('metro', false)]);
    if (T()?.lanesOfSong) { out.push(['guia', 'Melodía guía', on('guia', !T().guideMuted())]); T().lanesOfSong().forEach((id) => { const i = T().laneInfo(id); out.push(['canal:' + id, 'Canal ' + i.label, on('canal:' + id, !T().laneMuted(id))]); }); }
    return out;
  }
  function hear() {
    const list = sounds(), on = (id) => !list.some((x) => x[0] === id && !x[2]), vol = (id) => prefs.vol[id] ?? 1, mix = {}; list.forEach(([id, , v]) => { if (id === 'guia') mix.guia = v && vol(id); else if (id.startsWith('canal:')) mix[id.slice(6)] = v && vol(id); });
    engine().quiet({ tu: !on('tu'), banda: !on('banda'), bateria: !on('bateria'), vol: { tu: vol('tu'), banda: vol('banda'), bateria: vol('bateria') } }); T()?.setPractice?.(mix);
  }

  function tick(ctx, when, strong) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = strong ? 1500 : 1000; g.gain.setValueAtTime(.22, when); g.gain.exponentialRampToValueAtTime(.001, when + .07); o.connect(g); g.connect(root.__studio936MasterBus || ctx.destination); o.start(when); o.stop(when + .08); }
  const busy = () => playing || !!counting, recording = () => !!T()?.isRecordingActive?.();
  const lamp = (on) => { const b = $('playBtn'); if (b) b.className = on ? 'btn btn-all btn-song-active' : 'btn btn-all'; };
  function halt() { capas?.stop(); if (counting) { counting.forEach(clearTimeout); counting = null; lamp(false); } if (ui) { ui.count.hidden = true; } if (playing) chart().stopChartRhythmConsole({}); playing = false; at = -1; }
  function stop() { halt(); if (!ui) return; still = here(); bar(); paint(); }
  const go = () => engine().play(prefs.loop, prefs.hear.metro);
  // Un compás de conteo para acomodar las manos, y arranca donde está la línea.
  function play() {
    if (busy()) return stop(); chart().stopChartRhythmConsole({}); root.Studio936AppBridge?.stopPlayback?.(); const beat = 60 / chart().getCurrentChartBpm(), ctx = root.__studio936AudioCtx; if (ctx) ctx.resume(); counting = []; held.clear(); press(0, 'x', false); lamp(true); if (prefs.bar === 'auto') barOpen = false; bar();
    for (let i = 0; i < 4; i++) counting.push(setTimeout(() => { if (ctx) tick(ctx, ctx.currentTime, !i); ui.count.hidden = false; ui.count.replaceChildren(el('b', '', i + 1)); }, i * beat * 1000));
    counting.push(setTimeout(() => { counting = null; ui.count.hidden = true; if (!go()) { lamp(false); bar(); } }, 4 * beat * 1000));
  }
  // Un cambio mientras suena: sigue desde el mismo compás.
  const again = (change) => { const was = playing; if (busy()) halt(); if (change) change(); load(); paint(); controls(); if (was) go(); };
  function setLoop(on) { prefs.loop = on; save(); if (ui) again(inside); mine = true; rep()?.tell(); mine = false; loopKey(); }
  function loopKey() { const b = $('s936Loop'); if (!b) return; b.classList.toggle('active', prefs.loop); b.setAttribute('aria-pressed', String(prefs.loop)); b.dataset.tip = rep()?.tip() || 'Repetir'; }
  // Lo marcado (js/repetir.js) es lo mismo aquí y en los canales. Si la línea quedó por fuera, va al comienzo.
  const rep = () => root.Studio936Repetir;
  function mark() { live = rep().live(); zone = live ? live.parts.map((p) => p.key) : []; }
  function inside() { mark(); const at = mandos().bars() || 0; if (live && (at < live.range[0] || at >= live.range[1])) mandos().to(live.range[0]); }
  function pick(m) { if (!ui || recording()) return; lone = false; again(() => { mine = true; rep().set(m, false); mine = false; capas.fresh(); inside(); }); }
  root.addEventListener?.('studio936:repetir', () => { if (ui && !mine) again(inside); });
  function choose(key) {
    const keys = parts().map((p) => p.key); if (!prefs.loop) { if (!recording()) { mandos().to(key ? startOf(key) : 0); if (!playing) { still = here(); paint(); } } return; }
    const next = key ? tap(keys, zone, key) : []; pick(rep().sections(next));
  }

  // ── Los instrumentos: nueve a la vista; los parecidos se escogen dentro del suyo ──
  const FAMILY = [['piano', 'Piano', ['piano']], ['guitar', 'Guitarra', ['guitar', 'guitarSteel', 'guitarElectric', 'lead', 'banjo']], ['bass', 'Bajo', ['bass', 'bajoSub', 'bajoAcido', 'bajoReese', 'bajoWobble']], ['ukulele', 'Ukelele', ['ukulele']], ['violin', 'Cuerdas', ['violin', 'cello', 'cuerdas']], ['sax', 'Vientos', ['sax', 'trumpet', 'metales', 'acordeon']], ['epiano', 'Teclado', ['epiano', 'rhodes', 'organ', 'synth', 'stab', 'pluck', 'colchon']]];
  function instrument(id) { const mix = $('instrumentSelect'); again(() => { prefs.face = ''; if (mix && mix.value !== id) { mix.value = id; mix.dispatchEvent(new Event('change', { bubbles: true })); } save(); hear(); view(); }); }
  function look(id) { again(() => { const mix = $('instrumentSelect'); if (mix?.value === 'drums') { mix.value = 'piano'; mix.dispatchEvent(new Event('change', { bubbles: true })); } prefs.face = id; save(); view(); }); }
  function tiles() {
    const mix = $('instrumentSelect'), now = face() || mix?.value || 'piano', label = (id) => [...(mix?.options || [])].find((o) => o.value === id)?.textContent.trim() || id, art = (id) => root.Studio936Iconos.art(id); let title = '', icon = null;
    const list = FAMILY.map(([id, name, all]) => {
      const on = all.includes(now); if (on) { title = all.length > 1 ? label(now) : name; icon = art(now); } if (!on || all.length < 2) { const b = button('', name, () => instrument(all.includes(prefs['last' + id]) ? prefs['last' + id] : id), 's936pr-tile' + (on ? ' is-on' : '')); b.append(art(id), el('span', '', name)); b.setAttribute('aria-pressed', String(on)); return b; }
      const b = el('div', 's936pr-tile is-on'), s = el('select'); s.setAttribute('aria-label', name + ': cuál'); all.forEach((x) => s.append(new Option(label(x), x))); s.value = now; s.onchange = () => { prefs['last' + id] = s.value; instrument(s.value); }; b.append(art(now), s); return b;
    });
    [['bateria', 'Batería', 'bateria'], ['voz', 'Voz', 'voz']].forEach(([id, name, pic]) => { const on = now === id; if (on) { title = name; icon = art(pic); } const b = button('', name, () => look(id), 's936pr-tile' + (on ? ' is-on' : '')); b.append(art(pic), el('span', '', name)); b.setAttribute('aria-pressed', String(on)); list.push(b); });
    ui.tiles.replaceChildren(...list); ui.pill.replaceChildren(icon || art('piano'), el('span', '', title), el('i', '', '▾'));
  }
  function bar() { if (!ui) return; const open = barOpen && !sub; ui.tileFold.classList.toggle('is-open', open); ui.pill.setAttribute('aria-expanded', String(open)); ui.pill.title = open ? 'Recoger los instrumentos' : 'Cambiar de instrumento'; ui.pill.setAttribute('aria-label', ui.pill.title); }

  function tempo() {
    const bpm = Math.round(chart().getCurrentChartBpm() / engine().rate()), now = Math.round(bpm * prefs.rate); ui.bpm.replaceChildren(String(now), ...(prefs.rate < 1 ? [el('small', '', 'de ' + bpm)] : []));
    ui.rate.replaceChildren(...SPEEDS.map((v) => { const b = button(v * 100 + '%', v === 1 ? 'A su tempo: ' + bpm : 'Practicar más lento: ' + Math.round(bpm * v), () => again(() => { prefs.rate = v; engine().rate(v); save(); }), 'is-rate'); b.setAttribute('aria-pressed', String(prefs.rate === v)); return b; }));
  }
  function controls() {
    if (!ui) return; const mine = $('styleSelect'), style = el('select'), tone = engine().tone(), name = (t) => el('span', 'is-name', t), box = (...n) => { const d = el('div'); d.append(...n); return d; };
    style.setAttribute('aria-label', 'Estilo para practicar'); if (mine) { [...mine.options].forEach((o) => style.append(new Option(o.textContent, o.value))); style.value = engine().style() || mine.value; }
    style.onchange = () => again(() => engine().style(style.value === mine.value ? '' : style.value)); const shift = (d) => { if (Math.abs(tone + d) <= 6) again(() => engine().tone(tone + d)); };
    const key = box(name('Clave'), button('−', 'Bajar medio tono', () => shift(-1), ''), keyName(tone), button('+', 'Subir medio tono', () => shift(1), '')); if (tone) { key.append(button('Original', 'Volver al tono de la canción', () => again(() => engine().tone(0)), 'is-keep'), button('Dejar así', 'Cambiar la canción a este tono', () => { const k = $('s936KeySelect'), i = KEYS.findIndex((x) => x[0] === k.value); again(() => { engine().tone(0); k.value = KEYS[(i + tone + 12) % 12][0]; k.dispatchEvent(new Event('change', { bubbles: true })); }); }, 'is-keep')); }
    const see = button('Ver y oír ' + (sub ? '▴' : '▾'), 'Qué ver y qué oír', () => { sub = !sub; controls(); }, ''); see.setAttribute('aria-expanded', String(sub)); const mp3 = button('Karaoke desde MP3', 'Trae una canción y cántala con su letra', () => root.Studio936KaraokeMp3.open(), ''); ui.cfg.replaceChildren(box(name('Estilo'), style), key, see, mp3); tempo(); loopKey(); tiles(); bar();
    ui.subFold.classList.toggle('is-open', sub); mixer(tone);
    const chips = root.Studio936Secciones.choose(parts(), '', choose); chips.querySelectorAll('.s936sc-chip').forEach((c) => { const on = zone.includes(c.dataset.key); c.classList.toggle('is-zone', on); c.classList.toggle('is-off', !!zone.length && !on); const b = c.firstElementChild; b.setAttribute('aria-pressed', String(on)); b.title = prefs.loop ? (on ? 'Quitar de lo que se repite' : 'Repetir ' + b.getAttribute('aria-label')) : 'Ir a ' + b.getAttribute('aria-label'); }); chips.querySelector('.s936sc-all')?.setAttribute('aria-pressed', String(!zone.length)); capas.draw(); ui.capaFold.classList.toggle('is-open', capas.on()); ui.repFold.classList.toggle('is-open', prefs.loop && ui.rep.draw()); where.last = ''; ui.parts.replaceChildren(chips); where(song.steps[at >= 0 ? at : still]);
  }
  function mixer(tone) {
    const chip = (text, title, on, fn) => { const b = button(text, title, fn, 's936pr-chip' + (on ? ' is-on' : '')); b.setAttribute('aria-pressed', String(on)); return b; }, row = (title, ...n) => { const d = el('div'); d.append(el('h4', '', title), ...n); return d; }, redo = () => { save(); view(); board = null; ui.kara.resize(); paint(); controls(); };
    const only = (letra, inst) => () => { prefs.see.letra = letra; prefs.see.completo = inst; if (face() === 'voz' && inst) prefs.face = ''; redo(); }, is = (l, i) => sees('letra') === l && sees('completo') === i;
    const see = row('Ver', chip('Solista', 'Letra e instrumento', is(true, true), only(true, true)), chip('Solo letra', 'Puro karaoke', is(true, false), only(true, false)), chip('Solo instrumento', 'Sin la letra', is(false, true), only(false, true)), el('span', 's936pr-gap'),
      ...SEE.filter(([k]) => k !== 'letra' && k !== 'completo').map(([k, t]) => chip(t, 'Ver: ' + t, sees(k), () => { prefs.see[k] = !sees(k); redo(); })), el('span', 's936pr-gap'),
      (() => { const names = { auto: 'Barra: se recoge al tocar', open: 'Barra: siempre abierta', closed: 'Barra: siempre recogida' }, next = { auto: 'open', open: 'closed', closed: 'auto' }; const b = chip(names[prefs.bar], 'Cómo se muestra la barra de instrumentos', true, () => { prefs.bar = next[prefs.bar]; barOpen = prefs.bar === 'open' || (prefs.bar === 'auto' && !busy()); save(); controls(); }); return b; })());
    const list = sounds(), hearRow = row('Oír', ...list.map(([k, t, v]) => { const d = el('div', 's936pr-mix' + (v ? ' is-on' : '')), c = chip(t, 'Oír: ' + t, v, () => { prefs.hear[k] = !v; save(); if (k === 'metro') { again(hear); return; } hear(); mixer(tone); }); d.append(c); if (k !== 'metro') { const r = el('input'); r.type = 'range'; r.min = 0; r.max = 1; r.step = .05; r.value = prefs.vol[k] ?? 1; r.setAttribute('aria-label', 'Volumen: ' + t); r.oninput = () => { prefs.vol[k] = Number(r.value); hear(); }; r.onchange = save; d.append(r); } return d; }), button('Elegir músicos…', 'Los músicos de la orquesta', () => root.Studio936Orquesta?.open(), 's936pr-chip'));
    if (list.some((x) => x[0].startsWith('canal:')) && (prefs.rate < 1 || tone)) hearRow.append(el('p', '', prefs.rate < 1 ? 'Lo que grabaste solo suena a su tempo (100%).' : 'En otro tono, de lo grabado solo suena la batería.')); ui.sub.replaceChildren(see, hearRow);
  }

  const onStep = (e) => { if (!playing) return; const d = e.detail; let i = Number(d.index) || 0; const s = song.steps[i]; if (!s || s.instance !== d.instance || s.bar !== d.bar || s.beat !== d.beat) { i = song.steps.findIndex((x) => x.instance === d.instance && x.bar === d.bar && x.beat === d.beat); if (i < 0) return; } at = i; stamp = performance.now(); capas?.step(i); paint(); };
  const onStart = () => { playing = true; if (prefs.bar === 'auto') barOpen = false; bar(); }, onStop = () => { if (!playing) return; capas?.stop(); playing = false; at = -1; still = here(); paint(); };
  const onKey = (e) => { if (e.key === 'Escape' && sub && !document.querySelector('.s936oq,[role=dialog]:not([hidden])')?.offsetWidth) { sub = false; controls(); } };
  // El ▶ y el repetir de arriba mandan aquí. Grabando, manda la grabadora.
  const onClick = (e) => { const n = e.target.closest?.('.s936pr button,header button'); if (n && e.detail) setTimeout(() => { if (document.activeElement === n) n.blur(); }, 0); // tras un clic, el espacio vuelve a ser ▶
    const b = e.target.closest?.('#playBtn,#mainRecBtn'); if (!b || !ui || recording() || (b.id === 'mainRecBtn' && !capas.on())) return; e.preventDefault(); e.stopImmediatePropagation(); if (b.id === 'playBtn') play(); else capas.rec(); };
  // Lo que se edite en otra pantalla (letra, acordes, partes, otra canción) entra solo.
  const STORES = ['s936_chart_beats_v1', 's936_section_pentagram_v1', 's936_chart_voicings_v1', 's936_suitepro_structure_v4', 's936_chart_rhythm_v1', 's936_section_lyrics_v1'];
  const stateOf = () => [root.Studio936AppBridge?.getTitle?.(), $('instrumentSelect')?.value, $('s936KeySelect')?.value, ...STORES.map((k) => localStorage.getItem(k))].join('¦');
  let turn = 0; function look2() { if (!ui || document.hidden) return; if (!mandos().active()) { close(); home = true; return; } if (busy()) return; if (++turn % 6 === 0 && stateOf() !== state) { load(); controls(); paint(); return; } const h = here(); if (h !== still) { still = h; paint(); } }
  let home = true, wide = 0; const top = () => { const h = document.querySelector('header'); if (!ui || !h) return; document.documentElement.style.setProperty('--s936en-top', Math.max(0, h.getBoundingClientRect().bottom) + 'px'); };
  const onSize = () => { if (!ui) return; top(); if (wide !== innerWidth < 760) { wide = innerWidth < 760; board = null; } ui.kara.resize(); paint(); };
  function open(key) {
    if (ui || !chart()?.practice || !mandos().active()) return; const list = parts(), only = root.Studio936Secciones?.pick(list) || list, one = list.some((p) => p.key === key) ? key : list.length > 1 && only.length === 1 ? only[0].key : ''; // si en el Chart se ve una sola parte, se practica esa
    if (one && prefs.loop && !rep().spans().some((s) => s.key === one)) { rep().set(rep().sections([one]), false); lone = true; } const from = one ? startOf(one) : -1, at0 = mandos().bars() || 0;
    root.Studio936Secciones?.pause(true); styles(); sub = false; if (!recording()) { chart().stopChartRhythmConsole({}); if (one && (at0 < from || at0 >= from + (list.find((p) => p.key === one).bars || 1))) mandos().to(from); } scrollTo(0, 0);
    const box = el('section', 's936pr'); box.setAttribute('aria-label', 'Tocar y cantar'); const fold = (n) => { const f = el('div', 's936pr-fold'); f.append(n); return f; };
    ui = { box, kara: root.Studio936Karaoke.create(), cfg: el('div', 's936en-cfg'), rate: el('div', 's936en-rate'), bpm: el('div', 's936en-bpm'), sub: el('div', 's936pr-sub'), tiles: el('div', 's936pr-tiles'), parts: el('div', 's936pr-parts'), pill: button('', '', () => { if (sub) { sub = false; barOpen = true; controls(); return; } barOpen = !barOpen; bar(); }, 's936pr-pill'), sheet: el('div', 's936pr-hoja'), full: el('div', 's936pr-full'), mine: el('div', 's936pr-mine'), count: el('div', 's936pr-count') }; ui.count.hidden = true; kara = ui.kara; ui.mine.setAttribute('aria-live', 'polite');
    ui.subFold = fold(ui.sub); ui.tileFold = fold(ui.tiles); const row = el('div', 's936pr-row'), stage = el('div', 's936pr-stage'); capas = root.Studio936Capas.create({ zone: () => (live ? rep().names(live.parts) : []), inst: () => face() || $('instrumentSelect')?.value || 'piano', name: () => ui?.pill.querySelector('span:not(.s936ic)')?.textContent || 'Piano', beat: () => 60 / chart().getCurrentChartBpm(), beats: () => song?.steps.length || 0, bpm: () => chart().getCurrentChartBpm(), songBpm: () => chart().getCurrentChartBpm() / engine().rate(), tone: () => engine().tone(), playing: () => playing, spans: () => live.parts, start: () => { mandos().to(live.range[0]); still = here(); play(); return !!counting; }, changed: () => { hear(); controls(); board = null; paint(); } }); ui.capaFold = fold(capas.box); ui.rep = rep().row(pick); ui.repFold = fold(ui.rep.box); row.append(ui.pill, ui.parts); stage.append(ui.kara.box, ui.sheet, ui.full); box.append(ui.subFold, ui.tileFold, row, ui.repFold, ui.capaFold, stage, ui.count);
    if (document.activeElement !== document.body) document.activeElement?.blur?.(); // el espacio queda para el ▶
    document.body.append(box); document.body.classList.add('s936-en'); document.querySelector('header .song-center')?.append(ui.cfg); const presets = document.querySelector('header .preset-btn'); if (presets) presets.before(ui.rate); $('bpmDisplay')?.after(ui.bpm); root.s936LitView?.(); top();
    barOpen = prefs.bar !== 'closed'; engine().rate(prefs.rate); engine().tone(0); engine().style(''); playing = mandos().playing(); hear(); view(); load(); controls(); paint();
    addEventListener('studio936:chart-practice-step', onStep); addEventListener('studio936:chart-practice-start', onStart); addEventListener('studio936:chart-practice-stop', onStop); addEventListener('studio936:live-note', onLive); addEventListener('studio936:drum-hit', onHit); addEventListener('studio936:bpm-changed', onBpm); addEventListener('click', onClick, true); addEventListener('keydown', onKey); wide = innerWidth < 760; addEventListener('resize', onSize); ui.size = new ResizeObserver(onSize); ui.size.observe(document.querySelector('header'));
    cancelAnimationFrame(frame); run(); watch = setInterval(look2, 200); navigator.wakeLock?.request('screen').then((l) => { if (ui) lock = l; else l.release(); }).catch(() => {}); // que el iPad no se apague mientras tocas
  }
  const onBpm = () => { if (playing) again(); else tempo(); };
  function close() {
    if (!ui) return; if (lone) { lone = false; mine = true; rep().set(null); mine = false; } root.Studio936Secciones?.pause(false); if (!recording()) halt(); engine().rate(1); engine().tone(0); engine().style(''); engine().quiet({}); T()?.setPractice?.(null); capas.close(); capas = null; home = false; cancelAnimationFrame(frame); clearInterval(watch); ui.size.disconnect();
    removeEventListener('studio936:chart-practice-step', onStep); removeEventListener('studio936:chart-practice-start', onStart); removeEventListener('studio936:chart-practice-stop', onStop); removeEventListener('studio936:live-note', onLive); removeEventListener('studio936:drum-hit', onHit); removeEventListener('studio936:bpm-changed', onBpm); removeEventListener('click', onClick, true); removeEventListener('keydown', onKey); removeEventListener('resize', onSize);
    timers.splice(0).forEach(clearTimeout); held.clear(); [ui.box, ui.cfg, ui.rate, ui.bpm].forEach((n) => n.remove()); document.body.classList.remove('s936-en'); ui = kara = null; playing = false; if (lock) lock.release().catch(() => {}); lock = null; root.s936LitView?.();
  }
  // Para la hoja impresa (js/hoja.js): la canción completa, sin importar en qué posición va cada acorde.
  const printed = () => { const steps = engine().steps(''); return { steps, ...score(steps, (k) => root.Studio936Pentagram?.getNotes(k), engine().lyric, songText, rowsOf) }; };
  root.Studio936Practica = { open, close, isOpen: () => !!ui, was: () => home, resume: () => go(), stop, sheet: printed, loop: () => prefs.loop, setLoop };
  // Al llegar, el estudio abre aquí.
  addEventListener('load', () => { loopKey(); $('s936Loop')?.addEventListener('click', () => { if (!recording()) setLoop(!prefs.loop); }); setTimeout(() => root.s936Home?.(), 0); });
})(typeof window !== 'undefined' ? window : globalThis);
