// La entrada del estudio: tu canción lista para tocar y cantar. La letra viene con sus acordes, y debajo está tu instrumento.
// Los mandos son los de arriba (▶, inicio, atrás, adelante, grabar). Sonando, sigue la canción; parada, tocas libre.
// Usa el mismo motor, los mismos mapas y la misma orquesta del Chart, que queda montado debajo.
(function (root) {
  'use strict';
  const PC = () => root.Studio936Compas?.n?.() || 4; // negras por compás: cuatro, o tres en el bambuco y el pasillo
  const chart = () => root.Studio936SuiteProChart, engine = () => chart().practice, guide = () => chart().guide, mandos = () => chart().mandos, T = () => root.Studio936TrackRecorder;
  const PREFS = 's936_entrada_vista_v1', SPEEDS = [.5, .75, 1], $ = (id) => (root.document ? document.getElementById(id) : null);
  let ui = null, capas = null, voz = null, prefs = { rate: 1, see: {}, hear: {}, vol: {}, off: {}, toca: {}, face: '' }, win = '', ears = null, inks = [], barOpen = true, zone = [], live = null, lone = false, mine = false, song = null, at = -1, still = 0, stamp = 0, playing = false, counting = null, timers = [], board = null, lock = null, kara = null, frame = 0, watch = 0, held = new Map(), state = '';
  try { Object.assign(prefs, JSON.parse(root.localStorage?.getItem(PREFS) || '{}')); } catch (_) {}
  if (prefs.open === undefined) prefs.open = prefs.bar !== 'closed'; delete prefs.bar; delete prefs.play;
  const SEE = [['letra', 'Letra', true], ['encima', 'Acordes sobre la letra', true], ['completo', 'Instrumento', true], ['sigue', 'Mostrar lo que sigue', false], ['melodia', 'Partitura', false], ['tab', 'Tablatura', false], ['grabado', 'Lo grabado', false]];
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
      const free = String(text(block[0].section) || '').split(/\n+/).map((t) => t.trim()).filter(Boolean), size = block.length * PC();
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
  const NOTES = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
  function keyName(tone) {
    const sel = document.getElementById('s936KeySelect'), at = sel ? sel.selectedIndex : -1, move = (tone > 0 ? '+' : '−') + Math.abs(tone); if (at < 0) return el('span', 's936pr-tono', !tone ? 'Tono original' : 'Tono ' + move);
    // Se llama igual que en la «Clave» del Composer: con su «m» si es menor y con su bemol (js/tono.js).
    const named = (i) => sel.options[i].textContent.replace(/^.*:\s*/, '').trim(), long = (n) => NOTES[n[0]] + (n[1] === '#' ? ' sostenido' : n[1] === 'b' ? ' bemol' : '') + (/m$/.test(n) ? ' menor' : ''), k = named((at + tone + 12) % 12), s = el('span', 's936pr-tono');
    s.append(el('b', '', k), el('small', '', !tone ? 'original' : move)); s.title = 'Estás en ' + long(k) + (tone ? '. La canción es en ' + long(named(at)) + '.' : ', el tono de la canción.'); return s;
  }
  const parts = () => { try { return root.Studio936Pentagram.parts(); } catch (_) { return []; } }, bounds = () => chart().getSongSectionBoundaries();
  const face = () => prefs.face || ($('instrumentSelect')?.value === 'drums' ? 'bateria' : ''), map = () => sees('completo') && face() !== 'voz';
  // El instrumento escogido manda: la voz muestra la voz; la guitarra, lo que toca la guitarra grabada (js/oido-notas.js). Sin canal propio, la voz.
  // En el mástil o las teclas van los acordes, lo que toca, o la voz. Si el instrumento está grabado, abre en lo que toca.
  const N = () => root.Studio936OidoNotas, inst = () => $('instrumentSelect')?.value || 'piano', own = () => (face() ? null : N().laneOf(inst())), plays = () => (face() === 'bateria' ? 'acordes' : prefs.toca[inst()] || (inst() === 'lead' || own() ? 'suyo' : 'acordes'));
  // Acordes: con la banda. Melodía: al frente, y la banda le abre espacio. Segunda voz: por debajo de la melodía, que la lleva la guía (js/papeles.js).
  const R = () => root.Studio936Papeles, seconding = () => !face() && plays() === 'segunda' && !!song?.tune.length;
  const leading = () => (!face() && plays() !== 'acordes' && line().groups.length ? line() : null), canLead = () => !face() && (!!own() || !!song?.tune.length);
  const lift = () => { return song?.tune.length ? R().lift(inst(), song.tune.map((n) => n.midi)) : 0; };
  function forward() {
    const l = leading(); if (!l) { T()?.setFront?.(null); return null; } if (seconding()) { const who = inst(); T()?.setFront?.({ id: l.id, inst: who, up: 0, extra: true, notes: (k) => R().part('segunda', who, k) }); return { second: true }; } const raw = !!l.lane && prefs.rate === 1 && !engine().tone(), P = root.Studio936Pentagram;
    T()?.setFront?.(raw ? null : { id: l.id + (l.all ? 1 : 0), inst: inst(), up: l.lane ? 0 : lift(), notes: (k) => (l.lane ? l.all?.[k] : P.getNotes(k)) }); return { raw, lane: l.lane };
  }
  const neck = () => (face() ? null : guide().shape('C', null)), source = () => (face() || plays() === 'voz' || plays() === 'segunda' ? null : own());
  const under = () => { const who = inst(); if (song.under?.who !== who) song.under = { who, list: tune(song.steps, (k) => R().part('segunda', who, k), 0) }; return song.under.list; };
  const EMPTY = { groups: [], got: [] };
  // La línea que se sigue, por golpes: [{ at, end, midis }], y dónde va cada nota en las cuerdas.
  function line() {
    const who = face() + inst() + plays(); if (!song) return EMPTY; if (song.line && song.line.who === who && performance.now() - song.line.seen < 700) return song.line; // mirar los canales cuesta: no en cada cuadro
    const lane = source(), all = lane && N().notes(lane), open = neck()?.open || null, two = !lane && seconding(), id = [lane ? lane.id : two ? 'segunda' + inst() : 'voz' + lift(), open].join('/'); if (song.line?.id === id && song.line.all === all) { Object.assign(song.line, { who, seen: performance.now() }); return song.line; }
    const l = song.line = { id, all, lane, who, seen: performance.now(), groups: [], got: [] }; if (lane && !all) return l; const up = lane ? 0 : lift(), notes = lane ? tune(song.steps, (k) => all[k], engine().tone()).sort((a, b) => a.at - b.at) : two ? under() : song.tune.map((n) => ({ ...n, midi: n.midi + up }));
    notes.forEach((n) => { const g = l.groups[l.groups.length - 1]; if (lane && g && n.at - g.at < .1) { g.midis.push(n.midi); g.end = Math.max(g.end, n.end); } else l.groups.push({ at: n.at, end: n.end, midis: [n.midi] }); });
    l.groups.forEach((g, i) => { const s = song.steps[Math.floor(g.at)]; g.instance = s?.instance; g.bar = s?.bar; g.beat = (s?.beat || 0) + g.at - Math.floor(g.at); if (lane) g.end = Math.min(g.end, l.groups[i + 1]?.at ?? g.end); });
    if (open) l.got = lane ? root.Studio936Tablatura.hands(l.groups.map((g) => g.midis), open) : root.Studio936Tablatura.place(l.groups.map((g) => g.midis[0]), open).map((x) => [x]); return l;
  }
  const solo = () => plays() !== 'acordes' && !!line().groups.length, hasTab = () => sees('tab') && !!neck() && !!line().groups.length;
  // Lo que se está tocando: la canción completa o la zona. El mismo acorde en otra posición es otro mapa.
  function load() {
    const looks = new Map(), look = (s) => { const id = [s.section, s.bar, s.beat, s.chord].join(); if (!looks.has(id)) looks.set(id, s.chord ? JSON.stringify(guide().voicing({ ...s, name: s.chord })) || '' : ''); return looks.get(id); }, notes = (k) => root.Studio936Pentagram?.getNotes(k);
    mark(); const cut = zone.length && !live.whole; song = score(engine().steps(zone.length ? zone : '', cut).map((s) => ({ ...s, look: look(s) })), notes, engine().lyric, sungText, rowsOf); if (cut) song = rep().crop(song, live.parts); song.tune = tune(song.steps, notes, engine().tone()); board = null; at = -1; state = stateOf(); if (ui) hear();
    const end = (t) => { const k = song.steps[Math.floor(t)]?.instance; let i = Math.floor(t); while (i < song.steps.length && song.steps[i].instance === k) i++; return i; };
    kara?.set({ lines: root.Studio936Karaoke.prepare(song.lines, song.steps.length, end), chords: song.chords, total: song.steps.length, loop: loops() }); still = here();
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
.s936en-cfg{display:none;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;font:600 14px/1 Inter,system-ui,sans-serif;color:#dbe9e6;margin-top:4px}body.s936-en .s936en-cfg,body.s936-en .s936en-rate{display:flex}.s936en-cfg{position:relative;z-index:2}
.s936en-cfg>*{display:flex;align-items:center;gap:8px;height:38px;padding:0 12px;border-radius:12px;background:rgba(0,0,0,.42);box-shadow:inset 0 0 0 1px rgba(38,232,224,.28);color:inherit;border:0;white-space:nowrap}.s936en-cfg span.is-name{color:#9fb8b4;font-weight:500}
.s936en-cfg>.is-style{padding:0}.s936en-cfg .is-style .es-chip{width:auto;height:38px;border-radius:12px;font:600 14px/1 Inter,system-ui,sans-serif}
.s936en-cfg div button{width:34px;height:34px;border:0;border-radius:9px;background:none;color:#fff;font-size:18px;font-weight:700}.s936en-cfg div button.is-keep{width:auto;padding:0 10px;font-size:13px;color:#ffc857}.s936en-cfg div button:hover{background:rgba(255,255,255,.1)}
.s936en-cfg>button[aria-expanded=true]{background:#0d4a48;box-shadow:inset 0 0 0 1.500px #26e8e0}
@media (min-width:1100px){.s936en-cfg.s936en-cfg{flex-wrap:nowrap;width:max-content;align-self:flex-start;margin-inline:auto}}
@media (min-width:1100px) and (max-width:1330px){.s936en-cfg.s936en-cfg{gap:5px}.s936en-cfg span.is-name{display:none}.s936en-cfg>*{padding:0 7px}.s936en-cfg .s936pr-papel button{padding:0 8px}.s936en-cfg .is-style .es-chip{min-width:0}.s936en-cfg .es-chip span{display:none}}
.s936en-cfg .s936pr-papel{padding:0 3px;gap:2px}.s936en-cfg .s936pr-papel button{width:auto;height:32px;padding:0 12px;border-radius:9px;font:700 13.5px/1 Inter,system-ui,sans-serif;color:#b9cecb;white-space:nowrap}.s936en-cfg .s936pr-papel button[aria-pressed=true]{background:#0d4a48;color:#fff;box-shadow:inset 0 0 0 1.500px #26e8e0}.s936en-cfg .s936pr-papel button.is-lack{color:#8fa5a0}
.s936pr-tono{display:flex;align-items:baseline;justify-content:center;gap:5px;min-width:84px;white-space:nowrap;font-weight:700}.s936pr-tono b{font-size:19px;color:#26e8e0}.s936pr-tono small{font-size:12px;color:#9fb5b1}
.s936en-rate{display:none;gap:5px}.s936en-rate button{height:34px;min-width:44px;padding:0 6px;border:0;border-radius:9px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);color:#cfe0dd;font:700 12px/1 Inter,system-ui,sans-serif}.s936en-rate button[aria-pressed=true]{background:#26e8e0;color:#04211f;box-shadow:none}
.s936en-bpm{display:none;flex-direction:column;align-items:center;font:800 20px/1 Inter,system-ui,sans-serif;color:#00ffcc}.s936en-bpm small{font-size:10px;font-weight:700;color:#8fd9cf;margin-top:2px}body.s936-en .s936en-bpm{display:flex}
.s936pr-fold{display:grid;grid-template-rows:0fr;opacity:0;margin-top:-12px;transition:grid-template-rows .5s cubic-bezier(.35,.02,.12,1),opacity .4s,margin .5s;visibility:hidden}.s936pr-fold>*{overflow:hidden;min-height:0}.s936pr-fold.is-open{grid-template-rows:1fr;opacity:1;margin-top:0;visibility:visible}
/* Ver y Oír: dos ventanitas que salen de su botón. */
.s936pr-bt{display:flex;align-items:center;gap:8px;flex:none;height:46px;padding:0 14px;border:0;border-radius:12px;background:#142124;color:#dff5f2;font-weight:750!important}.s936pr-bt:hover{background:#1b2c30}.s936pr-bt[aria-expanded=true]{background:#0d3a3a;box-shadow:inset 0 0 0 1.500px #26e8e0;color:#fff}.s936pr :is(.s936pr-bt,.s936pr-win) svg{flex:none}
.s936pr-win{position:absolute;z-index:30;top:calc(100% + 5px);display:flex;flex-direction:column;gap:12px;max-width:100%;padding:14px;border-radius:18px;background:#0d1719;box-shadow:0 22px 60px rgba(0,0,0,.75),inset 0 0 0 1px rgba(38,232,224,.42);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;color:#eafffc;font-weight:600}.s936pr-win.is-new{animation:s936prW .22s cubic-bezier(.2,.8,.3,1)}@keyframes s936prW{from{opacity:0;transform:translateY(-8px)}}
.s936pr-win.is-ver{width:440px}.s936pr-win.is-oir{width:850px}.s936pr-win h4{margin:3px 0 -5px;font:700 13px/1.2 Inter,system-ui,sans-serif;color:#9dbab6;letter-spacing:0;text-transform:none}
.s936pr-cols{display:flex;flex-wrap:wrap;gap:12px}.s936pr-side{--c:#26e8e0;display:flex;flex:1 1 310px;flex-direction:column;gap:7px;min-width:0;padding:12px;border-radius:14px;background:rgba(38,232,224,.07)}.s936pr-side.is-rec{--c:#ffb648;background:rgba(255,182,72,.08)}
.s936pr-side>.s936pr-hd{display:flex;align-items:center;gap:11px;margin-bottom:4px;color:var(--c);cursor:pointer}.s936pr-side>.s936pr-hd button{display:flex;flex:1;flex-direction:column;gap:3px;min-width:0;padding:0;border:0;background:none;color:inherit;text-align:left}.s936pr-side>.s936pr-hd b{font-size:17px;font-weight:800}.s936pr-side>.s936pr-hd small{font-size:13px;font-weight:500;color:#aec3bf}
.s936pr-it{--c:#26e8e0;display:flex;align-items:center;gap:10px;min-height:48px;padding:0 11px 0 9px;border-radius:11px;background:rgba(255,255,255,.05);cursor:pointer}.s936pr-side .s936pr-it{--c:inherit}.s936pr-side.is-rec .s936pr-it{--c:#ffb648}.s936pr-side:not(.is-rec) .s936pr-it{--c:#26e8e0}.s936pr-it:hover{background:rgba(255,255,255,.085)}
.s936pr-it>button{display:flex;align-items:center;gap:11px;flex:1 1 auto;min-width:0;min-height:44px;padding:0;border:0;background:none;color:#fff;font-weight:650!important;font-size:15px!important;text-align:left}.s936pr-it i{display:flex;align-items:center;justify-content:center;flex:none;width:36px;color:var(--c)}.s936pr-it .s936ic{flex:none;width:36px;height:36px}.s936pr-it>button span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.s936pr-it input{flex:0 1 112px;width:112px;min-width:60px;height:34px;margin:0;accent-color:var(--c);cursor:pointer}.s936pr-it:not(.is-on)>button{color:#a5b6b3}.s936pr-it:not(.is-on) :is(i,.s936ic){opacity:.55}.s936pr-it.is-no{cursor:default;opacity:.6}
.s936pr-sw{display:flex;flex:none;align-items:center;width:42px;height:24px;padding:3px;border-radius:99px;background:rgba(255,255,255,.2);transition:background .2s}.s936pr-sw::after{content:'';width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .2s}.is-on>.s936pr-sw{background:var(--c)}.is-on>.s936pr-sw::after{transform:translateX(18px);background:#06201f}
.s936pr-side.is-mute .s936pr-it{opacity:.5}.s936pr-more{align-self:flex-start;height:38px;padding:0 13px;border:0;border-radius:10px;background:rgba(255,255,255,.08);color:#dff5f2;font-weight:650!important}.s936pr-more:hover{background:rgba(255,255,255,.14)}
.s936pr-note{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0;padding:10px 12px;border-radius:11px;background:rgba(255,200,87,.12);color:#ffe2ab;font-size:14px;font-weight:550}.s936pr-note span{flex:1 1 220px}.s936pr-side p{margin:4px 2px;color:#c3d3d0;font-weight:500}
.s936pr-picks{display:flex;gap:9px}.s936pr-pick{display:flex;flex:1 1 0;flex-direction:column;align-items:center;justify-content:center;gap:7px;min-width:0;min-height:74px;padding:9px 6px;border:0;border-radius:13px;background:rgba(255,255,255,.05);color:#b9cbc8;font-weight:650!important;text-align:center;line-height:1.2!important}.s936pr-pick:hover{background:rgba(255,255,255,.09)}.s936pr-pick[aria-pressed=true]{background:#0d3a3a;box-shadow:inset 0 0 0 2px #26e8e0;color:#fff}.s936pr-pick:disabled{opacity:.45;cursor:default}
@media (prefers-reduced-motion:reduce){.s936pr-win.is-new{animation:none}}
/* Dos zonas: cómo practico (instrumento, Ver y Oír, pegados en una sola pieza) y qué parte toco (la canción, sus secciones y sus compases). */
.s936pr-area{display:flex;align-items:center;min-width:0;height:56px;padding:5px;border-radius:15px;background:rgba(255,255,255,.045);box-shadow:inset 0 0 0 1px rgba(255,255,255,.09)}.s936pr-area.is-como{flex:none;gap:2px}.s936pr-area.is-que{flex:1 1 0;gap:6px}
.s936pr-area.is-como .s936pr-bt{position:relative;background:none;box-shadow:none;border-radius:10px;padding:0 13px}.s936pr-area.is-como .s936pr-bt:not(:first-child)::before{content:'';position:absolute;left:-1px;top:11px;bottom:11px;width:1px;background:rgba(255,255,255,.14)}.s936pr-area.is-como .s936pr-bt:hover{background:rgba(255,255,255,.08)}.s936pr-area.is-como .s936pr-bt[aria-expanded=true]{background:#0d3a3a;box-shadow:inset 0 -3px 0 #26e8e0}.s936pr-area.is-como .s936pr-bt em{font-style:normal;font-size:13px;color:#7dffe0;transition:transform .3s}.s936pr-area.is-como .s936pr-bt[aria-expanded=true] em{transform:rotate(180deg)}
.s936pr-area.is-que .s936sc-all{background:rgba(255,255,255,.06)!important;color:#dff5f2!important;margin-right:0}.s936pr-area.is-que .s936sc-all[aria-pressed=true]{background:#0d3a3a!important;box-shadow:inset 0 -3px 0 #26e8e0;color:#fff!important}.s936pr-area.is-que .s936sc-all{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:3px}.s936pr-area.is-que .s936sc-all small{font:500 10.5px/1 Inter,system-ui,sans-serif;opacity:.72}.s936pr-area.is-que .s936pr-cual{border-radius:10px;background:none;box-shadow:none}.s936pr-area.is-que .s936pr-cual:hover{background:rgba(255,255,255,.08)}.s936pr-area.is-que .s936pr-cual[aria-expanded=true]{background:#0d3a3a;box-shadow:inset 0 -3px 0 #26e8e0}.s936pr-area.is-que .s936pr-cual.is-part{background:rgba(255,200,87,.13);box-shadow:inset 0 -3px 0 #ffc857}
/* Los instrumentos: con sus dibujos cuando se escoge, recogidos cuando se toca. */
.s936pr-tiles{display:flex;gap:8px}.s936pr-tile{position:relative;display:flex;flex:1 1 0;min-width:84px;flex-direction:column;align-items:center;justify-content:center;gap:3px;height:88px;padding:6px;border:0;border-radius:13px;background:#0d1517;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);color:#b9cbc8;font-weight:650!important;font-size:13px!important;transition:background .25s}.s936pr-tile:hover{background:#142124}.s936pr-tile .s936ic{width:46px;height:42px}
.s936pr-tile.is-on{background:#0d3a3a;box-shadow:inset 0 0 0 2px #26e8e0;color:#fff}.s936pr-tile:has(small) :is(.es-art,.s936ic){height:34px}.s936pr-tile.s936pr-tile small{flex:none;line-height:1.3}
.s936pr-row{position:relative;z-index:6;display:flex;align-items:center;gap:16px;flex:none;min-width:0}.s936pr-parts{display:flex;flex:1 1 0;min-width:0}.s936en-cfg>.s936pr-pill{gap:8px;padding:0 13px 0 9px;color:#fff;font-weight:700!important}.s936en-cfg>.s936pr-pill:hover{background:rgba(255,255,255,.08)}.s936pr-pill .s936ic{width:28px;height:28px}.s936pr-pill i{font-style:normal;color:#fff;font-size:12px;transition:transform .4s}.s936pr-pill[aria-expanded=true] i{transform:rotate(180deg)}
.s936pr-parts{align-items:center;gap:4px}.s936pr-rail{display:flex;flex:1 1 0;min-width:0;overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;--l:0px;--r:0px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 var(--l),#000 calc(100% - var(--r)),transparent);mask-image:linear-gradient(90deg,transparent,#000 var(--l),#000 calc(100% - var(--r)),transparent)}.s936pr-rail::-webkit-scrollbar{display:none}.s936pr-rail.is-l{--l:44px}.s936pr-rail.is-r{--r:44px}.s936pr-rail.is-drag{cursor:grabbing;user-select:none}.s936pr-rail.is-drag *{pointer-events:none}.s936pr-rail .s936sc.is-map{flex:1 0 auto;overflow:visible}
.s936pr-go{display:none;align-items:center;justify-content:center;flex:none;width:34px;height:46px;border:0;border-radius:10px;background:rgba(255,255,255,.06);color:#7dffe0;font-size:24px!important;line-height:1!important;transition:opacity .25s,background .2s}.s936pr-go:hover{background:rgba(38,232,224,.2)}.s936pr-go:disabled{opacity:.25;cursor:default}.is-long>.s936pr-go{display:flex}
.s936pr-whole{display:flex;flex:none}.s936pr-whole .s936sc-all{height:46px;border:0;cursor:pointer}.s936pr-area.is-que .s936pr-cual{padding:0 12px}.s936pr-area.is-que .s936pr-cual:disabled{opacity:.42;cursor:default;background:none}
.s936pr-parts .is-zone{opacity:1;box-shadow:inset 0 0 0 2px #ffc857!important}
.s936pr-stage{position:relative;display:flex;flex:1 1 0;flex-direction:column;gap:12px;min-height:280px;container-type:size}
.s936pr-full{position:relative;display:flex;flex:none;flex-direction:column;gap:8px;width:100%}
.s936pr-full .tb-kit{flex:none;height:clamp(130px,50cqh,380px);min-height:0}
.s936pr-keys.s936-ch-piano-mini{width:100%!important;max-width:none!important;height:clamp(110px,46cqh,360px)!important;touch-action:none;user-select:none;-webkit-user-select:none}
.s936pr-keys .s936-ch-pw{display:flex;align-items:flex-end;justify-content:center;cursor:pointer}
.s936pr-keys .s936-ch-pw b{display:none;padding-bottom:8px;font:800 13px/1 Inter,system-ui,sans-serif;color:#00201a;pointer-events:none}
.s936pr-keys .s936-ch-pw.hit-k b,.s936pr-keys .s936-ch-pw.is-do b{display:block}
.s936pr-keys .s936-ch-pw.is-do:not(.hit-k) b{color:#8a9693;font-weight:600;font-size:11px}
.s936pr-keys .is-soon{box-shadow:inset 0 -11px 0 #00c9a2}
.s936pr-keys .is-down{background:#8fd8ff!important}.s936pr-keys .is-down b{display:block}
.s936pr-neck{display:flex;flex-direction:column;padding:6px 0 4px;border-radius:12px;background:linear-gradient(180deg,#2c1c10,#1d120a);touch-action:manipulation;user-select:none;-webkit-user-select:none}
.s936pr-cuerda{display:flex;align-items:stretch;height:clamp(17px,6.8cqh,52px)}
.s936pr-cuerda button{position:relative;display:flex;align-items:center;justify-content:center;flex:1 1 0;min-width:0;padding:0;border:0;border-left:2px solid #8f8a80;background:linear-gradient(transparent calc(50% - 1px),#cfc6b2 calc(50% - 1px),#cfc6b2 calc(50% + 1px),transparent calc(50% + 1px));cursor:pointer}
.s936pr-cuerda.trio button:not(.is-open){background:linear-gradient(transparent calc(50% - 6px),#e9e4d6 calc(50% - 6px) calc(50% - 5px),transparent calc(50% - 5px) calc(50% - 1px),#c9a468 calc(50% - 1px) calc(50% + 1px),transparent calc(50% + 1px) calc(50% + 5px),#e9e4d6 calc(50% + 5px) calc(50% + 6px),transparent calc(50% + 6px))}
.s936pr-cuerda.trio:last-child button:not(.is-open){background:linear-gradient(transparent calc(50% - 6px),#e9e4d6 calc(50% - 6px) calc(50% - 5px),transparent calc(50% - 5px) calc(50% - .5px),#e9e4d6 calc(50% - .5px) calc(50% + .5px),transparent calc(50% + .5px) calc(50% + 5px),#e9e4d6 calc(50% + 5px) calc(50% + 6px),transparent calc(50% + 6px))}
.s936pr-cuerda button:first-child{border-left:0}
.s936pr-cuerda button.is-open{flex:0 0 clamp(44px,5vw,76px);border-left:6px solid #00e0b6;background:none;gap:4px;color:#d8c7a0;font:700 13px/1 Inter,system-ui,sans-serif}
.s936pr-cuerda button:focus-visible{outline:2px solid #00ffcc;outline-offset:-2px}
.s936pr-cuerda i{display:none;align-items:center;justify-content:center;height:clamp(17px,6cqh,40px);min-width:clamp(17px,6cqh,40px);border-radius:99px;font:800 clamp(10px,2.4cqh,14px)/1 Inter,system-ui,sans-serif;pointer-events:none}
.s936pr-cuerda .hit-k i{display:flex;background:#00ffcc;color:#00201a;box-shadow:0 0 14px rgba(0,255,204,.55)}
.s936pr-cuerda .is-soon i{display:flex;border:2px solid #00ffcc99;background:#1d120a;color:#8fe9d5}
.s936pr-full.is-solo .s936pr-cuerda .hit-k i{background:#ffc857;color:#2a1a00;box-shadow:0 0 16px rgba(255,200,87,.6)}.s936pr-full.is-solo .s936pr-cuerda .is-soon i{border-color:#ffc857aa;color:#ffd994}.s936pr-full.is-solo .s936pr-keys .hit-k{background:#ffc857!important}.s936pr-full.is-solo .s936pr-keys .is-soon{box-shadow:inset 0 -11px 0 #ffc857}
.s936pr-cuerda .is-mute i{display:flex;color:#ff8f8f}
.s936pr-cuerda .hit-k span,.s936pr-cuerda .is-soon span,.s936pr-cuerda .is-mute span{display:none}
.s936pr-stage.is-lleno{gap:6px}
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
.s936tab{display:flex;width:100%;min-width:0}.s936tab svg{display:block;overflow:visible}.s936tab .is-line{stroke:#7d9591;stroke-width:1;fill:none}.s936tab .is-name{fill:#8fa9a5;font:700 10px Inter,system-ui,sans-serif}.s936tab .is-back{fill:#07090b}.s936tab .is-note{fill:#ffc857;font:800 15px Inter,system-ui,sans-serif}.s936tab .is-back.is-on{fill:#ffc857}.s936tab .is-note.is-on{fill:#2a1a00}
.s936par{display:flex;width:100%;min-width:0}.s936par svg{display:block;overflow:visible}.s936par .is-line{stroke:#7d9591;stroke-width:1;fill:none;opacity:.75}.s936par .is-ledger,.s936par .is-stem{stroke:#e8f4f2;stroke-width:1.300;fill:none}.s936par .is-flag{stroke:#e8f4f2;stroke-width:1.800;fill:none}.s936par .is-ink,.s936par .is-head{fill:#e8f4f2}.s936par .is-head.is-hollow{fill:none;stroke:#e8f4f2;stroke-width:1.700}.s936par .is-head.is-on{fill:#ffc857;stroke:#ffc857}.s936par .is-alt{font:700 15px Georgia,serif}.s936par .is-tres{fill:#9fb5b1;font:italic 700 12px Georgia,serif}.s936par .is-ocho{fill:#e8f4f2;font:700 11px Georgia,serif}.s936pr-quien{font-size:13px;font-weight:650;color:#9dbab6}
.s936pr-cuatro{display:flex;gap:4px}.s936pr-cuatro i{flex:1;height:5px;border-radius:3px;background:rgba(255,255,255,.12)}.s936pr-cuatro i.is-on{background:#26e8e0}
.s936pr-canal{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#9fb3af}
.s936pr-count{position:absolute;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;max-width:none!important;pointer-events:none;background:rgba(7,9,11,.5)}.s936pr-count b{font-size:min(30vh,260px);font-weight:800;line-height:1;color:#26e8e0;animation:s936prN .62s cubic-bezier(.3,0,.2,1) both}
@keyframes s936prN{0%{opacity:0;transform:scale(1.35)}35%{opacity:1;transform:none}100%{opacity:.25;transform:scale(.94)}}
@media (prefers-reduced-motion:reduce){.s936pr-count b{animation:none}}
.s936pr:not(.sin-letra){--fila:clamp(17px,3.2vh,36px)}.s936pr:not(.sin-letra) .s936pr-stage .s936pr-cuerda{height:var(--fila)}.s936pr:not(.sin-letra) .s936pr-stage .s936pr-cuerda i{height:calc(var(--fila)*.9);min-width:calc(var(--fila)*.9);font-size:clamp(10px,1.4vh,14px)}.s936pr:not(.sin-letra) .s936pr-stage .s936pr-keys.s936-ch-piano-mini{height:clamp(100px,20vh,220px)!important}.s936pr:not(.sin-letra) .s936pr-stage .tb-kit{height:clamp(130px,24vh,270px)}
.s936pr-cual{font-size:14px!important;white-space:nowrap}.s936pr-cual i{font-style:normal;color:#26e8e0}.s936pr-cual[hidden]{display:none}
@media (max-width:460px){.s936en-cfg>div:has(.is-keep)>.is-name{display:none}}@media (max-width:900px){.s936pr{padding-inline:12px;gap:10px}.s936pr-tiles{overflow-x:auto;scrollbar-width:none}.s936pr-tile{flex:1 0 80px}.s936pr-keys .s936-ch-pw b{font-size:10px!important}}
@media (max-height:840px) and (min-width:761px){.s936pr-tile{flex-direction:row;gap:7px;height:50px}.s936pr-tile .s936ic{width:32px;height:32px}.s936pr-stage{min-height:236px}}
@media (max-width:1000px){.s936pr-row{flex-wrap:wrap;gap:10px}.s936pr-area.is-que{flex:1 1 100%}}
@media (max-width:760px){.s936pr-stage{min-height:380px}.s936pr-area.is-que{flex-wrap:wrap;height:auto}.s936pr-area.is-que .s936pr-parts{display:contents}.s936pr-area.is-que .s936pr-rail{flex:1 1 calc(100% - 92px)}.s936pr-area.is-que .s936pr-parts:not(.is-long) .s936pr-rail{flex-basis:100%}.s936pr-area.is-que .s936pr-whole{order:-1;flex:1 1 calc(100% - 130px)}.s936pr-area.is-que .s936pr-cual{order:-2}.s936pr-win:is(.is-ver,.is-oir){left:0!important;width:100%}.s936pr-win{top:54px;padding:9px}.s936pr-side{padding:9px}.s936pr-it input{flex-basis:76px}.s936pr-it>button{gap:7px}.s936pr-it>button span:last-child{white-space:normal;line-height:1.2}}`;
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
      const top = Math.max(12, ...song.chords.flatMap((c) => (c.name ? shapeOf(c).frets : []).map(Number).filter(Number.isFinite))), neck = el('div', 's936pr-neck s936vi-keep'), nums = el('div', 's936pr-trastes'), trio = root.Studio936Tiple.is(inst()); // el tiple: cada orden son tres cuerdas
      for (let k = sh.open.length - 1; k >= 0; k--) {
        const line = el('div', 's936pr-cuerda' + (trio ? ' trio' : ''));
        for (let f = top; f >= 0; f--) { const b = el('button', f ? '' : 'is-open'), m = sh.open[k] + f; b.type = 'button'; b.tabIndex = -1; b.dataset.midi = m; b.setAttribute('aria-label', spanish(m) + ', cuerda ' + (k + 1) + (f ? ', traste ' + f : ' al aire')); if (!f) b.append(el('span', '', sh.strings[k].replace(/\d/, ''))); b.append(el('i', '', spanish(m))); sound(b); cells.set(k + '_' + f, b); line.append(b); }
        neck.append(line);
      }
      for (let f = top; f >= 0; f--) nums.append(el('span', [3, 5, 7, 9, 12, 15].includes(f) ? 'is-dot' : '', f ? String(f) : '')); host.append(neck, nums);
    } else {
      const all = song.chords.flatMap(midisOf).concat(plays() === 'acordes' ? [] : line().groups.flatMap((g) => g.midis)), small = innerWidth < 760, lo = Math.floor(Math.min(small ? 48 : 36, ...all) / 12) * 12, hi = Math.ceil((Math.max(small ? 71 : 83, ...all) + 1) / 12) * 12;
      const box = el('div', 's936-ch-piano-mini s936pr-keys'), whites = []; for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m); const w = 100 / whites.length;
      for (let m = lo; m <= hi; m++) { const black = isBlack(m), k = el('div', 's936-ch-pw ' + (black ? 'black-k' : 'white-k') + (m % 12 ? '' : ' is-do')), i = whites.filter((x) => x < m).length; k.style.left = (black ? i * w - w * .3 : i * w) + '%'; k.style.width = (black ? w * .6 : w) + '%'; k.dataset.midi = m; k.append(el('b', '', spanish(m) + (m % 12 ? '' : ' ' + (m / 12 - 1)))); sound(k); cells.set(m, k); box.append(k); }
      host.append(box);
    }
    board = { cells, sh, id: '' };
  }
  function full(k, now, next, i) {
    if (!board) build(); const alone = solo() && !resting(i); ui.full.classList.toggle('is-solo', alone); if (board.kit) return; if (alone) return lead(i, now); const { cells, sh } = board;
    const marks = (c) => (!c || !c.name ? [] : sh ? (shapeOf(c)?.frets || []).map((f, n) => [n, f]).filter(([, f]) => Number.isFinite(parseInt(f, 10))).map(([n, f]) => n + '_' + Number(f)) : midisOf(c));
    if (board.id !== String(k)) {
      board.id = String(k); const on = marks(now), soon = sees('sigue') && next && next !== now ? marks(next).filter((m) => !on.includes(m)) : [];
      cells.forEach((b, m) => { b.classList.toggle('hit-k', on.includes(m)); b.classList.toggle('is-soon', soon.includes(m)); b.classList.remove('is-mute', 'late', 'dos'); const was = on.includes(m) || soon.includes(m); if (was) b.lastElementChild.textContent = spanish(Number(b.dataset.midi), (on.includes(m) ? now : next).name); });
      if (sh && now?.name) (shapeOf(now)?.frets || []).forEach((f, n) => { const o = cells.get(n + '_0'), mute = !Number.isFinite(parseInt(f, 10)); o.classList.toggle('is-mute', mute && !o.classList.contains('is-soon')); o.querySelector('i').textContent = o.classList.contains('is-mute') ? '×' : spanish(Number(o.dataset.midi), (o.classList.contains('is-soon') ? next : now).name); });
    }
    if (at >= 0 && song.steps[i]?.rhythm !== 'rest') cells.forEach((b) => { if (b.classList.contains('hit-k')) { b.classList.add('late'); b.classList.toggle('dos', i % 2 === 1); } });
  }
  const sung = (t) => { const l = line().groups; let a = 0, b = l.length - 1, k = -1; while (a <= b) { const m = (a + b) >> 1; if (l[m].at <= t + .001) { k = m; a = m + 1; } else b = m - 1; } return k >= 0 && l[k].end - .06 > t ? k : -1; }, coming = (t) => line().groups.findIndex((n) => n.at > t + .001);
  // Un silencio largo: mientras tanto el instrumento muestra los acordes.
  const resting = (i) => !line().groups.some((g) => g.end > i - 1 && g.at < i + 4);
  // Los cambios que caen dentro de este tiempo (corcheas, semicorcheas), en su momento exacto.
  function during(i, show) { show(i); if (at < 0) return; const beat = 60000 / (chart().getCurrentChartBpm() || 95); [...new Set(line().groups.filter((n) => n.at < i + 1 && n.end > i).flatMap((n) => [n.at, n.end - .06]))].filter((t) => t > i + .001 && t < i + 1).forEach((t) => timers.push(setTimeout(() => { if (ui && at === i) show(t); }, (t - i) * beat))); }
  // El punteo: la nota que se canta ahora y, si se pide, la que viene. Parada la canción, la primera que sigue.
  function lead(i, chord) {
    const l = line(), keys = (n) => (n < 0 || !l.groups[n] ? [] : board.sh ? (l.got[n] || []).filter(Boolean).map((x) => x.k + '_' + x.f) : l.groups[n].midis), { cells } = board; board.id = '';
    during(i, (t) => {
      if (!board || board.cells !== cells) return; let now = sung(t), next = coming(t); if (at < 0 && now < 0) { now = next; next = next < 0 ? -1 : next + 1; } const a = keys(now), b = sees('sigue') ? keys(next) : [];
      cells.forEach((c, k) => { const on = a.includes(k), soon = !on && b.includes(k); if (on && (!c.classList.contains('hit-k') || Number(c.dataset.n) !== now)) { c.classList.remove('late'); void c.offsetWidth; c.classList.add('late'); c.dataset.n = now; } c.classList.toggle('hit-k', on); c.classList.toggle('is-soon', soon); c.classList.remove('is-mute', 'dos'); if (on || soon) c.lastElementChild.textContent = spanish(Number(c.dataset.midi), chord?.name); });
    });
  }
  const onHit = (e) => { if (board?.kit && ui) flash(e.detail.lane, Math.max(0, e.detail.in * 1000)); };
  function flash(id, wait) { setTimeout(() => { const n = ui?.full.querySelector('[data-hit="' + CSS.escape(id) + '"]'); if (!n) return; n.classList.remove('is-hit'); void n.getBoundingClientRect(); n.classList.add('is-hit'); clearTimeout(n._off); n._off = setTimeout(() => n.classList.remove('is-hit'), 170); }, wait); }
  // La batería del canal grabado también mueve el dibujo: el estudio la escucha (js/oido-bateria.js).
  function drums() { if (!board?.kit || at < 0) { ears?.close(); ears = null; return; } const ids = heard().filter(([id, , v]) => v && id.startsWith('canal:')).map(([id]) => id.slice(6)); (ears = ears || root.Studio936OidoBateria.listen((lane) => flash(lane, 0))).look(ids); }

  // La fila de partes se desliza: con las flechas, la rueda, el dedo o arrastrando. Las flechas solo salen si no caben todas.
  function rail() {
    const box = ui.rail = el('div', 's936pr-rail'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let to = 0, id = 0, drag = null, moved = false;
    const end = () => Math.max(0, box.scrollWidth - box.clientWidth), run = () => { const d = to - box.scrollLeft; if (Math.abs(d) < 1.5 || calm) { box.scrollLeft = to; id = 0; return; } const was = box.scrollLeft; box.scrollLeft += d * .16 + Math.sign(d) * .6; id = box.scrollLeft === was ? 0 : requestAnimationFrame(run); };
    box.glide = (x) => { to = Math.max(0, Math.min(end(), x)); if (!id) id = requestAnimationFrame(run); };
    const halt = () => { cancelAnimationFrame(id); id = 0; }, side = (d, name) => button(d < 0 ? '‹' : '›', name, () => box.glide((id ? to : box.scrollLeft) + d * box.clientWidth * .7), 's936pr-go'), back = side(-1, 'Ver las secciones anteriores'), next = side(1, 'Ver las secciones que siguen');
    box.look = () => { const e = end(), x = box.scrollLeft, more = e > 4; ui?.parts.classList.toggle('is-long', more); back.disabled = x < 3; next.disabled = x > e - 3; box.classList.toggle('is-l', more && x > 3); box.classList.toggle('is-r', more && x < e - 3); };
    box.show = (c) => { const b = box.getBoundingClientRect(), q = c.getBoundingClientRect(), pad = Math.min(70, b.width * .15); if (q.left < b.left + pad || q.right > b.right - pad) box.glide(box.scrollLeft + q.left - b.left - (b.width - q.width) / 2); };
    box.onscroll = box.look; box.addEventListener('wheel', (e) => { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? 0 : e.deltaY * (e.deltaMode ? 30 : 1); if (!d || end() < 4) return; e.preventDefault(); box.glide((id ? to : box.scrollLeft) + d); }, { passive: false });
    box.addEventListener('pointerdown', (e) => { halt(); moved = false; drag = e.pointerType === 'mouse' && !e.button && end() > 4 ? { x: e.clientX, at: box.scrollLeft, v: 0, last: e.clientX } : null; });
    box.addEventListener('pointermove', (e) => { if (!drag || !e.buttons) return; const d = e.clientX - drag.x; if (!moved && Math.abs(d) < 6) return; if (!moved) { moved = true; box.setPointerCapture(e.pointerId); box.classList.add('is-drag'); } drag.v = drag.v * .6 + (drag.last - e.clientX) * .4; drag.last = e.clientX; box.scrollLeft = drag.at - d; });
    const drop = () => { if (drag && moved) box.glide(box.scrollLeft + drag.v * 9); drag = null; box.classList.remove('is-drag'); }; box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop); box.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    ui.parts.append(back, ui.whole, box, next); ui.railSize = new ResizeObserver(box.look); ui.railSize.observe(box);
  }
  // Por dónde va la canción, en la fila de partes.
  function where(step) {
    ui.parts.querySelectorAll('.s936sc-chip').forEach((c) => { const on = step && c.dataset.key === step.instance, bars = on && parts().find((p) => p.key === step.instance)?.bars || 4; c.classList.toggle('is-now', !!on); c.style.setProperty('--p', on && at >= 0 ? Math.min(1, (step.bar + (step.beat + 1) / PC()) / bars) : 0); if (on && c.dataset.key !== where.last) { where.last = c.dataset.key; ui.rail.show(c); } });
  }
  function paint() {
    if (!ui) return; const i = at >= 0 ? at : still, k = chordAt(song.chords, i), now = song.chords[k], next = song.chords[k + 1] || (loops() ? song.chords[0] : null), step = song.steps[i];
    if (map()) full(k, now, next, i); where(step); ui.rep.now(step); sheet(step); if (inks.length) during(i, (t) => { const n = sung(t); inks.forEach((x) => x.light(n < 0 || at < 0 ? [] : [n])); }); voz?.ink(); if (at < 0) ui.kara.show(i, false, 600, step);
  }
  // El movimiento de la letra va cuadro a cuadro, con el mismo reloj de la canción.
  function run() { frame = requestAnimationFrame(run); if (ui) drums(); if (!ui || at < 0 || !sees('letra')) return; const beat = 60000 / (chart().getCurrentChartBpm() || 95); ui.kara.show(at + Math.min(.999, (performance.now() - stamp) / beat), true, beat, song.steps[at]); }
  // Los 4 compases donde vamos: la melodía escrita y lo que ya está grabado, solo para mirar.
  function sheet(step) {
    const h = ui.sheet; const wait = waiting(), l = line(); h.hidden = !step || !(staff() || hasTab() || wait || sees('grabado')); h.parentNode.classList.toggle('is-lleno', !h.hidden && [staff() && (!l.lane || l.all), staff() && l.lane?.kind === 'piano', hasTab(), sees('grabado')].filter(Boolean).length > 1); if (h.hidden) { h.dataset.at = ''; inks = []; return; }
    const from = Math.floor(step.bar / 4) * 4, total = parts().find((p) => p.key === step.instance)?.bars || from + 4, bars = Math.min(4, total - from), id = [step.instance, from, staff(), hasTab() && neck().open, sees('grabado'), l.id, l.groups.length, wait].join();
    if (h.dataset.at !== id) {
      h.dataset.at = id; inks = []; h.replaceChildren(); const four = el('div', 's936pr-cuatro'); for (let b = 0; b < 4; b++) { const d = el('i'); if (b >= bars) d.style.visibility = 'hidden'; four.append(d); }
      // Los golpes de estos compases, en su figura; la tablatura va en los mismos lugares.
      const near = l.groups.map((g, i) => ({ ...g, i })).filter((g) => g.instance === step.instance && g.bar + (l.lane && g.beat > 3.86 ? 1 : 0) >= from && g.bar < from + bars), own = l.lane && root.Studio936Partitura.rhythm(near.map((g) => ({ bar: g.bar - from, beat: g.beat, midis: g.midis, ids: [g.i] }))).filter((g) => g.bar < bars).map((g) => ({ ...g, id: g.ids[0] }));
      if (wait) { const n = el('div', 's936pr-note'); n.append(el('span', '', wait)); if (N().state(l.lane.id)?.error) n.append(button('Intentar otra vez', 'Volver a oír este canal', () => { N().retry(l.lane.id); song.line = null; h.dataset.at = ''; paint(); }, 's936pr-more')); h.append(n); } else if (l.lane && (staff() || hasTab())) h.append(el('div', 's936pr-quien', 'Lo que toca: ' + l.lane.label));
      if (staff() && !l.lane) root.Studio936Pentagram?.renderSheetLine(h, step.instance, { from, bars, cols: 4, tone: engine().tone() });
      if (staff() && l.all && l.lane) { const d = root.Studio936Partitura.draw(l.lane.kind, own, bars); inks.push(d); h.append(d); }
      if (hasTab()) {
        const spots = (g) => (l.got[g.i] || []).filter(Boolean), at = (g) => own?.find((o) => o.ids.includes(g.i)) || { bar: g.bar - from, beat: g.beat }, notes = near.flatMap((g) => { const p = at(g); return spots(g).map((x) => ({ id: g.i, bar: p.bar, beat: p.beat, ...x })); }).filter((n) => n.bar >= 0 && n.bar < bars && (!own || own.some((o) => o.ids.includes(n.id))));
        const d = root.Studio936Tablatura.draw(neck().strings.map((x) => x.replace(/\d/, '')), notes, bars); inks.push(d); h.append(d);
      }
      h.append(four);
      if (sees('grabado')) { const T = root.Studio936TrackRecorder, all = T?.blockParts(step.instance, from, bars) || {}; Object.keys(all).forEach((k) => { const info = T.laneInfo(k), r = el('div', 's936pr-canal', info.icon + ' ' + info.label); r.append(root.Studio936Bloques.track(all[k], info, 4)); h.append(r); }); if (!Object.keys(all).length) h.append(el('div', 's936pr-canal', 'Nada grabado en estos compases.')); }
    }
    h.querySelectorAll('.s936pr-cuatro i').forEach((d, b) => d.classList.toggle('is-on', at >= 0 && b === step.bar - from));
  }
  const staff = () => sees('melodia') || (face() === 'voz' && !!song?.tune.length);
  // Mientras se oye el canal por primera vez, en palabras; vacío si no hay que esperar nada.
  function waiting() { const lane = source(); if (!lane || line().all || !(sees('melodia') || sees('tab') || plays() === 'suyo')) return ''; const s = N().state(lane.id); return s?.error || 'Sacando lo que toca ' + lane.label + (s?.step ? '… ' + Math.round(s.step * 100) + '%' : '…') + ' Solo es la primera vez.'; }
  function view() {
    ui.kara.box.hidden = !sees('letra'); ui.kara.box.classList.toggle('no-chords', !sees('encima')); ui.full.hidden = !map(); ui.box.classList.toggle('sin-letra', !sees('letra'));
  }
  // ── Qué suena y a qué volumen, solo mientras se practica ──
  function sounds() {
    const h = prefs.hear, on = (id, def) => h[id] ?? def, out = [['tu', 'Tu instrumento', on('tu', true)]];
    if (root.Studio936Orquesta?.on()) out.push(['banda', 'La orquesta', on('banda', true)]); out.push(['bateria', 'Batería', on('bateria', true)], ['metro', 'Metrónomo', on('metro', false)]);
    if (T()?.lanesOfSong) { out.push(['guia', 'Melodía guía', on('guia', seconding() || !T().guideMuted())]); T().lanesOfSong().forEach((id) => { const i = T().laneInfo(id); out.push(['canal:' + id, i.label, on('canal:' + id, !T().laneMuted(id))]); }); }
    return out;
  }
  // La banda la toca el estudio; los canales son la grabación. Cada lado se apaga completo sin perder lo que tenía escogido.
  const side = (id) => (id.startsWith('canal:') ? 'canales' : 'banda'), heard = () => sounds().map(([id, name, v]) => [id, name, v && !prefs.off[side(id)]]);
  function hear() {
    const list = heard(), on = (id) => !list.some((x) => x[0] === id && !x[2]), vol = (id) => prefs.vol[id] ?? 1, mix = {}; list.forEach(([id, , v]) => { if (id === 'guia') mix.guia = v && vol(id); else if (id.startsWith('canal:')) mix[id.slice(6)] = v && !voz?.hides(id.slice(6)) && vol(id); });
    const f = forward(), alone = !root.Studio936Orquesta?.on(); if (f?.second) mix.tu = on('tu') && 1.2 * vol('tu'); else if (f && on('tu')) { if (!f.raw) mix.guia = 1.55 * vol('tu'); else if (mix['' + f.lane.id]) mix[f.lane.id] *= 1.15; } else if (f) mix.guia = 0;
    const back = f ? .72 : 1; engine().quiet({ tu: !on('tu') || (!!f && !alone), banda: !on('banda'), bateria: !on('bateria'), vol: { tu: vol('tu') * (f ? .4 : 1), banda: vol('banda') * back, bateria: vol('bateria') * (f ? .85 : 1) } }); T()?.setPractice?.(mix);
  }

  function tick(ctx, when, strong) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = strong ? 1500 : 1000; g.gain.setValueAtTime(.22, when); g.gain.exponentialRampToValueAtTime(.001, when + .07); o.connect(g); g.connect(root.__studio936MasterBus || ctx.destination); o.start(when); o.stop(when + .08); }
  const busy = () => playing || !!counting, recording = () => !!T()?.isRecordingActive?.();
  const lamp = (on) => { const b = $('playBtn'); if (b) b.className = on ? 'btn btn-all btn-song-active' : 'btn btn-all'; };
  // El Looper en grande (libreria/src/Looper.jsx). Si hay una parte marcada, llega con ella y con las capas que ya tenga.
  const LAZO = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/><path d="M12 3v4.500"/></svg>';
  const CUATRO = () => (root.Studio936Compas?.n?.() ?? 4) === 4; // el Looper en grande cuenta de a cuatro
  function looper() { if (!CUATRO()) return; if (recording() || capas.busy() || voz.busy()) return; const p = live?.parts.length === 1 && live.parts[0], whole = p && !p.from && p.bars === p.total, plain = engine().rate() === 1 && !engine().tone(), layers = whole && plain ? capas.list() : [];
    // Lo marcado para repetir; si no hay nada, la parte donde va la línea. Una vuelta es de hasta 32 compases.
    const here = song.steps[at >= 0 ? at : still]?.instance, one = rep().list().find((x) => x.key === here) || rep().list()[0], parts = []; let left = 32; (live?.parts || (one ? [{ key: one.key, from: 0, bars: one.bars, total: one.bars, label: one.label }] : [])).some((x) => { if (parts.length && x.bars > left) return true; parts.push({ key: x.key, label: x.label, from: x.from || 0, bars: Math.min(left, x.bars), total: x.total }); left -= x.bars; return left <= 0; });
    const hear = heard().map(([id, , v]) => [id, v ? prefs.vol[id] ?? 1 : null]); halt(); paint(); root.Studio936Library.open({ looper: { parts, hear, layers, plain, inst: face() || inst(), practice: true } }); }
  function halt() { capas?.stop(); voz?.stop(); if (counting) { counting.forEach(clearTimeout); counting = null; lamp(false); } if (ui) { ui.count.hidden = true; } if (playing) chart().stopChartRhythmConsole({}); playing = false; at = -1; }
  function stop() { halt(); if (!ui) return; still = here(); bar(); paint(); }
  const go = () => engine().play(loops(), !!prefs.hear.metro && !prefs.off.banda);
  // Un compás de conteo para acomodar las manos, y arranca donde está la línea.
  function play() {
    if (busy()) return stop(); chart().stopChartRhythmConsole({}); root.Studio936AppBridge?.stopPlayback?.(); const beat = 60 / chart().getCurrentChartBpm(), ctx = root.__studio936AudioCtx; if (ctx) ctx.resume(); counting = []; held.clear(); press(0, 'x', false); lamp(true); barOpen = false; bar();
    (root.Studio936Compas?.conteo() || [0, 1, 2, 3].map((en) => ({ en, fuerte: !en }))).forEach((c, i) => counting.push(setTimeout(() => { if (ctx) tick(ctx, ctx.currentTime, c.fuerte || c.medio); ui.count.hidden = false; ui.count.replaceChildren(el('b', '', i + 1)); }, c.en * beat * 1000)));
    counting.push(setTimeout(() => { counting = null; ui.count.hidden = true; if (!go()) { lamp(false); bar(); } }, PC() * beat * 1000));
  }
  // Un cambio mientras suena: sigue desde el mismo compás.
  const again = (change) => { const was = playing; if (busy()) halt(); if (change) change(); load(); paint(); controls(); if (was) go(); };
  // Esto es para componer y ensayar: se repite un pedazo, nunca la canción entera. Sin nada marcado no hay repetición.
  const loops = () => !!rep()?.get();
  // Lo marcado (js/repetir.js) es lo mismo aquí y en los canales. Si la línea quedó por fuera, va al comienzo.
  const rep = () => root.Studio936Repetir;
  function mark() { live = rep().live(); zone = live ? live.parts.map((p) => p.key) : []; }
  function inside() { mark(); const at = mandos().bars() || 0; if (live && (at < live.range[0] || at >= live.range[1])) mandos().to(live.range[0]); }
  function pick(m) { if (!ui || recording() || voz?.busy()) return; lone = false; again(() => { mine = true; rep().set(m); mine = false; capas.fresh(); inside(); }); unfold(repOpen || !!m); }
  // Los compases para repetir salen al marcar una parte y se recogen al darle ▶ (o solos, si ya está sonando). Queda el botón que dice cuáles son.
  let repOpen = false, repLater = 0;
  function unfold(open) { clearTimeout(repLater); repOpen = open; bars(); if (open) repLater = setTimeout(function wait() { if (!ui || !repOpen) return; if (playing && !ui.repFold.matches(':hover')) return unfold(false); repLater = setTimeout(wait, 1500); }, 6000); }
  function bars() {
    if (!ui) return; const can = !!live && ui.rep.draw(), box = ui.rep.box, sel = box._sel || [0, 0], part = can && !box._whole, n = sel[1] - sel[0] + 1, text = !part ? 'Compases' : live.parts.length > 1 ? n + (n === 1 ? ' compás' : ' compases') : n === 1 ? 'Compás ' + (sel[0] + 1) : 'Compases ' + (sel[0] + 1) + ' a ' + (sel[1] + 1);
    ui.cual.disabled = !can; ui.cual.classList.toggle('is-part', part); ui.cual.replaceChildren(text, el('i', '', repOpen ? '▴' : '▾')); ui.cual.title = !can ? 'Toca una sección para escoger qué compases repetir' : repOpen ? 'Recoger los compases' : part ? 'Se repite: ' + text.toLowerCase() + '. Tócalo para cambiarlo' : 'Escoger qué compases repetir'; ui.cual.setAttribute('aria-label', ui.cual.title); ui.cual.setAttribute('aria-expanded', String(can && repOpen)); ui.repFold.classList.toggle('is-open', can && repOpen);
  }
  root.addEventListener?.('studio936:repetir', () => { if (ui && !mine) again(inside); });
  function choose(key) {
    const keys = parts().map((p) => p.key);
    const next = key ? tap(keys, zone, key) : []; pick(rep().sections(next));
  }

  // ── Los instrumentos y el estilo: la clasificación y las ventanas están en escoger/ (React) ──
  function instrument(id) { const mix = $('instrumentSelect'); again(() => { prefs.face = ''; if (mix && mix.value !== id) { mix.value = id; mix.dispatchEvent(new Event('change', { bubbles: true })); } save(); hear(); view(); }); }
  function look(id) { again(() => { const mix = $('instrumentSelect'); if (mix?.value === 'drums') { mix.value = 'piano'; mix.dispatchEvent(new Event('change', { bubbles: true })); } prefs.face = id; save(); view(); }); }
  function tiles() {
    const mix = $('instrumentSelect'), now = face() || mix?.value || 'piano', name = now === 'bateria' ? 'Batería' : now === 'voz' ? 'Voz' : [...(mix?.options || [])].find((o) => o.value === now)?.textContent.trim() || 'Piano', song = $('styleSelect')?.value;
    ui.pill.replaceChildren(root.Studio936Iconos.art(now), el('span', '', name), el('i', '', '▾')); pickers(now, song);
  }
  // Para oír un sonido se calla la canción; grabando, no.
  function pickers(now, song) { ui.choose?.set({ now, style: engine().style() || song, open: barOpen, pick: instrument, face: look, pickStyle: (id) => again(() => engine().style(id === $('styleSelect').value ? '' : id)), halt: () => { if (recording() || voz?.busy()) return false; if (busy()) stop(); return true; } }); }
  function bar() { if (!ui) return; const open = barOpen; ui.tileFold.classList.toggle('is-open', open); ui.pill.setAttribute('aria-expanded', String(open)); ui.pill.title = open ? 'Recoger los instrumentos' : 'Cambiar de instrumento'; ui.pill.setAttribute('aria-label', ui.pill.title); pickers(face() || inst(), $('styleSelect')?.value); }

  function tempo() {
    const bpm = Math.round((root.Studio936Compas?.vista || Number)(chart().getCurrentChartBpm() / engine().rate())), now = Math.round(bpm * prefs.rate); ui.bpm.replaceChildren(String(now), ...(prefs.rate < 1 ? [el('small', '', 'de ' + bpm)] : []));
    ui.rate.replaceChildren(...SPEEDS.map((v) => { const b = button(v * 100 + '%', v === 1 ? 'A su tempo: ' + bpm : 'Practicar más lento: ' + Math.round(bpm * v), () => again(() => { prefs.rate = v; engine().rate(v); save(); }), 'is-rate'); b.setAttribute('aria-pressed', String(prefs.rate === v)); return b; }));
  }
  function papel() {
    const d = el('div', 's936pr-papel'), tuned = !!song?.tune.length, was = !canLead() ? 'acordes' : plays() === 'segunda' ? (tuned ? 'segunda' : 'acordes') : plays() === 'acordes' ? 'acordes' : 'melodia'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Qué toca tu instrumento'); d.hidden = !!face();
    // Sin melodía escrita no se apaga el botón: al tocarlo se explica y se ofrece hacerla.
    const add = (id, text, title, can, to) => { const b = button(text, can ? title : title + '. Falta la melodía: tócalo para crearla', () => { if (!can) return root.Studio936Escoger?.tune(b, { tune: ways() }); if (id !== was) again(() => { prefs.toca[inst()] = to; save(); hear(); }); }, ''); b.setAttribute('aria-pressed', String(id === was)); b.classList.toggle('is-lack', !can); d.append(b); };
    add('acordes', 'Acordes', 'Acompañas con los acordes, junto a la banda', true, 'acordes'); add('melodia', 'Melodía', 'Tocas la melodía, al frente, y la banda te abre espacio', canLead(), own() ? 'suyo' : 'voz'); add('segunda', 'Segunda voz', 'Tocas por debajo de la melodía, que la lleva la guía', tuned, 'segunda'); return d;
  }
  // El editor grande vive en los canales: para escribirla se sale de la práctica.
  const ways = () => { const w = T().tuneWays(); return { ...w, write: () => { close(); w.write(); } }; };
  function controls() { if (ui?.loop) ui.loop.style.display = CUATRO() ? '' : 'none';
    if (!ui) return; const tone = engine().tone(), name = (t) => el('span', 'is-name', t), box = (...n) => { const d = el('div'); d.append(...n); return d; };
    const shift = (d) => { if (Math.abs(tone + d) <= 6) again(() => engine().tone(tone + d)); };
    const key = box(name('Clave'), button('−', 'Bajar medio tono', () => shift(-1), ''), keyName(tone), button('+', 'Subir medio tono', () => shift(1), '')); if (tone) { key.append(button('Original', 'Volver al tono de la canción', () => again(() => engine().tone(0)), 'is-keep'), button('Dejar así', 'Cambiar la canción a este tono', () => { const k = $('s936KeySelect'), to = (k.selectedIndex + tone + 12) % 12; again(() => { engine().tone(0); k.selectedIndex = to; k.dispatchEvent(new Event('change', { bubbles: true })); }); }, 'is-keep')); }
    const held = document.activeElement === ui.pill; ui.cfg.replaceChildren(ui.pill, papel(), ui.styleBox, key); if (held) ui.pill.focus({ preventScroll: true }); tempo(); tiles(); bar();
    windows();
    const chips = root.Studio936Secciones.choose(parts(), '', choose); chips.querySelectorAll('.s936sc-chip').forEach((c) => { const on = zone.includes(c.dataset.key); c.classList.toggle('is-zone', on); c.classList.toggle('is-off', !!zone.length && !on); const b = c.firstElementChild; b.setAttribute('aria-pressed', String(on)); b.title = (on ? 'Quitar de lo que se repite' : 'Repetir ' + b.getAttribute('aria-label')); }); const whole = chips.querySelector('.s936sc-all'), total = parts().reduce((n, p) => n + (p.bars || 0), 0); if (whole) { whole.setAttribute('aria-pressed', String(!zone.length)); if (total) whole.append(el('small', '', total + ' compases')); } capas.draw(); voz?.draw(); bars(); where.last = ''; const was = ui.rail.scrollLeft; ui.whole.replaceChildren(...(whole ? [whole] : [])); ui.rail.replaceChildren(chips); ui.rail.scrollLeft = was; ui.rail.look(); where(song.steps[at >= 0 ? at : still]);
  }
  // ── Ver y Oír ──
  const draw = (d, z = 24) => { const i = el('i'); i.setAttribute('aria-hidden', 'true'); i.innerHTML = '<svg width="' + z + '" height="' + z + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; return i; };
  const PIC = {
    ver: '<path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', oir: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.500" y="13.500" width="4.500" height="7" rx="2"/><rect x="17" y="13.500" width="4.500" height="7" rx="2"/>',
    onda: '<path d="M3 10v4M7 6v12M11 9v6M15 4v16M19 8v8"/>', guia: '<circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path d="M9 18V6l11-2v12"/>', metro: '<path d="M8 3h8l4 18H4zM12 16l5-9"/>', banda: '<circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2.200"/><circle cx="19" cy="10" r="2.200"/><path d="M7 20c0-4 2-6.500 5-6.500s5 2.500 5 6.500M1.500 19c0-2.800 1.200-4.500 3.500-4.500M22.500 19c0-2.800-1.200-4.500-3.500-4.500"/>',
    dos: '<path d="M4 4h16M7 8.500h10M3 13h18v7H3zM8 13v7M13 13v7M18 13v7"/>', letra: '<path d="M4 6h16M4 12h11M4 18h14"/>', mapa: '<path d="M3 5h18M3 9.600h18M3 14.300h18M3 19h18M8 5v14M15 5v14"/>', tecla: '<path d="M3 5h18v14H3zM9 5v14M15 5v14"/><path d="M9 5v7M15 5v7" stroke-width="4"/>', encima: '<path d="M4 19h16M4 15h11"/><path d="M10 4.500a3.200 3.200 0 1 0 0 5"/>', canta: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    melodia: '<path d="M2 6h20M2 10h20M2 14h20M2 18h20"/><circle cx="9" cy="14" r="2" fill="currentColor"/><path d="M11 14V5"/>', tab: '<path d="M2 5h20M2 12h20M2 19h20"/><path d="M8 9.500v5M15 3v4.500M15 16.500v5" stroke-width="3"/>', sigue: '<circle cx="7" cy="12" r="4" fill="currentColor"/><circle cx="17.500" cy="12" r="4" stroke-dasharray="2 2.500"/>'
  };
  const opener = (id, text, title) => { const b = button('', title, () => show(win === id ? '' : id), 's936pr-bt'); b.append(draw(PIC[id], 21), text, el('em', '', '▾')); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-haspopup', 'dialog'); return b; };
  function show(id) { if (id && repOpen) unfold(false); win = id; windows(true); } // Ver, Oír y Compases: uno abierto a la vez
  // Un renglón: el dibujo, el nombre, su volumen si lo tiene, y si está prendido.
  function item(key, icon, text, on, toggle, extra, no) {
    const d = el('div', 's936pr-it' + (on ? ' is-on' : '') + (no ? ' is-no' : '')), b = el('button'); b.type = 'button'; b.dataset.k = key; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on)); b.append(icon, el('span', '', text)); if (no) { b.disabled = true; d.title = no; b.setAttribute('aria-label', text + '. ' + no); }
    d.append(b, ...(extra ? [extra] : []), el('span', 's936pr-sw')); if (!no) d.onclick = (e) => { if (e.target.tagName !== 'INPUT') toggle(); }; return d;
  }
  const pick1 = (key, icon, text, title, on, fn, no) => { const b = button('', title, fn, 's936pr-pick'); b.dataset.k = key; b.append(draw(PIC[icon], 30), el('span', '', text)); b.setAttribute('aria-pressed', String(on)); b.disabled = !!no; return b; };
  function windows(fresh) {
    if (!ui) return; Object.entries(ui.bts).forEach(([id, b]) => b.setAttribute('aria-expanded', String(win === id))); const old = ui.win, focus = old?.contains(document.activeElement) ? document.activeElement.dataset.k : '', y = old?.scrollTop || 0; old?.remove(); ui.win = null; if (!win) return;
    const w = ui.win = el('div', 's936pr-win is-' + win + (fresh ? ' is-new' : '')); w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', win === 'ver' ? 'Qué ver' : 'Qué oír'); w.append(...(win === 'ver' ? seeing() : hearing())); ui.row.append(w); fit(); w.scrollTop = y; if (focus) w.querySelector('[data-k="' + CSS.escape(focus) + '"]')?.focus({ preventScroll: true });
  }
  // Sale debajo de su botón y nunca se pasa de la pantalla.
  function fit() { const w = ui?.win; if (!w) return; const r = ui.row.getBoundingClientRect(), b = ui.bts[win]; w.style.left = Math.max(0, Math.min(b.offsetLeft, r.width - w.offsetWidth)) + 'px'; w.style.maxHeight = Math.max(220, innerHeight - w.getBoundingClientRect().top - 14) + 'px'; }
  function seeing() {
    const redo = () => { save(); view(); board = null; ui.kara.resize(); paint(); controls(); }, only = (letra, inst) => () => { prefs.see.letra = letra; prefs.see.completo = inst; if (face() === 'voz' && inst) prefs.face = ''; redo(); }, is = (l, i) => sees('letra') === l && sees('completo') === i, row = (...n) => { const d = el('div', 's936pr-picks'); d.append(...n); return d; };
    const see = (k, no) => item(k, draw(PIC[k === 'grabado' ? 'onda' : k]), k === 'encima' ? 'Acordes' : SEE.find((x) => x[0] === k)[1], sees(k) && !no, () => { prefs.see[k] = !sees(k); redo(); }, null, no), mine = own(), src = source(), none = src || song.tune.length ? '' : 'Esta canción todavía no tiene las notas de la voz.', mode = (m) => () => { prefs.toca[inst()] = m; redo(); hear(); }, now = plays() === 'suyo' && !mine ? 'voz' : plays();
    const out = [row(pick1('dos', 'dos', 'Letra e instrumento', 'La letra arriba y el instrumento abajo', is(true, true), only(true, true)), pick1('letra', 'letra', 'Solo letra', 'Puro karaoke', is(true, false), only(true, false)), pick1('inst', 'mapa', 'Solo instrumento', 'Sin la letra', is(false, true), only(false, true))),
      el('h4', '', 'Sobre la letra'), see('encima'), el('h4', '', src ? 'Lo que toca: ' + src.label : 'La melodía de la voz'), see('melodia', none), see('tab', none || (neck() ? '' : 'Es para guitarra, bajo, ukelele y tiple.'))];
    if (map() && face() !== 'bateria') { out.push(el('h4', '', 'En el instrumento')); if (mine && song.tune.length && now !== 'acordes') out.push(row(pick1('suyo', 'melodia', 'Lo que toca', 'Lo que toca en la grabación, nota por nota', now === 'suyo', mode('suyo')), pick1('voz', 'canta', 'La voz', 'La melodía que se canta, nota por nota', now === 'voz', mode('voz')))); out.push(see('sigue')); }
    if (none) { const p = el('div', 's936pr-note'); p.append(el('span', '', none + ' Escríbelas o cántalas en la pluma, en «Letra y melodía», y aquí salen la partitura, la tablatura y el punteo.')); out.push(p); }
    out.push(el('h4', '', 'La grabación'), see('grabado')); return out;
  }
  function hearing() {
    const list = sounds(), tone = engine().tone(), art = (id) => root.Studio936Iconos.art(id), refresh = (k) => { save(); if (k === 'metro' || k === 'banda!') again(hear); else { hear(); windows(); } };
    // Con un lado apagado, tocar uno de sus renglones lo prende solo a él.
    const flip = (k, v) => () => { const s = side(k); if (prefs.off[s]) { sounds().filter(([x]) => side(x) === s).forEach(([x]) => { prefs.hear[x] = x === k; }); prefs.off[s] = false; refresh('banda!'); return; } prefs.hear[k] = !v; refresh(k); };
    const line = ([k, t, v]) => {
      let vol = null; if (k !== 'metro') { vol = el('input'); vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = .05; vol.value = prefs.vol[k] ?? 1; vol.dataset.k = k + ':vol'; vol.setAttribute('aria-label', 'Volumen: ' + t); vol.oninput = () => { prefs.vol[k] = Number(vol.value); hear(); }; vol.onchange = save; }
      const own = $('styleSelect'), style = [...(own?.options || [])].find((o) => o.value === (engine().style() || own.value))?.textContent.trim(), icon = k === 'tu' ? art(face() || inst()) : k === 'bateria' ? art('bateria') : k.startsWith('canal:') ? (/^otro/.test(k.slice(6)) ? draw(PIC.onda) : art(T().laneInfo(k.slice(6)).art || k.slice(6))) : draw(PIC[k]);
      return item(k, icon, k === 'bateria' && style ? t + ' · ' + style : t, v, flip(k, v), v ? vol : null);
    };
    const group = (id, title, text, pic, rows, more) => {
      const on = !prefs.off[id], d = el('section', 's936pr-side' + (id === 'canales' ? ' is-rec' : '') + (on ? '' : ' is-mute')), h = el('div', 's936pr-hd' + (on ? ' is-on' : '')), b = el('button'); b.type = 'button'; b.dataset.k = id; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-label', title + ': ' + (on ? 'apagar todo' : 'prender')); b.append(el('b', '', title), el('small', '', text)); h.append(draw(PIC[pic], 28), b);
      if (rows.length) { h.append(el('span', 's936pr-sw')); h.onclick = () => { prefs.off[id] = on; refresh(id + '!'); }; } else b.disabled = true; d.append(h, ...rows, ...more); return d;
    };
    const band = list.filter(([k]) => side(k) === 'banda'), rec = list.filter(([k]) => side(k) === 'canales'), cols = el('div', 's936pr-cols'), note = (t) => el('p', '', t);
    cols.append(group('banda', 'La banda del estudio', 'La toca Studio 936', 'banda', band.map(line), [button('Elegir músicos…', 'Los músicos de la orquesta', (e) => root.Studio936Orquesta?.open(e?.currentTarget), 's936pr-more')]),
      group('canales', 'La grabación', 'Los canales de la canción', 'onda', rec.map(line), !rec.length ? [note('Esta canción todavía no tiene canales grabados. Cuando grabes o traigas un MP3, salen aquí.')] : prefs.rate < 1 ? [note('Lo que grabaste solo suena a su tempo (100%).')] : tone ? [note('En otro tono, de lo grabado solo suena la batería.')] : []));
    const now = heard(), two = now.some(([k, , v]) => k === 'bateria' && v) && now.some(([k, , v]) => /^canal:bateria/.test(k) && v); if (!two) return [cols];
    const p = el('div', 's936pr-note'), b = button('Dejar la grabada', 'Apagar la batería del estudio', () => { prefs.hear.bateria = false; refresh('bateria'); }, 's936pr-more'); p.append(el('span', '', 'Suenan las dos baterías a la vez: la del estudio y la de la grabación.'), b); return [cols, p];
  }

  root.addEventListener?.('studio936:notas', () => { if (!ui || !song) return; if (song.line) song.line.seen = -1e9; if (line().all && plays() !== 'acordes') { board = null; hear(); } paint(); });
  const onStep = (e) => { if (!playing) return; const d = e.detail; let i = Number(d.index) || 0; const s = song.steps[i]; if (!s || s.instance !== d.instance || s.bar !== d.bar || s.beat !== d.beat) { i = song.steps.findIndex((x) => x.instance === d.instance && x.bar === d.bar && x.beat === d.beat); if (i < 0) return; } at = i; stamp = performance.now(); capas?.step(i); voz?.step(song.steps[i], i === song.steps.length - 1); paint(); };
  const onStart = () => { playing = true; barOpen = false; bar(); }, onStop = () => { if (!playing) return; capas?.stop(); playing = false; voz?.stop(); at = -1; still = here(); paint(); };
  const onKey = (e) => { if (e.key === 'Escape' && win && !document.querySelector('[role=dialog]:not([hidden])')?.offsetWidth) { const b = ui.bts[win]; show(''); b.focus(); } };
  const onDown = (e) => { if (win && (ui.box.contains(e.target) || ui.cfg.contains(e.target)) && !ui.win?.contains(e.target) && !Object.values(ui.bts).some((b) => b.contains(e.target))) show(''); };
  // El ▶ de arriba manda aquí. Grabando, manda la grabadora.
  const onClick = (e) => { const n = e.target.closest?.('.s936pr button,header button'); if (n && e.detail) setTimeout(() => { if (document.activeElement === n) n.blur(); }, 0); // tras un clic, el espacio vuelve a ser ▶
    const b = e.target.closest?.('#playBtn,#mainRecBtn'); const mine = face() === 'voz' || voz?.busy(); if (!b || !ui || recording() || (b.id === 'mainRecBtn' && !mine && !capas.on())) return; e.preventDefault(); e.stopImmediatePropagation(); if (b.id === 'playBtn') { if (!playing) unfold(false); play(); } else if (mine) voz.rec(); else capas.rec(); };
  // Lo que se edite en otra pantalla (letra, acordes, partes, otra canción) entra solo.
  const STORES = ['s936_chart_beats_v1', 's936_section_pentagram_v1', 's936_chart_voicings_v1', 's936_suitepro_structure_v4', 's936_chart_rhythm_v1', 's936_section_lyrics_v1'];
  const stateOf = () => [root.Studio936AppBridge?.getTitle?.(), $('instrumentSelect')?.value, $('s936KeySelect')?.value, root.Studio936Tiple.tuning(), ...STORES.map((k) => localStorage.getItem(k))].join('¦');
  let turn = 0; function look2() { if (!ui || document.hidden) return; if (!mandos().active()) { close(); home = true; return; } if (busy()) return; if (++turn % 6 === 0 && stateOf() !== state) { load(); controls(); paint(); return; } const h = here(); if (h !== still) { still = h; paint(); } }
  let home = true, wide = 0; const top = () => { const h = document.querySelector('header'); if (!ui || !h) return; document.documentElement.style.setProperty('--s936en-top', Math.max(0, h.getBoundingClientRect().bottom) + 'px'); };
  const onSize = () => { if (!ui) return; top(); if (wide !== innerWidth < 760) { wide = innerWidth < 760; board = null; } ui.kara.resize(); paint(); fit(); };
  function open(key) {
    if (ui || !chart()?.practice || !mandos().active()) return; const list = parts(), only = root.Studio936Secciones?.pick(list) || list, one = list.some((p) => p.key === key) ? key : list.length > 1 && only.length === 1 ? only[0].key : ''; // si en el Chart se ve una sola parte, se practica esa
    if (one && !rep().spans().some((s) => s.key === one)) { rep().set(rep().sections([one])); lone = true; } const from = one ? startOf(one) : -1, at0 = mandos().bars() || 0;
    root.Studio936Secciones?.pause(true); styles(); win = ''; if (!recording()) { chart().stopChartRhythmConsole({}); if (one && (at0 < from || at0 >= from + (list.find((p) => p.key === one).bars || 1))) mandos().to(from); } scrollTo(0, 0);
    const box = el('section', 's936pr'); box.setAttribute('aria-label', 'Tocar y cantar'); const fold = (n) => { const f = el('div', 's936pr-fold'); f.append(n); return f; };
    ui = { box, kara: root.Studio936Karaoke.create(), cfg: el('div', 's936en-cfg'), styleBox: el('div', 'is-style'), rate: el('div', 's936en-rate'), bpm: el('div', 's936en-bpm'), tiles: el('div', 's936pr-tiles'), parts: el('div', 's936pr-parts'), pill: button('', '', () => { barOpen = prefs.open = !barOpen; save(); bar(); }, 's936pr-pill'), sheet: el('div', 's936pr-hoja'), full: el('div', 's936pr-full'), mine: el('div', 's936pr-mine'), count: el('div', 's936pr-count') }; ui.count.hidden = true; kara = ui.kara; ui.choose = root.Studio936Escoger?.mount(ui.tiles, ui.styleBox); ui.mine.setAttribute('aria-live', 'polite');
    ui.bts = { ver: opener('ver', 'Ver', 'Qué ver'), oir: opener('oir', 'Oír', 'Qué oír y a qué volumen') }; ui.tileFold = fold(ui.tiles); const row = el('div', 's936pr-row'), stage = el('div', 's936pr-stage'); capas = root.Studio936Capas.create({ zone: () => (live ? rep().names(live.parts) : []), inst: () => face() || $('instrumentSelect')?.value || 'piano', name: () => ui?.pill.querySelector('span:not(.s936ic)')?.textContent || 'Piano', beat: () => 60 / chart().getCurrentChartBpm(), beats: () => song?.steps.length || 0, bpm: () => chart().getCurrentChartBpm(), songBpm: () => chart().getCurrentChartBpm() / engine().rate(), tone: () => engine().tone(), playing: () => playing, spans: () => live.parts, start: () => { unfold(false); mandos().to(live.range[0]); still = here(); play(); return !!counting; }, changed: () => { hear(); controls(); board = null; paint(); }, get big() { return CUATRO() ? looper : null; }, shown: (v) => ui?.capaFold?.classList.toggle('is-open', v) }); ui.capaFold = fold(capas.box); ui.rep = rep().row(pick); ui.repFold = fold(ui.rep.box); ui.cual = button('', '', () => { if (win) show(''); unfold(!repOpen); }, 's936pr-bt s936pr-cual'); repOpen = false; ui.row = row; const how = el('div', 's936pr-area is-como'), what = el('div', 's936pr-area is-que'); how.setAttribute('role', 'group'); how.setAttribute('aria-label', 'Cómo practico'); what.setAttribute('role', 'group'); what.setAttribute('aria-label', 'Qué parte toco'); ui.loop = button('Looper', 'Looper: graba una vuelta, queda sonando y tocas encima', looper, 's936pr-bt'); ui.loop.insertAdjacentHTML('afterbegin', LAZO); how.append(ui.bts.ver, ui.bts.oir, ui.loop); ui.whole = el('div', 's936pr-whole'); rail(); what.append(ui.cual, ui.parts); row.append(how, what); stage.append(ui.kara.box, ui.sheet, ui.full); voz = root.Studio936MiVoz.create({ on: () => face() === 'voz', beat: () => 60 / chart().getCurrentChartBpm(), plain: () => engine().rate() === 1 && !engine().tone(), toPlain: () => again(() => { prefs.rate = 1; engine().rate(1); engine().tone(0); save(); }),
      start: () => { unfold(false); if (live) mandos().to(live.range[0]); still = here(); play(); return !!counting; }, go, to: (key, bar) => { mandos().to(startOf(key) + bar); still = here(); paint(); }, halt: stop, playing: () => playing, now: () => at + Math.min(.999, (performance.now() - stamp) * chart().getCurrentChartBpm() / 60000),
      target: (t) => { const id = song.tune.findIndex((n) => t >= n.at - .04 && t < n.end), s = song.steps[Math.floor(t)]; return id < 0 || !s ? null : { id: s.instance + s.bar + '/' + song.tune[id].at % PC(), midi: song.tune[id].midi, key: s.instance, bar: s.bar, beat: s.beat + t - Math.floor(t) }; },
      parts, label: (key) => parts().find((p) => p.key === key)?.label || '', from: () => { if (live) return live.parts.length > 1 ? 'lo que marcaste' : live.parts[0].label + (live.whole ? '' : live.parts[0].bars === 1 ? ', compás ' + (live.parts[0].from + 1) : ', compases ' + (live.parts[0].from + 1) + ' a ' + (live.parts[0].from + live.parts[0].bars)); const s = song?.steps[still]; return !s || (!s.bar && s.instance === song.steps[0].instance) ? 'la canción' : 'desde ' + (parts().find((p) => p.key === s.instance)?.label || '') + ', compás ' + (s.bar + 1); },
      lane: (id, on) => { const k = 'canal:' + id, now = () => heard().find((x) => x[0] === k)?.[2]; if (on === undefined) return !!now(); if (on && prefs.off.canales) { sounds().forEach(([x]) => { if (side(x) === 'canales') prefs.hear[x] = false; }); prefs.off.canales = false; } prefs.hear[k] = on; save(); hear(); if (win) windows(); }, changed: () => { if (!ui) return; hear(); paint(); }, sheet: () => ui?.sheet.querySelector('.s936-ch-sheetline'), shown: (v) => ui?.vozFold?.classList.toggle('is-open', v) }); ui.vozFold = fold(voz.box); ui.vozFold.classList.toggle('is-open', voz.on());
    box.append(ui.tileFold, row, ui.repFold, ui.vozFold, ui.capaFold, stage, ui.count);
    if (document.activeElement !== document.body) document.activeElement?.blur?.(); // el espacio queda para el ▶
    document.body.append(box); document.body.classList.add('s936-en'); document.querySelector('header .song-center')?.append(ui.cfg); const presets = document.querySelector('header .preset-btn'); if (presets) presets.before(ui.rate); $('bpmDisplay')?.after(ui.bpm); root.s936LitView?.(); top();
    barOpen = prefs.open; engine().rate(prefs.rate); engine().tone(0); engine().style(''); playing = mandos().playing(); hear(); view(); load(); controls(); paint();
    addEventListener('studio936:chart-practice-step', onStep); addEventListener('studio936:chart-practice-start', onStart); addEventListener('studio936:chart-practice-stop', onStop); addEventListener('studio936:live-note', onLive); addEventListener('studio936:drum-hit', onHit); addEventListener('studio936:bpm-changed', onBpm); addEventListener('click', onClick, true); addEventListener('keydown', onKey); addEventListener('pointerdown', onDown, true); wide = innerWidth < 760; addEventListener('resize', onSize); ui.size = new ResizeObserver(onSize); ui.size.observe(document.querySelector('header'));
    cancelAnimationFrame(frame); run(); watch = setInterval(look2, 200); navigator.wakeLock?.request('screen').then((l) => { if (ui) lock = l; else l.release(); }).catch(() => {}); // que el iPad no se apague mientras tocas
  }
  const onBpm = () => { if (playing) again(); else tempo(); };
  function close() {
    clearTimeout(repLater); if (!ui) return; if (lone) { lone = false; mine = true; rep().set(null); mine = false; } root.Studio936Secciones?.pause(false); if (!recording()) halt(); engine().rate(1); engine().tone(0); engine().style(''); engine().quiet({}); voz.close(); voz = null; T()?.setPractice?.(null); capas.close(); capas = null; home = false; cancelAnimationFrame(frame); clearInterval(watch); ui.size.disconnect(); ui.railSize.disconnect();
    removeEventListener('studio936:chart-practice-step', onStep); removeEventListener('studio936:chart-practice-start', onStart); removeEventListener('studio936:chart-practice-stop', onStop); removeEventListener('studio936:live-note', onLive); removeEventListener('studio936:drum-hit', onHit); removeEventListener('studio936:bpm-changed', onBpm); removeEventListener('click', onClick, true); removeEventListener('keydown', onKey); removeEventListener('pointerdown', onDown, true); ears?.close(); ears = null; inks = []; win = ''; removeEventListener('resize', onSize);
    ui.choose?.close(); timers.splice(0).forEach(clearTimeout); held.clear(); [ui.box, ui.cfg, ui.rate, ui.bpm].forEach((n) => n.remove()); document.body.classList.remove('s936-en'); ui = kara = null; playing = false; if (lock) lock.release().catch(() => {}); lock = null; root.s936LitView?.();
  }
  // Para la hoja impresa (js/hoja.js): la canción completa, sin importar en qué posición va cada acorde.
  const printed = () => { const steps = engine().steps(''); return { steps, ...score(steps, (k) => root.Studio936Pentagram?.getNotes(k), engine().lyric, songText, rowsOf) }; };
  root.Studio936Practica = { open, close, isOpen: () => !!ui, was: () => home, resume: () => go(), stop, sheet: printed, loop: loops };
  // Al llegar, el estudio abre aquí.
  addEventListener('load', () => { setTimeout(() => root.s936Home?.(), 0); });
})(typeof window !== 'undefined' ? window : globalThis);
