// Traer archivo: pistas que ya existen (GarageBand, Logic, el celular…) entran a los canales de la canción.
// Audio (WAV, MP3, M4A): entra tal cual. MIDI: cada pista suena con un instrumento de la aplicación, o se escribe en Letra y melodía.
// Todo queda como una grabación más: repartido por partes, en su compás (suite-pro-track-recorder.js).
(function (root) {
  'use strict';
  const N = () => root.Studio936Compas?.n?.() || 4; // negras por compás: cuatro, o tres en el bambuco y el pasillo
  // ── Lo que se puede probar sin navegador ──
  // Lee un archivo MIDI. Los tiempos quedan en negras. Devuelve { bpm, meter, tracks: [{ name, channel, program, drums, notes: [{ at, dur, midi, vel }] }] }.
  function parseMidi(data) {
    const b = data instanceof Uint8Array ? data : new Uint8Array(data), text = (a, z) => { const s = b.subarray(a, z); try { return new TextDecoder('utf-8', { fatal: true }).decode(s); } catch (_) { return new TextDecoder('latin1').decode(s); } }, u32 = (i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
    let p = 0; if (text(0, 4) === 'RIFF') { while (p < b.length - 4 && text(p, p + 4) !== 'MThd') p++; } // algunos programas lo guardan envuelto
    if (text(p, p + 4) !== 'MThd') throw new Error('no-midi');
    const div = (b[p + 12] << 8) | b[p + 13]; if (!div || div & 0x8000) throw new Error('midi-smpte');
    p += 8 + u32(p + 4); const out = { bpm: null, meter: null, tracks: [] }; let tempoAt = Infinity;
    while (p + 8 <= b.length) {
      const id = text(p, p + 4), end = Math.min(b.length, p + 8 + u32(p + 4)); let i = p + 8, t = 0, run = 0, name = ''; p = end; if (id !== 'MTrk') continue;
      const ch = {}, of = (c) => ch[c] || (ch[c] = { on: {}, held: [], pedal: false, program: null, notes: [] }), vary = () => { let v = 0, x; do { x = b[i++]; v = v * 128 + (x & 127); } while (x & 128 && i < end); return v; };
      const close = (c, n) => { n.dur = Math.max(.02, t / div - n.at); c.notes.push(n); };
      while (i < end) {
        t += vary(); let s = b[i]; if (s & 128) { i++; if (s < 0xf0) run = s; } else s = run; if (!s) break;
        if (s === 0xff) {
          const type = b[i++], len = vary(), a = i; i += len;
          if (type === 3 && !name) name = text(a, i).replace(/\0/g, '').trim();
          else if (type === 0x51 && t < tempoAt) { tempoAt = t; out.bpm = 6e7 / ((b[a] << 16) | (b[a + 1] << 8) | b[a + 2]); }
          else if (type === 0x58 && !out.meter) out.meter = [b[a], 2 ** b[a + 1]];
          else if (type === 0x2f) break;
          continue;
        }
        if (s >= 0xf0) { i += vary(); continue; }
        const c = of(s & 15), k = s >> 4, x = b[i++], y = k === 12 || k === 13 ? 0 : b[i++];
        if (k === 9 && y) { (c.on[x] = c.on[x] || []).push({ at: t / div, midi: x, vel: y / 127 }); }
        else if (k === 8 || k === 9) { const n = (c.on[x] || []).shift(); if (n) { if (c.pedal) c.held.push(n); else close(c, n); } }
        else if (k === 11 && x === 64) { c.pedal = y >= 64; if (!c.pedal) c.held.splice(0).forEach((n) => close(c, n)); }
        else if (k === 12 && c.program == null) c.program = x;
      }
      Object.entries(ch).forEach(([n, c]) => {
        Object.values(c.on).flat().concat(c.held).forEach((q) => close(c, q)); if (!c.notes.length) return; c.notes.sort((q, r) => q.at - r.at || q.midi - r.midi);
        // Con el pedal puesto, repetir la misma tecla corta la anterior.
        const last = {}; c.notes.forEach((q) => { const w = last[q.midi]; if (w && w.at + w.dur > q.at) w.dur = Math.max(.02, q.at - w.at); last[q.midi] = q; });
        out.tracks.push({ name, channel: Number(n), program: c.program || 0, drums: Number(n) === 9, notes: c.notes });
      });
    }
    return out;
  }
  // A qué canal va, por el nombre que trae; y si no dice nada, por su instrumento MIDI.
  const BY_NAME = [['bateria', /drum|bater|\bkit\b|beat|percus|conga|kick|snare|bombo|caja/], ['bajo', /\bbass|\bbajo/], ['voz', /\bvo[xz]\b|vocal|voice|\bcoros?\b|\bvoces\b/], ['guitarra', /guit|\bgtr|ukel/], ['piano', /piano|\bkeys?\b|rhodes|tecla/], ['saxo', /\bsax/], ['violin', /viol|string|cuerda|cello|chelo/], ['sintetizador', /synth|sint|\bpad\b|\blead\b|organ|órgano/], ['setelectronico', /electro|\bloop|\bfx\b/]];
  function guess(name, midi) {
    const n = String(name || '').toLowerCase().replace(/[_.\-]+/g, ' '); if (midi && midi.drums) return 'bateria';
    const hit = BY_NAME.find(([, r]) => r.test(n)); if (hit) return hit[0]; if (!midi) return 'otro'; const g = midi.program;
    return g < 8 ? 'piano' : g < 24 ? 'sintetizador' : g < 32 ? 'guitarra' : g < 40 ? 'bajo' : g < 52 ? 'violin' : g >= 64 && g < 68 ? 'saxo' : g >= 80 && g < 104 ? 'sintetizador' : 'otro';
  }
  // Con qué sonido de la aplicación toca una pista MIDI.
  function soundOf(to, m) {
    const g = m.program; if (m.drums || to === 'bateria') return 'bateria';
    if (g === 4 || g === 5) return 'rhodes'; if (g >= 16 && g < 21) return 'organo'; if (g >= 21 && g < 24) return 'acordeon'; if (g === 24) return 'guitar'; if (g === 25) return 'guitarSteel'; if (g > 25 && g < 32) return 'guitarElectric'; if (g > 31 && g < 38) return 'bass'; if (g === 38 || g === 39) return 'bajoSub';
    if (g === 42 || g === 43) return 'cello'; if (g > 39 && g < 42) return 'violin'; if (g > 43 && g < 55) return 'cuerdas'; if (g === 56) return 'trumpet'; if (g > 56 && g < 64) return 'metales'; if (g > 63 && g < 68) return 'sax'; if (g > 79 && g < 88) return 'sinteAncho'; if (g > 87 && g < 104) return 'colchon';
    return { guitarra: 'guitar', bajo: 'bass', saxo: 'sax', violin: 'violin', sintetizador: 'sinteAncho', setelectronico: 'pluck' }[to] || 'piano';
  }
  // Reparte desde un compás en las partes que siguen. parts: [{ key, bars }]. Devuelve [{ key, from, bars, at }] (at: compases desde el comienzo del archivo).
  function spread(parts, key, bar, bars) {
    const out = []; let at = 0, i = parts.findIndex((p) => p.key === key), from = bar; if (i < 0) return out;
    for (; i < parts.length && at < bars - 1e-6; i++, from = 0) { const n = Math.min(parts[i].bars - from, bars - at); if (n > 1e-6) { out.push({ key: parts[i].key, from, bars: n, at }); at += n; } }
    return out;
  }
  // La melodía de una pista, lista para el pentagrama: una nota a la vez (la más aguda), ajustada a corcheas o semicorcheas, en la altura que cabe.
  function melody(notes, max, quantize) {
    const miss = (g) => notes.reduce((s, n) => s + Math.abs(n.at / g - Math.round(n.at / g)) * g, 0) / (notes.length || 1), q = quantize(notes, miss(.5) < .06 ? .5 : .25, max); if (!q.length) return q;
    const mid = q.map((n) => n.midi).sort((a, b) => a - b)[q.length >> 1]; let up = 0; while (mid + up > 79) up -= 12; while (mid + up < 55) up += 12;
    return q.map((n) => { let m = n.midi + up; while (m > 84) m -= 12; while (m < 48) m += 12; return { ...n, midi: m }; });
  }
  const DRUM = { 35: 'kick', 36: 'kick', 37: 'aro', 38: 'snare', 40: 'snare', 39: 'clap', 41: 'tomLow', 43: 'tomLow', 45: 'tomMid', 47: 'tomMid', 48: 'tomHigh', 50: 'tomHigh', 42: 'hatClosed', 44: 'hatClosed', 46: 'hatOpen', 49: 'crash', 52: 'crash', 55: 'crash', 57: 'crash', 51: 'ride', 53: 'ride', 59: 'ride', 54: 'tambourine', 56: 'cowbell', 60: 'bongo', 61: 'bongo', 62: 'conga', 63: 'conga', 64: 'tumba', 65: 'conga', 66: 'tumba', 69: 'shaker', 70: 'shaker', 82: 'shaker', 73: 'guiro', 74: 'guiro', 75: 'claves', 76: 'claves', 77: 'claves' };
  if (typeof module !== 'undefined' && module.exports) { module.exports = { parseMidi, guess, soundOf, spread, melody, DRUM }; return; }

  const T = () => root.Studio936TrackRecorder, P = () => root.Studio936Pentagram, ctx = () => root.__studio936AudioCtx, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, title, fn, cls) => { const b = el('button', cls || '', text); b.type = 'button'; b.title = title; if (!/[a-z]/i.test(text)) b.setAttribute('aria-label', title); b.onclick = fn; return b; };
  const SOUNDS = [['piano', 'Piano'], ['rhodes', 'Rhodes'], ['organo', 'Órgano'], ['acordeon', 'Acordeón vallenato'], ['guitar', 'Guitarra española'], ['guitarSteel', 'Guitarra acústica'], ['guitarElectric', 'Guitarra eléctrica'], ['ukulele', 'Ukelele'], ['bass', 'Bajo eléctrico'], ['contrabajo', 'Contrabajo'], ['bajoSub', 'Bajo profundo'], ['bajoUrbano', 'Bajo urbano'], ['violin', 'Violín'], ['cello', 'Chelo'], ['cuerdas', 'Cuerdas'], ['trumpet', 'Trompeta de jazz'], ['sordina', 'Trompeta mute (sordina)'], ['sordinaRecta', 'Trompeta mute años 20'], ['trombones', 'Trombones y trompetas'], ['gaita', 'Gaita hembra'], ['millo', 'Flauta de millo'], ['tres', 'Tres cubano'], ['tiple', 'Tiple, golpe'], ['tipleSolo', 'Tiple, solista'], ['metales', 'Metales de sintetizador'], ['sax', 'Saxo'], ['sinteAncho', 'Sintetizador ancho'], ['pluck', 'Notas con eco'], ['colchon', 'Colchón'], ['rhodes70', 'Rhodes de los 70 (trémolo)'], ['rhodesFase', 'Rhodes con phaser'], ['clavi', 'Clavinete funk (70)'], ['cuerdas70', 'Cuerdas de máquina (70)'], ['metales80', 'Metales de sinte (80)'], ['cristal80', 'Piano de cristal (80)'], ['campanas80', 'Campanas digitales (80)'], ['colchon80', 'Colchón analógico (80)'], ['lider80', 'Sinte líder (80)'], ['bajo70', 'Bajo redondo (70)'], ['bajo80', 'Bajo digital (80)'], ['bateria', 'Batería']];
  let D = null; // { box, rows, key, bar, trim, busy, done, undo, play }

  function styles() {
    if (document.getElementById('s936ta-css')) return; const s = el('style'); s.id = 's936ta-css'; s.textContent = `
.s936ta{width:min(780px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);margin:auto;padding:0;border:1px solid rgba(255,255,255,.14);border-radius:18px;background:#0e1416;color:#e8f4f2;font:500 15px/1.4 Inter,system-ui,sans-serif}
.s936ta::backdrop{background:rgba(0,0,0,.6)}
.s936ta-in{display:flex;flex-direction:column;gap:16px;padding:20px}
.s936ta-top{display:flex;align-items:center;gap:12px}
.s936ta-top h2{flex:1;margin:0;font-size:20px;line-height:1.2;color:#fff}
.s936ta button,.s936ta select{font:inherit;color:#e8f4f2;background:#182023;border:1px solid rgba(255,255,255,.14);border-radius:10px;min-height:40px;padding:0 12px;cursor:pointer;max-width:100%}
.s936ta button:hover:not(:disabled){background:#212b2f}
.s936ta button:focus-visible,.s936ta select:focus-visible,.s936ta input:focus-visible{outline:2px solid #00ffcc;outline-offset:2px}
.s936ta button:disabled,.s936ta select:disabled{opacity:.45;cursor:default}
.s936ta button.pri{background:#00ffcc;border-color:#00ffcc;color:#06211b;font-weight:700}
.s936ta button.pri:hover:not(:disabled){background:#5cffdf}
.s936ta-drop{display:flex;flex-direction:column;align-items:center;gap:12px;padding:32px 20px;border:1.5px dashed rgba(0,255,204,.4);border-radius:14px;text-align:center}
.s936ta-drop.is-over{background:rgba(0,255,204,.08)}
.s936ta p{margin:0;color:#a9bcb8}
.s936ta-rows{display:flex;flex-direction:column}
.s936ta-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 0;border-top:1px solid rgba(255,255,255,.09)}
.s936ta-row:first-child{border-top:0}
.s936ta-name{display:flex;flex-direction:column;flex:1 1 190px;min-width:0}
.s936ta-name b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff}
.s936ta-name span{font-size:13px;color:#9fb3af}
.s936ta-row.is-off .s936ta-name{opacity:.5}
.s936ta-where{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.s936ta-where label{display:flex;align-items:center;gap:8px}
.s936ta-where input{width:20px;height:20px;accent-color:#00ffcc}
.s936ta-notes{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:12px;background:#151d20}
.s936ta-notes p{color:#cfe0dc}
.s936ta-notes b{display:block;color:#fff}
.s936ta-notes .is-bad{color:#ffb4a8}
.s936ta-end{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:10px}
.s936ta-end p{flex:1 1 200px}`;
    document.head.append(s);
  }

  function open(where) {
    if (D || !T() || !P()) return; const parts = P().parts(); if (!parts.length) return; styles(); root.Studio936SuiteProChart?.stopChartRhythmConsole?.({});
    const box = el('dialog', 's936ta'), key = parts.some((p) => p.key === where?.key) ? where.key : parts[0].key; box.setAttribute('aria-label', 'Traer archivo'); D = { box, rows: [], bad: [], key, bar: where?.bar || 0, trim: false, to: where?.instrument || null };
    box.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); box.addEventListener('close', () => { if (box.open || (D && D.box === box && D.away)) return; if (D && D.box === box) { hush(); D = null; } box.remove(); });
    box.addEventListener('dragover', (e) => { e.preventDefault(); box.querySelector('.s936ta-drop')?.classList.add('is-over'); }); box.addEventListener('dragleave', () => box.querySelector('.s936ta-drop')?.classList.remove('is-over')); box.addEventListener('drop', (e) => { e.preventDefault(); if (!D.busy && !D.done) take([...e.dataTransfer.files]); });
    box.addEventListener('keydown', (e) => e.stopPropagation()); // que las teclas no toquen la canción
    document.body.append(box); draw(); box.showModal();
  }
  function close() { if (D && !D.busy) D.box.close(); }

  // ── Leer lo que llega ──
  function pick() { const i = el('input'); i.type = 'file'; i.multiple = true; i.accept = 'audio/*,video/*,.mp3,.wav,.m4a,.mp4,.mov,.m4v,.aac,.flac,.ogg,.oga,.opus,.webm,.weba,.mkv,.3gp,.avi,.aif,.aiff,.caf,.amr,.wma,.mid,.midi,audio/midi,audio/x-midi'; i.style.display = 'none'; i.onchange = () => { take([...i.files]); i.remove(); }; D.box.append(i); i.click(); }
  const decode = async (file) => ctx().decodeAudioData(await file.arrayBuffer());
  async function take(files) {
    if (!files.length || !D) return; const me = D; me.busy = 'Leyendo…'; me.bad = []; draw();
    for (const f of files) {
      const name = f.name.replace(/\.[^.]+$/, '');
      try {
        if (/\.(band|logicx?|als|flp|ptx|cpr)(\.zip)?$/i.test(f.name)) throw new Error('proyecto');
        const head = String.fromCharCode(...new Uint8Array(await f.slice(0, 4).arrayBuffer()));
        if (head === 'MThd' || /\.midi?$/i.test(f.name)) {
          const m = parseMidi(await f.arrayBuffer()); if (!m.tracks.length) throw new Error('vacio');
          const same = {}; m.tracks.forEach((t) => { const label = t.name || (t.drums ? 'Batería' : 'Pista ' + (me.rows.length + 1)), n = same[label] = (same[label] || 0) + 1, to = guess(t.name, t); me.rows.push({ kind: 'midi', name: label + (n > 1 ? ' ' + n : ''), file: name, m: t, bpm: m.bpm, meter: m.meter, to, sound: soundOf(to, t), first: t.notes[0].at, end: Math.max(...t.notes.map((q) => q.at + q.dur)) }); });
        } else {
          const b = await decode(f), x = b.getChannelData(0), y = b.numberOfChannels > 1 ? b.getChannelData(1) : x; let i = 0; while (i < x.length && Math.abs(x[i]) < .01 && Math.abs(y[i]) < .01) i++;
          if (i >= x.length) throw new Error('mudo'); me.rows.push({ kind: 'audio', name, file: name, blob: f, to: me.to || guess(name), first: Math.max(0, i / b.sampleRate - .005), end: b.duration });
        }
      } catch (e) {
        const w = e && e.message; me.bad.push('«' + f.name + '»: ' + (w === 'proyecto' ? 'es un proyecto completo y no se puede abrir aquí. En GarageBand comparte la canción como WAV, o guarda cada pista como audio, y trae esos archivos.' : w === 'vacio' ? 'no trae notas.' : w === 'mudo' ? 'está en silencio.' : /\.aiff?$/i.test(f.name) ? 'este navegador no lee AIFF. Guárdalo como WAV o MP3.' : 'no lo pude leer. Sirven WAV, MP3, M4A, MP4 y MIDI.'));
      }
      if (D !== me) return;
    }
    me.busy = null; me.to = null; draw(); hear(me);
  }
  // ── Escucharlo ── a qué velocidad va, dónde cae el primer tiempo y qué toca. Si no es de esta canción, se ofrece una nueva con lo suyo.
  const sounds = () => D.rows.filter((r) => r.kind === 'audio' && on(r)), tempo = () => Number(root.Studio936AppBridge?.getBpm?.()) || 95, title = () => String(root.Studio936AppBridge?.getTitle?.() || '').trim();
  async function hear(me) {
    const use = sounds(), sign = use.map((r) => r.name + r.end).join('|'); if (!use.length || !root.Studio936Oido?.follow || me.heard === sign) return; me.heard = sign; me.ear = null; me.hearing = true; draw();
    try {
      me.sep = me.sep || await root.Studio936Separar?.state(true).catch(() => null); const play = use.filter((r) => !/^voz/.test(r.to)), list = play.length ? play : use, tuned = list.filter((r) => r.to !== 'bateria'), parts = [];
      for (const r of list) { const buffer = await decode(r.blob); parts.push({ x: await root.Studio936Oido.flat([{ buffer, at: 0, from: 0, dur: buffer.duration }], buffer.duration, 11025), kind: r.to === 'bateria' ? 'mudo' : r.to === 'bajo' ? 'bajo' : tuned.length === 1 ? 'todo' : 'armonia' }); if (me.heard !== sign || D !== me) return; }
      const e = await root.Studio936Oido.follow(parts, null); if (me.heard !== sign || D !== me) return;
      if (e && e.sure >= .56) { const r = e.bpm / tempo(), same = e.steady && [1, 2, .5].some((k) => Math.abs(r / k - 1) < .012); me.ear = { ...e, same, fits: root.Studio936Pulso.agrees(e, tempo()) }; }
    } catch (e) { console.warn('[Traer]', e); } if (me.heard !== sign || D !== me) return; me.hearing = false;
    if (me.split == null) me.split = !!(me.ear && !me.ear.same && canSplit()); if (!me.busy && !me.done) draw();
  }
  const canSplit = () => { const l = sounds(); return l.length === 1 && !l[0].cut && !/^(voz|bateria|bajo)/.test(l[0].to) && !!D.sep?.allowed && !!D.sep.ready; }, other = () => !!D.ear && !D.ear.same, clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  function heardNote() {
    if (D.hearing) return 'Escuchando tu audio…'; const e = D.ear; if (!e) return ''; const names = [...new Set(e.chords.map((c) => c[1]))].slice(0, 4), t = e.beats[e.first], plays = names.length ? ' y toca ' + (names.length > 1 ? names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1] : names[0]) : '';
    return 'Lo escuché: va a ' + Math.round(e.bpm) + ' por minuto, el primer tiempo cae en ' + clock(t) + plays + '. ' + (!e.same ? 'La canción abierta va a ' + Math.round(tempo()) + '.' : e.fits ? 'Va con tu canción.' : 'Va a la velocidad de tu canción, pero su primer tiempo no cae donde empieza un compás.') + (e.steady ? '' : ' La velocidad se mueve un poco, así que no todos los compases van a caer exactos.');
  }
  // Separa el audio en sus canales. Devuelve [{ role, blob }], o null si lo paró.
  async function divide(r) {
    const me = D, c = me.stop = new AbortController(); me.busy = 'Separando…'; me.bad = []; draw();
    try { return await root.Studio936Separar.run(r.blob, (p, left) => { if (D === me && me.go) me.go.textContent = 'Separando ' + Math.round(p * 100) + ' %' + (left > 1 ? ' · faltan ' + Math.ceil(left) + ' min' : ''); }, c.signal); }
    catch (e) { if (!e?.gone) { console.warn('[Traer]', e); me.bad = [(e?.says || 'No pude separar este audio.') + ' Puedes traerlo completo, sin separar.']; me.split = false; } return null; } finally { me.stop = null; me.busy = null; draw(); }
  }
  async function bringHere() {
    hush(); if (!(D.split && canSplit())) return bring(); const r = sounds()[0], l = await divide(r); if (!l) return; if (l.length > 1) { const K = root.Studio936KaraokeDaw, to = K.lanes(l.map((s) => s.role)); D.rows.splice(D.rows.indexOf(r), 1, ...l.map((s, i) => ({ ...r, cut: true, touched: false, name: r.name + ' · ' + to[i].name, blob: s.blob, to: to[i].id }))); known(); draw(); } return bring();
  }
  // Los canales que esta canción no tiene todavía (una segunda guitarra) caen en el suyo de siempre.
  const known = () => { const ids = T().listInstruments().map((i) => i.id); D.rows.forEach((r) => { if (r.cut && !/^voz/.test(r.to) && !ids.includes(r.to)) { const b = r.to.replace(/\d+$/, ''); r.to = ids.includes(b) ? b : 'otro'; } }); };
  // Una canción nueva con este audio: su título, su velocidad y sus acordes. La que estaba abierta no cambia.
  const ROLE = { voz: 'voz', guitarra: 'guitarra', bajo: 'bajo', bateria: 'bateria', piano: 'piano', tecladomidi: 'teclas', saxo: 'metales', violin: 'cuerdas' };
  async function fresh() {
    hush(); const me = D, rows = sounds(), e = me.ear, one = rows.length === 1; let stems = rows.map((r) => ({ role: ROLE[r.to.replace(/\d+$/, '')] || (one ? 'mezcla' : 'otros'), name: one ? undefined : r.name, blob: r.blob }));
    if (me.split && canSplit()) { const l = await divide(rows[0]); if (!l) return; if (l.length > 1) stems = l.map((s) => ({ role: s.role, blob: s.blob })); }
    // Mientras pregunta qué hacer con la canción abierta, esta ventana se aparta: si no, tapa la pregunta.
    const back = (bad) => { me.away = false; me.busy = null; me.bad = bad ? [bad] : []; if (!me.box.isConnected) document.body.append(me.box); draw(); if (!me.box.open) me.box.showModal(); }; me.away = true; me.busy = 'Armando la canción…'; me.box.close();
    try {
      const made = await root.Studio936KaraokeDaw.open('traer_' + Date.now().toString(36), (text, p) => { if (me.away) { me.away = false; draw(); me.box.showModal(); } if (me.go) me.go.textContent = text + (p ? ' ' + Math.round(p * 100) + ' %' : ''); }, { title: rows[0].name, bpm: e?.bpm, key: e?.key || null, stems });
      if (!made) return back(); me.away = false; me.busy = null; if (me.box.open) me.box.close(); else { D = null; me.box.remove(); } T().say('Lista: «' + made.title + '» es una canción nueva, a ' + Math.round(made.bpm) + ' por minuto. La otra quedó como estaba.');
    } catch (x) { console.warn('[Traer]', x); back(x?.says || 'No pude armar la canción nueva. La que tenías abierta quedó como estaba.'); }
  }

  // ── Dónde cae ──
  const spb = () => T().songBar(D.key), on = (r) => r.to !== 'no';
  // Al quitar el silencio, todas las pistas se corren lo mismo: siguen cuadradas entre ellas.
  const skip = (kind) => { if (!D.trim) return 0; const f = D.rows.filter((r) => r.kind === kind && on(r)).map((r) => r.first); return !f.length ? 0 : kind === 'midi' ? Math.floor(Math.min(...f) / N() + 1e-6) * N() : Math.min(...f); };
  const barsOf = (r) => Math.max(0, r.kind === 'midi' ? (r.end - skip('midi')) / N() : (r.end - skip('audio')) / spb());
  const place = (bars) => spread(P().parts(), D.key, D.bar, bars);
  const nice = (n) => { const r = Math.max(1, Math.round(n)); return r + (r === 1 ? ' compás' : ' compases'); };

  // ── Dibujo ──
  function draw() {
    if (!D) return; const box = D.box, scroll = box.scrollTop, inn = el('div', 's936ta-in'), top = el('div', 's936ta-top'), x = button('✕', 'Cerrar', close); x.disabled = !!D.busy; top.append(el('h2', '', D.done ? 'Listo' : 'Traer archivo'), x); inn.append(top);
    const notes = el('div', 's936ta-notes'), note = (t, bad) => { const p = el('p', bad ? 'is-bad' : '', t); if (bad) p.setAttribute('role', 'alert'); notes.append(p); };
    if (D.done) {
      D.done.forEach((t) => note(t)); inn.append(notes); const end = el('div', 's936ta-end'); end.append(button('Deshacer', 'Quitar lo que se trajo y dejar todo como estaba', () => { D.undo(); D.box.close(); }), button('Cerrar', 'Cerrar', close, 'pri')); inn.append(end);
    } else if (!D.rows.length) {
      const drop = el('div', 's936ta-drop'); drop.append(el('p', '', 'Audio (WAV, MP3, M4A) o MIDI. Puedes escoger varias pistas a la vez.'), button(D.busy || 'Escoger archivos', 'Escoger archivos', pick, 'pri')); drop.lastChild.disabled = !!D.busy; inn.append(drop);
      D.bad.forEach((t) => note(t, true)); if (D.bad.length) inn.append(notes);
      inn.append(el('p', '', 'De GarageBand: exporta cada pista por separado, todas desde el comienzo de la canción, y tráelas juntas. Así quedan cuadradas.'));
    } else {
      const list = el('div', 's936ta-rows'); D.rows.forEach((r) => list.append(row(r))); inn.append(list, where(), ...split()); const h = heardNote(); if (h) { const p = el('p'); p.setAttribute('role', 'status'); if (other()) p.append(el('b', '', title() ? 'Este audio no parece de «' + title() + '»' : 'Este audio no va con la canción abierta')); p.append(h); notes.append(p); } say(note); D.bad.forEach((t) => note(t, true)); if (notes.childElementCount) inn.append(notes);
      const end = el('div', 's936ta-end'), n = D.rows.filter(on).length, alone = sounds().length === n && n > 0, neu = other() && alone, go = button((!D.fresh && D.busy) || (n === 1 ? 'Traer a esta canción' : 'Traer ' + n + ' pistas a esta canción'), 'Traer a la canción', () => { D.fresh = false; return bringHere(); }, neu ? '' : 'pri'), make = button((D.fresh && D.busy) || 'Hacer una canción nueva', 'Una canción nueva con este audio, su velocidad y sus acordes', () => { D.fresh = true; return fresh(); }, neu ? 'pri' : ''), more = button('Agregar otro archivo', 'Agregar otro archivo', pick); go.disabled = !!D.busy || !n; more.disabled = !!D.busy; make.disabled = !!D.busy; D.go = D.fresh ? make : go; if (D.busy) D.go.setAttribute('role', 'status'); if (D.stop) end.append(button('Parar', 'Parar y no separar', () => D.stop?.abort())); else if (!D.busy) end.append(more); if (!D.busy || !D.fresh) end.append(go); if (alone && (!D.busy || D.fresh)) end.append(make); inn.append(end);
    }
    box.replaceChildren(inn); box.scrollTop = scroll;
  }
  // Voz e instrumentos en un solo audio: se pueden sacar aparte. Si en este equipo no se puede, se dice qué falta.
  function split() {
    const l = sounds(); if (l.length !== 1 || l[0].cut || /^(voz|bateria|bajo)/.test(l[0].to) || !D.sep || !root.Studio936Separar) return []; if (!canSplit()) return other() ? [el('p', '', D.sep.allowed ? 'Si trae voz e instrumentos juntos, se pueden sacar aparte. Falta traer el motor una vez a este equipo: en la Librería, en los tres puntos de un audio, «Separar canales».' : 'Si trae voz e instrumentos juntos, se pueden sacar aparte. ' + root.Studio936Separar.says(D.sep.why))] : [];
    const w = el('div', 's936ta-where'), t = el('label'), c = el('input'); c.type = 'checkbox'; c.checked = !!D.split; c.disabled = !!D.busy; c.onchange = () => { D.split = c.checked; }; t.append(c, 'Separar la voz y los instrumentos, cada uno en su canal (tarda varios minutos)'); w.append(t); return [w];
  }
  function select(label, options, value, fn) { const s = el('select'); s.setAttribute('aria-label', label); options.forEach(([v, t]) => s.append(new Option(t, v))); s.value = value; s.disabled = !!D.busy; s.onchange = () => { fn(s.value); hush(); draw(); D.box.querySelector('select[aria-label="' + CSS.escape(label) + '"]')?.focus(); }; return s; }
  function row(r) {
    const box = el('div', 's936ta-row' + (on(r) ? '' : ' is-off')), name = el('div', 's936ta-name'), b = el('b', '', r.name); b.title = r.name; name.append(b, el('span', '', (r.kind === 'midi' ? 'MIDI · ' + r.m.notes.length + (r.m.notes.length === 1 ? ' nota' : ' notas') : 'Audio') + ' · ' + nice(r.kind === 'midi' ? r.end / N() : r.end / spb())));
    const mine = D.play && D.play.row === r, hear = button(mine ? '■' : '▶', (mine ? 'Parar ' : 'Oír ') + r.name, () => listen(r)); hear.disabled = !!D.busy || (r.kind === 'midi' && r.to === 'letra'); box.append(hear, name);
    const voices = T().lanesOfSong().filter((i) => T().laneInfo(i).voice); let n = 1; while (voices.includes(n === 1 ? 'voz' : 'voz' + n)) n++; const fresh = n === 1 ? 'voz' : 'voz' + n; if (r.to === 'voz' && !r.touched) r.to = fresh;
    const lanes = [...voices, ...(voices.includes(fresh) ? [] : [fresh]), ...T().listInstruments().map((i) => i.id).filter((i) => i !== 'voz')].map((i) => [i, T().laneInfo(i).icon + ' ' + T().laneInfo(i).label]);
    box.append(select('Canal de ' + r.name, [['no', 'No traer'], ...(r.kind === 'midi' && !r.m.drums ? [['letra', '🎼 Letra y melodía']] : []), ...lanes], r.to, (v) => { r.touched = true; r.to = v; setTimeout(() => D && hear(D)); if (r.kind === 'midi' && on(r) && v !== 'letra') r.sound = soundOf(v, r.m); }));
    if (r.kind === 'midi' && on(r) && r.to !== 'letra' && !r.m.drums) box.append(select('Sonido de ' + r.name, SOUNDS.filter(([v]) => v !== 'bateria' || r.to === 'bateria'), r.sound, (v) => { r.sound = v; }));
    return box;
  }
  function where() {
    const w = el('div', 's936ta-where'), parts = P().parts(), part = parts.find((p) => p.key === D.key); D.bar = Math.min(D.bar, part.bars - 1);
    w.append(el('span', '', 'Empieza en'), select('Parte donde empieza', parts.map((p) => [p.key, p.label]), D.key, (v) => { D.key = v; D.bar = 0; }), select('Compás donde empieza', Array.from({ length: part.bars }, (_, i) => [String(i), 'compás ' + (i + 1)]), String(D.bar), (v) => { D.bar = Number(v); }));
    if (D.rows.some((r) => on(r) && r.first > (r.kind === 'midi' ? N() - .01 : .15))) { const l = el('label'), c = el('input'); c.type = 'checkbox'; c.checked = D.trim; c.disabled = !!D.busy; c.onchange = () => { D.trim = c.checked; hush(); draw(); }; l.append(c, 'Quitar el silencio del comienzo'); w.append(l); }
    return w;
  }
  // Lo que hay que saber antes de traer.
  function say(note) {
    const rows = D.rows.filter(on); if (!rows.length) return; const parts = P().parts(), longest = Math.max(...rows.map(barsOf)), pl = place(Math.ceil(longest - .05)), last = pl[pl.length - 1], name = (k) => parts.find((p) => p.key === k).label, fits = pl.reduce((s, p) => s + p.bars, 0), song = Math.round(root.Studio936SuiteProChart?.getCurrentChartBpm?.() / (root.Studio936SuiteProChart?.practice?.rate?.() || 1));
    note('Va de ' + name(D.key) + ', compás ' + (D.bar + 1) + ', hasta ' + name(last.key) + ', compás ' + Math.ceil(last.from + last.bars - .01) + '.');
    if (longest - fits > .3) note('No cabe completo: ' + (Math.round(longest - fits) > 1 ? 'los últimos ' + nice(longest - fits) + ' quedan' : 'el último compás queda') + ' por fuera, porque la canción se acaba antes.');
    const m = rows.find((r) => r.kind === 'midi' && r.bpm && Math.abs(r.bpm - song) >= 1); if (m) note('El MIDI viene a ' + Math.round(m.bpm) + ' y tu canción va a ' + song + ': se acomoda solo a tu canción.');
    if (!D.ear && !D.hearing && rows.some((r) => r.kind === 'audio')) note('El audio conserva su velocidad. Para que caiga en los compases tiene que estar a ' + song + ', la de tu canción.');
    const odd = rows.find((r) => r.meter && r.meter[0] / r.meter[1] !== N() / 4); if (odd) note('El MIDI está en ' + odd.meter.join('/') + ' y tu canción en ' + (root.Studio936Compas?.ahora().id || '4/4') + ': los compases no van a coincidir.', true);
    const full = [...new Set(rows.map((r) => r.to))].filter((to) => pl.some((p) => (to === 'letra' ? P().getNotes(p.key).some((n) => n.bar >= p.from && n.bar < p.from + p.bars) : (T().blockParts(p.key, p.from, p.bars)[to] || []).length))).map((to) => (to === 'letra' ? 'Letra y melodía' : T().laneInfo(to).label)); if (full.length) note(full.join(' y ') + ' ya ' + (full.length > 1 ? 'tienen' : 'tiene') + ' algo en esos compases: lo que traes lo reemplaza. Se puede deshacer.', true);
    const shared = {}; rows.forEach((r) => { shared[r.to] = (shared[r.to] || 0) + 1; }); Object.entries(shared).filter(([, n]) => n > 1).forEach(([to, n]) => note((to === 'letra' ? 'Letra y melodía' : T().laneInfo(to).label) + ' recibe ' + n + ' pistas: ' + (to === 'letra' ? 'queda la nota más aguda de cada momento.' : 'quedan mezcladas en ese canal.')));
  }

  // ── Que suene ──
  // Toca las notas de una pista con un instrumento de la aplicación, sin que se oiga, y devuelve el audio. from: tiempo (en negras) que queda en el 0.
  async function render(notes, sound, from, beat, seconds) {
    const rate = ctx().sampleRate, off = new OfflineAudioContext(1, Math.max(1, Math.ceil(seconds * rate)), rate), out = off.createGain(); out.connect(off.destination); off.resume = () => Promise.resolve(); // hay motores que lo «despiertan» antes de tocar
    if (sound === 'bateria') { try { await root.Studio936Bateria.loadKit(ctx(), 'studio'); } catch (_) { throw new Error('sonido'); } } else if (!await root.Studio936SampleEngine.load(ctx(), sound)) throw new Error('sonido');
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i], at = (n.at - from) * beat; if (at < -.001 || at >= seconds) continue; if (i % 400 === 399) await wait(0);
      if (sound === 'bateria') root.Studio936Bateria.hit(off, out, DRUM[n.midi] || 'shaker', { vel: n.vel, when: Math.max(0, at), kit: 'studio', roomOut: out });
      else root.Studio936SampleEngine.playSampledNote(off, out, sound, n.midi, Math.max(.06, n.dur * beat), .1 + n.vel * .65, Math.max(0, at));
    }
    const b = await off.startRendering(), x = b.getChannelData(0); let top = 0; for (let i = 0; i < x.length; i++) top = Math.max(top, Math.abs(x[i])); if (top > .0001) for (let i = 0, k = .7 / top; i < x.length; i++) x[i] *= k; return b;
  }
  function hush() { const p = D && D.play; if (!p) return; D.play = null; p.off = true; clearTimeout(p.timer); try { p.src?.stop(); } catch (_) {} if (p.audio) { p.audio.pause(); URL.revokeObjectURL(p.audio.src); } }
  async function listen(r) {
    const was = D.play && D.play.row === r; hush(); if (was) { draw(); return; } const p = D.play = { row: r }, me = D, end = () => { if (D === me && me.play === p) { hush(); draw(); } }; ctx().resume(); draw();
    try {
      if (r.kind === 'audio') { const a = p.audio = new Audio(URL.createObjectURL(r.blob)); a.currentTime = Math.max(0, r.first - .2); a.onended = end; await a.play(); return; }
      const beat = spb() / N(), from = Math.floor(r.first / N()) * N(), b = await render(r.m.notes, r.sound, from, beat, Math.min(32, r.end - from + 2) * beat); if (p.off) return;
      const s = p.src = ctx().createBufferSource(); s.buffer = b; s.connect(root.__studio936MasterBus || ctx().destination); s.onended = end; s.start();
    } catch (_) { if (p.off || D !== me) return; end(); me.bad = ['No pude hacer sonar «' + r.name + '». ' + (r.kind === 'midi' ? 'Ese sonido necesita internet; prueba con otro.' : '')]; draw(); }
  }

  // ── Traerlo a la canción ──
  async function bring() {
    hush(); const me = D, rows = me.rows.filter(on), bar = spb(), beat = bar / N(), sk = { midi: skip('midi'), audio: skip('audio') }, by = new Map(); rows.forEach((r) => by.set(r.to, (by.get(r.to) || []).concat(r)));
    const step = async (t) => { me.busy = t; if (me.go) me.go.textContent = t; await wait(20); }; me.busy = 'Trayendo…'; me.bad = []; draw();
    const job = T().beginImport(), before = {}, done = []; let n = 0, fail = '';
    try {
      for (const [to, group] of by) {
        const label = to === 'letra' ? 'Letra y melodía' : T().laneInfo(to).label; await step('Trayendo ' + label + ' (' + ++n + ' de ' + by.size + ')…');
        const real = Math.max(...group.map((r) => barsOf(r) + (r.kind === 'midi' && to !== 'letra' ? 2 / bar : 0))), pl = place(real), bars = pl.reduce((s, p) => s + p.bars, 0);
        if (to === 'letra') {
          const q = melody(group.flatMap((r) => r.m.notes).filter((x) => x.at >= sk.midi - 1e-6).map((x) => ({ at: x.at - sk.midi, dur: x.dur, midi: x.midi })), Math.ceil(bars) * N(), root.Studio936Teclado.quantize); let count = 0;
          pl.forEach((p) => {
            const to2 = p.from + Math.ceil(p.bars - 1e-6), old = P().getNotes(p.key); let list = old.filter((x) => x.bar < p.from || x.bar >= to2); before[p.key] = old;
            q.filter((x) => x.at >= p.at * N() - 1e-6 && x.at < (p.at + to2 - p.from) * N() - 1e-6).forEach((x) => { list = root.Studio936Teclado.place(list, p.from * N() + x.at - p.at * N(), x.dur, x.midi).list; count++; }); P().setNotes(p.key, list);
          });
          done.push('Letra y melodía: ' + count + ' notas escritas. Para ponerles la letra, ábrela con el piano y usa «Poner la letra a estas notas».'); continue;
        }
        // Una sola mezcla por canal, del largo que cabe en la canción.
        const rate = ctx().sampleRate, len = Math.max(1, Math.round(bars * bar * rate)); let mix = null;
        for (const r of group) {
          const b = r.kind === 'midi' ? await render(r.m.notes, r.sound, sk.midi, beat, bars * bar) : await decode(r.blob), at = r.kind === 'midi' ? 0 : Math.round(sk.audio * rate), ch = b.numberOfChannels > 1 ? 2 : 1;
          if (!mix || mix.numberOfChannels < ch) { const w = ctx().createBuffer(ch, len, rate); if (mix) for (let c = 0; c < ch; c++) w.copyToChannel(mix.getChannelData(0), c); mix = w; }
          for (let c = 0; c < mix.numberOfChannels; c++) { const x = b.getChannelData(Math.min(c, b.numberOfChannels - 1)), y = mix.getChannelData(c); for (let i = 0, z = Math.min(len, x.length - at); i < z; i++) y[i] += x[i + at]; } await wait(0);
        }
        let top = 0; for (let c = 0; c < mix.numberOfChannels; c++) { const x = mix.getChannelData(c); for (let i = 0; i < len; i++) top = Math.max(top, Math.abs(x[i])); } if (group.length > 1 && top > .98) for (let c = 0; c < mix.numberOfChannels; c++) { const x = mix.getChannelData(c); for (let i = 0; i < len; i++) x[i] *= .98 / top; }
        for (const p of pl) await job.add(to, p, mix, p.at * bar, group.map((r) => r.name).join(' + '));
        done.push(label + ': ' + group.map((r) => r.name).join(' + ') + '.');
      }
    } catch (e) { console.warn('[Traer]', e); fail = e && e.message === 'sonido' ? 'No cargó uno de los sonidos: necesita internet. Escoge otro sonido y prueba otra vez.' : 'No se pudo guardar. Puede que falte espacio en este equipo.'; }
    const notes = () => Object.entries(before).forEach(([k, l]) => P().setNotes(k, l)), sound = job.end(); me.busy = null;
    if (fail) { if (sound) T().undoTracks(); notes(); me.bad = [fail + ' No cambié nada.']; } else { done.push('Guarda la canción para que quede con ella.'); me.done = done; me.undo = () => { if (sound) T().undoTracks(); notes(); }; }
    draw(); if (!fail) { let at = me.bar; P().parts().some((p) => p.key === me.key || ((at += p.bars), false)); setTimeout(() => root.dispatchEvent(new CustomEvent('studio936:line-to', { detail: { bars: at } })), 400); } // la vista va a donde entró
  }

  root.Studio936Traer = { open };
})(typeof window !== 'undefined' ? window : globalThis);
