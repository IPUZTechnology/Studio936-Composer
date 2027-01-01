// Studio 936 — Pentagrama (notación tradicional) por sección, integrado a Vista Continua.
//
// Owner: Val trajo un prototipo aparte ("Studio936 DAW - Master Edition") con un
// pentagrama real dibujado en canvas (clave de sol, plicas, corcheas con corchete,
// líneas adicionales, barras de repetición), un algoritmo matemático de Auto-Acordes,
// y un "Oído IA" que transcribe voz/guitarra grabada a notas+acordes+secciones vía
// Gemini. Pidió mantener EXACTAMENTE ese diseño visual, pero puesto DEBAJO de Chart
// y de la letra/karaoke en Vista Continua, y HORIZONTAL a lo largo del tiempo real de
// la canción (el prototipo original lo dibujaba en sistemas verticales, como una
// partitura impresa) -- no como una página aparte con su propio estado, sino leyendo
// y escribiendo la sección REAL de la canción (misma instanceKey que ya usa
// track-recorder.js para Voz, para que "Coro"/"Coro BIS" no compartan pentagrama sin
// querer).
//
// PASO 1: el dibujo del pentagrama + poner notas a mano con clic, igual que el
// prototipo. PASO 2 (Auto-Acordes) y PASO 3 (Oído IA) están más abajo en este
// mismo archivo, sobre esta misma base de datos.
(function () {
  'use strict';

  const PENTAGRAM_KEY = 's936_section_pentagram_v1';
  // Owner: BUG DE RAÍZ encontrado al verificar Auto-Acordes -- escribir
  // acordes solo en project.sections (vía el bridge) no bastaba, porque el
  // Chart (readStructureDraftSnapshot, mismo archivo que ya arregló el
  // Cambio 422) usa SIEMPRE el borrador de Estructura como fuente
  // PRIMARIA de acordes en cuanto existe (draft.clones[sección].items) --
  // project.sections queda como último recurso. Sin escribir acá también,
  // "Auto-Acordes" guardaba bien pero no se veía en pantalla. Se escribe
  // en los dos lugares para que se vea siempre, exista o no un borrador.
  const STRUCTURE_DRAFT_KEY = 's936_suitepro_structure_v4';
  const PX_PER_BAR = 320; // mismo ancho por compás que ya usa toda Vista Continua
  // Owner: mismo padding-right que .s936-ch-cont-block deja después de
  // cada sección en Vista Continua (Chart no lo nota por su fondo oscuro
  // parejo, pero el pentagrama sí lo mostraba como un corte real en sus
  // líneas) -- se extiende el canvas de cada sección esa misma distancia
  // para que las líneas del pentagrama sigan "pegadas" de una sección a
  // la siguiente.
  const BLOCK_TRAILING_GAP_PX = 10;
  const LINE_GAP = 8;
  const TOP_PAD = 30;
  // Lo que cabe en el pentagrama, contado en pasos desde el Do 4 (60): del Do 3 al Do 6 al dibujar con clic.
  const LOW_STEP = -7, HIGH_STEP = 14, VOZ_ROW_HEIGHT = 120;

  function readStore() {
    try { return JSON.parse(localStorage.getItem(PENTAGRAM_KEY) || '{}'); } catch (_) { return {}; }
  }
  function writeStore(store) {
    try { localStorage.setItem(PENTAGRAM_KEY, JSON.stringify(store)); } catch (_) {}
  }
  function getNotes(sectionKey) {
    const store = readStore();
    return (store[sectionKey] && Array.isArray(store[sectionKey].notes)) ? store[sectionKey].notes : [];
  }
  function setNotes(sectionKey, notes) {
    const store = readStore();
    store[sectionKey] = Object.assign({}, store[sectionKey], { notes, updatedAt: Date.now() });
    writeStore(store);
    try { window.dispatchEvent(new CustomEvent('studio936:guide-changed', { detail: { key: sectionKey } })); } catch (_) {}
  }

  const tiempos = () => window.Studio936Compas?.n?.() || 4; // negras por compás: cuatro, o tres en el bambuco y el pasillo
  let selectedDuration = 1; // negra, igual que el prototipo (empieza en ♩)

  // Pasos desde el Do 4, que va en la rayita debajo del pentagrama en clave de sol.
  // Las teclas negras van en la línea de su tecla blanca de abajo, con su ♯.
  const STEP_OF_PC = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], PC_OF_STEP = [0, 2, 4, 5, 7, 9, 11];
  function isSharp(midi) { return [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12); }
  function getMidiYOffset(midi) {
    const m = Math.round(midi);
    return 7 * (Math.floor(m / 12) - 5) + STEP_OF_PC[((m % 12) + 12) % 12];
  }
  function midiFromStep(step) { return 60 + 12 * Math.floor(step / 7) + PC_OF_STEP[((step % 7) + 7) % 7]; }

  // Owner: mismo motor matemático de Auto-Acordes del prototipo (analiza qué notas
  // hay en un compás, pesa cada clase de tono por su duración, y arma el símbolo del
  // acorde según qué intervalos detecta contra la raíz). Se deja acá, listo para el
  // próximo commit que lo conecte al acorde real del Chart.
  function calculateChordForNotes(notes) {
    if (!notes || !notes.length) return '';
    const rootNames = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    const pitchWeights = {};
    notes.forEach(n => { const pc = n.midi % 12; pitchWeights[pc] = (pitchWeights[pc] || 0) + n.duration; });
    let rootPc = -1, maxWeight = -1;
    for (const pc in pitchWeights) { if (pitchWeights[pc] > maxWeight) { maxWeight = pitchWeights[pc]; rootPc = parseInt(pc); } }
    if (rootPc === -1) return '';
    const rootName = rootNames[rootPc];
    const hasInterval = (semi) => !!pitchWeights[(rootPc + semi) % 12];
    const min3 = hasInterval(3), maj3 = hasInterval(4), dim5 = hasInterval(6), min7 = hasInterval(10);
    const sus4 = hasInterval(5) && !min3 && !maj3, sus2 = hasInterval(2) && !min3 && !maj3;
    if (sus4) return rootName + 'sus4';
    if (sus2) return rootName + 'sus2';
    if (min3 && dim5) return rootName + 'dim';
    if (min3) return rootName + (min7 ? 'm7' : 'm');
    if (maj3) return rootName + (min7 ? '7' : 'maj7');
    return rootName + 'maj7';
  }

  // Owner: paso 2/3 -- toma las notas ya puestas a mano en el pentagrama de
  // ESTA sección (una repetición concreta, ej. "Coro BIS"), las agrupa por
  // compás, corre calculateChordForNotes() en cada uno, y arma la secuencia
  // de acordes final: un compás sin notas sostiene el acorde del compás
  // anterior (silencio = sigue sonando lo mismo), y compases consecutivos
  // con el mismo acorde se funden en una sola entrada más larga (igual que
  // ya hace el Chart con `bars` en cada acorde real).
  function computeChordsForSection(sectionKey, totalBars) {
    const notes = getNotes(sectionKey);
    if (!notes.length) return null;
    const midiToNote = (window.Studio936MusicTheory || {}).midiToNote || (m => 'C4');
    const perBar = [];
    for (let bar = 0; bar < totalBars; bar++) {
      const barNotes = notes.filter(n => n.bar === bar);
      perBar.push({ name: calculateChordForNotes(barNotes), barNotes });
    }
    let lastName = '';
    perBar.forEach(b => { if (b.name) lastName = b.name; else b.name = lastName || 'C'; });
    const chords = [];
    perBar.forEach(b => {
      const prev = chords[chords.length - 1];
      if (prev && prev.name === b.name) { prev.bars += 1; return; }
      const midis = b.barNotes.map(n => n.midi).sort((x, y) => x - y);
      const bass = midis.length ? midiToNote(midis[0]) : '';
      const notesStr = midis.length ? midis.map(midiToNote).join(' ') : '';
      chords.push({ name: b.name, bass, notes: notesStr, bars: 1 });
    });
    return chords;
  }

  // Owner: "acá se define la estructura de la canción... pero no debe
  // cambiar la lógica para verlo lineal" (Val) -- estas funciones leen y
  // escriben EXACTAMENTE el mismo `draft.parts` que ya usa Vista Continua
  // (readStructureDraftSnapshot en el Chart) para dibujarse lineal, con el
  // mismo instanceKey (computeInstanceKeyForPart == computeSectionInstanceKey
  // del Chart). El editor grande solo AGREGA/QUITA/REORDENA entradas de esa
  // misma lista -- el Chart la vuelve a leer tal cual, sin tocar cómo la
  // dibuja.
  // Las partes de la canción con su llave. Una canción que nunca pasó por Estructura las toma de lo que muestra el Chart.
  function songParts() {
    const parts = readStructureParts(); if (parts.length) return parts.map((p, i) => ({ key: computeInstanceKeyForPart(parts, i), label: p.label || labelForType(p.section), bars: Math.max(1, Number(p.bars) || 4) }));
    return (window.Studio936SuiteProChart?.getSongSectionBoundaries?.() || []).map((b) => ({ key: b.instanceKey || b.section, label: b.label || labelForType(b.section), bars: b.bars || 4 }));
  }
  function readStructureParts() {
    try {
      const raw = JSON.parse(localStorage.getItem(STRUCTURE_DRAFT_KEY) || '{}');
      return (raw.draft && Array.isArray(raw.draft.parts)) ? raw.draft.parts : [];
    } catch (_) { return []; }
  }
  function writeStructureParts(parts) {
    try {
      const raw = JSON.parse(localStorage.getItem(STRUCTURE_DRAFT_KEY) || '{}');
      raw.draft = raw.draft && typeof raw.draft === 'object' ? raw.draft : {};
      raw.draft.parts = parts;
      localStorage.setItem(STRUCTURE_DRAFT_KEY, JSON.stringify(raw));
    } catch (_) {}
  }
  function computeInstanceKeyForPart(parts, idx) {
    const type = (parts[idx] && parts[idx].section) || '';
    let occ = 0;
    for (let i = 0; i < idx; i++) { if (parts[i] && parts[i].section === type) occ++; }
    return occ === 0 ? type : (type + '__occ' + occ);
  }
  const SECTION_TYPE_LABELS = {
    intro: 'Intro', verse: 'Verso', verse1: 'Verso 1', verse2: 'Verso 2', verse3: 'Verso 3', verse4: 'Verso 4',
    prechorus: 'Pre-coro', chorus: 'Coro', bridge: 'Puente', interlude: 'Interludio', solo: 'Solo', outro: 'Outro'
  };
  function labelForType(type) {
    return SECTION_TYPE_LABELS[type] || String(type || 'Sección').replace(/[-_]+/g, ' ').replace(/\b\w/g, (x) => x.toUpperCase());
  }

  let _ownAudioCtx = null;
  function getAudioCtx() {
    const ctx = window.__studio936AudioCtx || _ownAudioCtx || (_ownAudioCtx = new (window.AudioContext || window.webkitAudioContext)());
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  // when: momento exacto en el reloj de audio; sin él, suena de una vez.
  function playPreviewNote(midi, durationSec, when) {
    try {
      const ctx = getAudioCtx();
      const osc1 = ctx.createOscillator(), osc2 = ctx.createOscillator();
      const gain = ctx.createGain(), filter = ctx.createBiquadFilter();
      osc1.type = 'sine'; osc2.type = 'triangle';
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      osc1.frequency.value = freq; osc2.frequency.value = freq * 1.003;
      filter.type = 'lowpass'; filter.frequency.value = 1400;
      osc1.connect(filter); osc2.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      const now = Math.max(ctx.currentTime, when || 0);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(durationSec, 0.3));
      osc1.start(now); osc2.start(now);
      osc1.stop(now + Math.max(durationSec, 0.3)); osc2.stop(now + Math.max(durationSec, 0.3));
      return { stop() { try { gain.disconnect(); osc1.stop(); osc2.stop(); } catch (_) {} } };
    } catch (_) { return null; }
  }

  // Suena con el instrumento de la Melodía guía (o el que se pida); si no se puede, con el tono simple.
  function playNote(midi, durationSec, when, opts) {
    const o = opts || {}, B = window.Studio936AppBridge, inst = o.inst || window.Studio936TrackRecorder?.guideInstrument?.();
    try { getAudioCtx(); if (B?.playNoteTo && inst) return B.playNoteTo(null, inst, midi, durationSec, when || 0, o.volume || 0.7); } catch (_) {}
    return playPreviewNote(midi, durationSec, when);
  }

  function installStyles() {
    if (document.getElementById('s936pg-styles')) return;
    const style = document.createElement('style');
    style.id = 's936pg-styles';
    style.textContent = `
      .s936pg-lanerow{display:flex;gap:3px;}
      .s936pg-labelspacer{width:248px;flex-shrink:0;box-sizing:border-box;background:#121212;border-radius:5px;display:flex;align-items:center;gap:10px;padding:0 10px 0 8px;position:relative;z-index:7;}
      .s936-cols-min .s936pg-labelspacer{width:56px;padding:0 4px;} .s936-cols-min .s936pg-lane-col{display:none;} .s936-cols-min .s936pg-lane-icon{width:40px;height:40px;border-radius:10px;}
      .s936pg-lane-icon{display:flex;align-items:center;justify-content:center;width:58px;height:58px;flex-shrink:0;border-radius:14px;background:transparent;border:1px solid rgba(94,234,212,.6);overflow:hidden;cursor:pointer;padding:0;}
      .s936pg-lane-icon:hover{background:rgba(94,234,212,.22);}
      .s936pg-lane-col{display:flex;flex-direction:column;justify-content:center;gap:5px;flex:1;min-width:0;}
      .s936pg-lane-top{display:flex;align-items:center;gap:6px;width:163px;min-width:0;}
      .s936pg-lane-name{white-space:nowrap;font-size:.78rem;font-weight:700;color:#5eead4;}
      .s936pg-wrap{position:relative;background:#0a0b10;border-top:1px solid rgba(255,255,255,.06);}
      .s936pg-canvas{display:block;height:120px;cursor:crosshair;}
      .s936pg-toolbar{display:flex;align-items:center;gap:2px;flex:0 0 auto;height:40px;padding:0 5px 0 0;border-radius:10px;overflow:hidden;background:rgba(0,255,204,.08);box-shadow:inset 0 -3px 0 rgba(0,255,204,.55);}
      .s936pg-figname{display:flex;flex-direction:column;justify-content:center;gap:3px;width:112px;padding:0 0 3px 12px;color:#c9fff3;white-space:nowrap;}
      .s936pg-figname b{font:650 13px/1 Inter,system-ui,sans-serif;} .s936pg-figname small{font:500 10.5px/1 Inter,system-ui,sans-serif;opacity:.72;}
      .s936pg-figbtn{display:flex;align-items:center;justify-content:center;width:34px;height:32px;margin-bottom:3px;padding:0;background:none;border:none;color:#cfe0dc;border-radius:7px;cursor:pointer;}
      .s936pg-figbtn svg{width:24px;height:27px;pointer-events:none;}
      .s936pg-figbtn:hover{background:rgba(255,255,255,.1);color:#fff;}
      .s936pg-figbtn.is-active{background:#00ffcc;color:#04211b;}
      .s936pg-figbtn:focus-visible{outline:2px solid #fff;outline-offset:-2px;}
      .s936pg-figbtn:disabled{opacity:.3;cursor:default;background:none;}
      .s936pg-figsep{width:1px;height:20px;margin:0 3px 3px;background:rgba(255,255,255,.18);}
      .s936pg-big-card .s936pg-figbtn{width:28px;height:28px;margin:0;} .s936pg-big-card .s936pg-figbtn svg{width:20px;height:23px;}
      @media(max-width:1250px){.s936pg-figname{display:none;} .s936pg-toolbar{padding:0 5px;}}
      .s936pg-autochords{position:absolute;top:2px;left:2px;z-index:2;background:rgba(37,99,235,.85);color:#fff;border:none;border-radius:5px;font-size:10px;font-weight:700;letter-spacing:.02em;padding:2px 7px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.35);}
      .s936pg-autochords:hover{background:#2563eb;}
      .s936pg-autochords.is-busy{opacity:.6;pointer-events:none;}
      .s936pg-bigeditor{position:absolute;top:2px;right:2px;z-index:2;background:rgba(255,255,255,.1);color:#e5e7eb;border:1px solid rgba(255,255,255,.18);border-radius:5px;font-size:12px;line-height:1;padding:3px 6px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.35);}
      .s936pg-bigeditor:hover{background:rgba(255,255,255,.2);}
      .s936pg-big-backdrop{position:fixed;inset:0;z-index:9990;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);}
      .s936pg-big-card{background:#0f111a;border:1px solid rgba(255,255,255,.15);border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.85);width:min(96vw,1320px);height:min(90vh,860px);display:flex;flex-direction:column;overflow:hidden;margin:0;}
      /* Owner: "debe salir posicionada como al inicio de los canales...
         no debe tapar el control de los botones de los canales... pero
         debe reemplazar toda la ventana de los canales, pegada hasta el
         último lado" (Val) -- cuando la ventana de canales está visible en
         pantalla, el Editor se ancla ahí (ver applyDockPosition), en vez
         de flotar centrado tapando toda la app; el fondo se vuelve
         transparente para no oscurecer la columna de control de canales
         que queda fuera del Editor. */
      .s936pg-big-backdrop.is-docked{background:transparent;align-items:stretch;justify-content:stretch;}
      .s936pg-big-backdrop.is-docked .s936pg-big-card{border-radius:10px;box-shadow:0 12px 40px rgba(0,0,0,.6);}
      .s936pg-big-head{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.1);background:#14151f;flex-shrink:0;}
      .s936pg-big-meta{display:flex;align-items:center;gap:8px;padding:10px 16px;border-bottom:1px solid rgba(255,255,255,.08);background:#14151f;flex-wrap:wrap;flex-shrink:0;}
      .s936pg-meta-field{display:flex;align-items:center;gap:6px;background:rgba(0,0,0,.4);border:1px solid rgba(255,255,255,.14);border-radius:6px;padding:6px 10px;}
      .s936pg-meta-field input{background:transparent;border:none;color:#e5e7eb;font-size:12px;font-weight:600;outline:none;}
      .s936pg-meta-field input::placeholder{color:rgba(255,255,255,.35);}
      .s936pg-meta-field span{font-size:9px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;opacity:.7;}
      .s936pg-meta-title input{width:200px;}
      .s936pg-meta-author input{width:140px;}
      .s936pg-meta-bpm-input{width:40px;font-weight:800;}
      body:has(.s936pg-big-backdrop) .s936pg-toolbar{display:none;} /* el editor ya trae las suyas */
      .s936pg-big-filter{display:flex;padding:6px 14px;min-width:0;flex-shrink:0;}
      .s936pg-big-title{color:#fff;font-weight:700;font-size:14px;}
      .s936pg-big-sub{color:#9ca3af;font-size:10px;margin-top:2px;}
      .s936pg-big-close{background:rgba(255,255,255,.08);color:#c5c6c7;border:none;border-radius:7px;width:28px;height:28px;font-size:14px;cursor:pointer;}
      .s936pg-big-close:hover{background:rgba(255,255,255,.18);}
      .s936pg-big-hint{color:#7fa8a0;font-size:10px;}
      /* Owner: "el Editor... debe dejarlo idéntico... mismo diseño mismo
         botones, ya está hecho" (Val) -- layout de 2 columnas + panel de
         acciones, calcado del prototipo "Studio936 DAW - Master Edition"
         (actionPanel 2x2 + aside "LETRA Y COMPASES" + main con el
         pentagrama), no una reinvención. */
      .s936pg-big-actions{display:grid;grid-template-columns:1fr 1fr;gap:6px;flex-shrink:0;}
      .s936pg-actbtn{border-radius:6px;font-size:9px;font-weight:700;padding:6px 6px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px;border:1px solid transparent;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .s936pg-actbtn:hover{filter:brightness(1.2);}
      .s936pg-actbtn.rec{background:rgba(16,185,129,.18);color:#34d399;border-color:rgba(16,185,129,.45);}
      .s936pg-actbtn.rec.is-recording{background:#dc2626;color:#fff;border-color:#ef4444;animation:s936pg-pulse 1.1s infinite;}
      .s936pg-actbtn.upload{background:rgba(168,85,247,.12);color:#c084fc;border-color:rgba(168,85,247,.4);}
      .s936pg-actbtn.chords{background:rgba(37,99,235,.15);color:#60a5fa;border-color:rgba(37,99,235,.45);}
      .s936pg-actbtn.vibe{background:rgba(99,102,241,.12);color:#a5b4fc;border-color:rgba(99,102,241,.4);}
      .s936pg-big-columns{display:flex;gap:10px;flex:1;min-height:0;padding:0 16px 16px;}
      .s936pg-big-leftcol{width:300px;flex-shrink:0;display:flex;flex-direction:column;gap:8px;min-height:0;}
      .s936pg-big-lyricspanel{flex:1;min-height:0;display:flex;flex-direction:column;border:1px solid rgba(255,255,255,.08);border-radius:10px;background:#0a0b10;overflow:hidden;}
      .s936pg-big-panelhead{padding:9px 12px;border-bottom:1px solid rgba(255,255,255,.08);background:#14151f;font-size:9px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.8;}
      .s936pg-big-lyriclist{flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:6px;}
      .s936pg-lyricrow{display:flex;align-items:center;gap:8px;}
      .s936pg-lyricrow-label{font-size:9px;width:24px;flex-shrink:0;text-align:right;opacity:.6;font-weight:700;}
      .s936pg-lyricrow-grid{flex:1;display:grid;grid-template-columns:repeat(var(--tiempos,4),1fr);gap:4px;min-width:0;}
      .s936pg-lyric-input{width:100%;box-sizing:border-box;text-align:center;border-radius:4px;font-size:10px;padding:5px 2px;background:rgba(0,0,0,.4);border:1px solid rgba(255,255,255,.12);color:#c5c6c7;}
      .s936pg-lyric-input::placeholder{color:rgba(255,255,255,.25);}
      .s936pg-lyric-input.has-syllable{font-weight:700;border-color:rgba(59,130,246,.45);background:rgba(59,130,246,.12);color:#93c5fd;}
      /* Owner: una tarjeta por sección real (LETRA Y COMPASES muestra TODA
         la canción, no solo la sección abierta -- "no hay sección" era
         justamente esto lo que faltaba). */
      .s936pg-secblock{border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:6px;background:rgba(255,255,255,.02);}
      .s936pg-secblock.is-selected{border-color:rgba(94,234,212,.5);background:rgba(94,234,212,.05);}
      .s936pg-sec-header{display:flex;align-items:center;gap:5px;margin-bottom:6px;flex-wrap:wrap;}
      .s936pg-sec-moves{display:flex;flex-direction:column;gap:0;}
      .s936pg-sec-moves button{background:none;border:none;color:#7f8a8a;font-size:8px;cursor:pointer;line-height:1;padding:1px;}
      .s936pg-sec-moves button:disabled{opacity:.25;cursor:default;}
      .s936pg-sec-namewrap{display:flex;align-items:center;gap:2px;flex:1;min-width:0;color:#c084fc;font-weight:700;font-size:10px;letter-spacing:.04em;text-transform:uppercase;}
      .s936pg-sec-name{background:transparent;border:none;border-bottom:1px dashed transparent;color:#c084fc;font-weight:700;font-size:10px;letter-spacing:.04em;text-transform:uppercase;width:84px;min-width:0;padding:2px 0;}
      .s936pg-sec-name:hover,.s936pg-sec-name:focus{border-bottom-color:rgba(192,132,252,.5);outline:none;}
      .s936pg-sec-view,.s936pg-sec-dup{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#c5c6c7;border-radius:4px;font-size:9px;font-weight:700;padding:3px 6px;cursor:pointer;white-space:nowrap;}
      .s936pg-sec-view:hover,.s936pg-sec-dup:hover{background:rgba(255,255,255,.14);}
      .s936pg-sec-bars{background:rgba(0,0,0,.4);border:1px solid rgba(255,255,255,.12);color:#c5c6c7;border-radius:4px;font-size:9px;padding:3px;}
      .s936pg-sec-del{background:none;border:none;color:rgba(239,68,68,.7);cursor:pointer;font-size:11px;padding:2px;}
      .s936pg-sec-del:hover{color:#ef4444;}
      .s936pg-sec-lyricgrid{padding-left:8px;border-left:1px solid rgba(255,255,255,.08);display:flex;flex-direction:column;gap:4px;}
      .s936pg-sec-empty{color:#7f8a8a;font-size:10px;text-align:center;padding:20px 10px;}
      .s936pg-add-section{margin:8px 10px 10px;padding:8px;border-radius:999px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);color:#c5c6c7;font-size:10px;font-weight:700;cursor:pointer;}
      .s936pg-add-section:hover{background:rgba(255,255,255,.12);}
      .s936pg-addsec-card{max-width:300px;text-align:left;}
      .s936pg-big-scorepanel{flex:1;display:flex;flex-direction:column;min-width:0;border:1px solid rgba(255,255,255,.08);border-radius:10px;overflow:hidden;background:#0a0b10;}
      .s936pg-big-scorehead{display:flex;align-items:center;gap:10px;padding:9px 14px;border-bottom:1px solid rgba(255,255,255,.08);background:#14151f;flex-wrap:wrap;flex-shrink:0;}
      .s936pg-big-scoretitle{font-size:9px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;display:flex;align-items:center;gap:6px;white-space:nowrap;}
      .s936pg-big-scoretitle small{font-weight:400;text-transform:none;opacity:.6;letter-spacing:0;}
      .s936pg-big-playbtn{background:rgba(16,185,129,.18);color:#34d399;border:1px solid rgba(16,185,129,.4);border-radius:6px;padding:5px 12px;font-size:10px;font-weight:700;cursor:pointer;white-space:nowrap;}
      .s936pg-big-inst{background:#0b0f10;color:#e8f4f2;border:1px solid rgba(16,185,129,.4);border-radius:6px;padding:5px 8px;font-size:13px;min-height:32px;white-space:nowrap;cursor:pointer;}
      body.s936tk-open .s936pg-big-scorepanel{padding-bottom:var(--s936tk-h,0);}
      .s936pg-big-playbtn.is-playing{background:#dc2626;color:#fff;border-color:#ef4444;}
      .s936pg-big-iconbtn{width:26px;height:26px;border-radius:6px;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.06);color:#c5c6c7;font-size:11px;cursor:pointer;flex-shrink:0;}
      .s936pg-big-iconbtn:hover{background:rgba(255,255,255,.16);}
      .s936pg-big-figures{display:flex;align-items:center;gap:1px;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.1);border-radius:6px;padding:2px 4px;}
      .s936pg-big-scorebody{flex:1;overflow-x:hidden;overflow-y:auto;padding:16px;}
      /* Owner: "tal como está ahí abajo" (Val) -- la hoja del compositor
         dibuja TODAS las secciones apiladas, cada una como su propio
         sistema (clave propia, "[ Nombre ]" arriba), igual que el
         prototipo -- no una sección aislada a la vez. */
      .s936pg-score-system{margin-bottom:22px;}
      .s936pg-score-seclabel{color:#c084fc;font-weight:700;font-size:11px;letter-spacing:.04em;text-transform:uppercase;margin-bottom:6px;}
      .s936pg-oido{display:flex;align-items:center;gap:6px;min-width:0;}
      .s936pg-undobar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;margin-bottom:8px;border:1px solid rgba(94,234,212,.35);border-radius:8px;color:#e2e8f0;font-size:11px;}
      .s936pg-undobar span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .s936pg-undo{border:0;border-radius:6px;padding:5px 9px;background:#0f766e;color:#fff;font-weight:700;font-size:11px;cursor:pointer;}
      @keyframes s936pg-pulse{0%,100%{box-shadow:0 0 0 0 rgba(239,68,68,.55)}50%{box-shadow:0 0 0 6px rgba(239,68,68,0)}}
      .s936pg-modal-backdrop{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.35);}
      .s936pg-modal-card{background:#14151f;border:1px solid rgba(255,255,255,.15);border-radius:12px;padding:22px;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.8);max-width:360px;}
      .s936pg-modal-icon{width:48px;height:48px;border-radius:999px;display:flex;align-items:center;justify-content:center;margin:0 auto 12px;font-size:20px;}
      .s936pg-modal-icon.brain{background:rgba(168,85,247,.2);color:#c084fc;animation:s936pg-spin 1.4s linear infinite;}
      .s936pg-modal-icon.warn{background:rgba(245,158,11,.2);color:#fbbf24;}
      .s936pg-modal-icon.info{background:rgba(99,102,241,.18);color:#a5b4fc;}
      @keyframes s936pg-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
      .s936pg-modal-title{color:#fff;font-weight:700;font-size:13px;margin-bottom:6px;}
      .s936pg-modal-body{color:#9ca3af;font-size:11px;margin-bottom:0;}
      .s936pg-modal-btn{margin-top:14px;padding:8px 16px;font-size:11px;font-weight:700;border:none;border-radius:7px;background:#2563eb;color:#fff;cursor:pointer;}
      .s936pg-key-field{text-align:left;margin-top:12px;}
      .s936pg-key-field label{display:block;font-size:10px;color:#9ca3af;margin-bottom:4px;}
      .s936pg-key-field input{width:100%;box-sizing:border-box;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.15);border-radius:6px;padding:8px;color:#e5e7eb;font-size:11px;}
      .s936pg-key-actions{display:flex;gap:8px;margin-top:14px;justify-content:flex-end;}
      .s936pg-key-actions button{padding:7px 14px;font-size:11px;font-weight:700;border-radius:7px;border:none;cursor:pointer;}
      .s936pg-key-cancel{background:rgba(255,255,255,.08);color:#c5c6c7;}
      .s936pg-key-save{background:#2563eb;color:#fff;}
    `;
    document.head.appendChild(style);
  }

  // Owner: "panel de edición grande" (Val) necesita el mismo pentagrama pero
  // más grande/legible para trabajar con precisión -- en vez de duplicar el
  // dibujo, todas las funciones de acá reciben un `geo` con un factor de
  // escala. La fila normal (inline, en Vista Continua) usa escala 1 (los
  // mismos números de siempre); el editor grande usa una escala mayor.
  function makeGeo(scale) {
    scale = scale || 1;
    return {
      scale,
      pxPerBar: PX_PER_BAR * scale,
      lineGap: LINE_GAP * scale,
      topPad: TOP_PAD * scale
    };
  }
  const DEFAULT_GEO = makeGeo(1);
  // Clave de sol de Bravura (Steinberg, licencia SIL OFL 1.1): igual en todos los equipos. 360 = un espacio del pentagrama; el 0 va en la línea de sol.
  let _clef = null;
  const CLEF = 'M541 -598C539 -615 541 -616 550 -625C706 -770 824 -953 824 -1174C824 -1299 789 -1423 730 -1509C708 -1541 671 -1581 655 -1581C635 -1581 590 -1544 562 -1512C455 -1394 420 -1214 420 -1064C420 -981 431 -887 441 -828C444 -811 445 -808 428 -793C220 -622 0 -416 0 -125C0 125 171 363 524 363C557 363 595 360 624 354C639 351 642 350 645 367C662 464 684 589 684 657C684 870 540 896 455 896C377 896 340 873 340 854C340 844 353 840 386 829C431 816 482 778 482 694C482 615 432 547 344 547C248 547 190 624 190 713C190 806 246 948 464 948C560 948 747 904 747 660C747 577 721 441 706 351C703 334 704 336 724 327C870 269 966 147 966 -16C966 -200 831 -363 619 -363C582 -363 582 -363 577 -389ZM677 -1358C724 -1358 763 -1319 763 -1240C763 -1080 626 -950 513 -851C503 -842 497 -844 494 -863C488 -900 485 -949 485 -995C485 -1220 589 -1358 677 -1358ZM520 -377C524 -350 524 -351 498 -343C372 -300 289 -186 289 -63C289 66 357 158 455 192C467 196 484 200 494 200C505 200 511 193 511 184C511 174 500 170 490 166C429 140 386 78 386 12C386 -71 442 -132 530 -157C553 -163 556 -161 559 -145L631 284C634 300 632 300 611 304C588 308 559 311 530 311C278 311 115 171 115 -29C115 -114 130 -228 249 -363C336 -459 402 -513 469 -567C484 -579 487 -577 490 -562ZM619 -148C616 -166 618 -170 635 -168C752 -158 848 -60 848 66C848 157 793 230 713 271C696 279 693 279 690 262Z', clef = () => _clef || (_clef = new Path2D(CLEF));

  // Dónde va la cabeza de la nota (nunca fuera del dibujo).
  function noteStep(note, geo) { return Math.max(LOW_STEP, Math.min(HIGH_STEP + 2, getMidiYOffset(note.midi + (geo.octave || 0)))); }

  // Rayitas adicionales: solo las que la nota necesita, debajo (Do 4 y más abajo) o encima (La 5 y más arriba).
  function drawLedgerLines(g, step, nx, c4Y, geo) {
    const halfW = 8 * geo.scale;
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1;
    const line = (st) => { const y = c4Y - st * (geo.lineGap / 2); g.beginPath(); g.moveTo(nx - halfW, y); g.lineTo(nx + halfW, y); g.stroke(); };
    for (let st = 0; st >= step; st -= 2) line(st);
    for (let st = 12; st <= step; st += 2) line(st);
  }

  // ♯ en cada nota sostenida; ♮ cuando la misma nota vuelve a ser natural dentro del compás.
  function drawAccidental(g, note, nx, ny, geo) {
    const sign = geo.accidentals && geo.accidentals.get(note);
    if (!sign) return;
    g.fillStyle = '#e2e8f0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = Math.round(13 * geo.scale) + 'px "Noto Music", "Segoe UI Symbol", serif';
    g.fillText(sign, nx - 10.5 * geo.scale, ny);
    g.textBaseline = 'alphabetic';
  }
  function accidentalsForBar(barNotes) {
    const state = {}, out = new Map();
    barNotes.slice().sort((a, b) => a.beat - b.beat).forEach((n) => {
      const st = getMidiYOffset(n.midi), sharp = isSharp(n.midi);
      if (sharp) out.set(n, '♯'); else if (state[st]) out.set(n, '♮');
      state[st] = sharp;
    });
    return out;
  }

  // Cada sílaba debajo de su nota. Si las notas van muy juntas, la letra se aprieta para no montarse en la siguiente.
  function drawSyllable(g, note, x, y, geo) {
    if (!note.syllable) return; const s = geo.scale; g.textAlign = 'center'; g.fillStyle = '#93c5fd'; g.font = 'bold ' + Math.round(11 * s) + 'px Inter, sans-serif';
    g.fillText(note.syllable, x, y, Math.max(16 * s, note.duration * (geo.beatPx || geo.pxPerBar / tiempos()) - 2 * s));
  }

  function drawIndividualNotes(g, group, barStartX, c4Y, bottomLineY, staffTop, geo) {
    const s = geo.scale;
    group.forEach((note) => {
      const stepOffset = noteStep(note, geo);
      const nx = barStartX + note.beat * (geo.beatPx || geo.pxPerBar / tiempos()) + 18 * s;
      const ny = c4Y - stepOffset * (geo.lineGap / 2);
      drawLedgerLines(g, stepOffset, nx, c4Y, geo);
      drawAccidental(g, note, nx, ny, geo);
      g.beginPath();
      if (note.duration >= 2) {
        g.ellipse(nx, ny, 5 * s, 3.5 * s, -0.2, 0, Math.PI * 2);
        g.strokeStyle = '#e2e8f0'; g.lineWidth = 2; g.stroke();
      } else {
        g.ellipse(nx, ny, 5 * s, 3.5 * s, -0.2, 0, Math.PI * 2);
        g.fillStyle = '#e2e8f0'; g.fill();
      }
      if (note.duration === 3 || note.duration === 1.5) {
        g.beginPath(); g.arc(nx + 10 * s, ny, 2.5 * s, 0, Math.PI * 2); g.fillStyle = '#e2e8f0'; g.fill();
      }
      if (note.duration < 4) {
        const stemsUp = stepOffset < 6;
        const stemX = stemsUp ? nx + 4.5 * s : nx - 4.5 * s;
        const stemYEnd = stemsUp ? ny - 25 * s : ny + 25 * s;
        g.beginPath(); g.strokeStyle = '#e2e8f0'; g.lineWidth = 1.5;
        g.moveTo(stemX, ny); g.lineTo(stemX, stemYEnd); g.stroke();
        // Corchea, tresillo y semicorchea sueltas llevan su corchete (antes se veían como una negra).
        const way = stemsUp ? 1 : -1;
        for (let k = 0; k < (note.duration >= 1 ? 0 : note.duration < 0.3 ? 2 : 1); k++) { const y = stemYEnd + way * k * 6 * s; g.beginPath(); g.lineWidth = 1.8 * s; g.moveTo(stemX, y); g.bezierCurveTo(stemX + 1 * s, y + way * 5 * s, stemX + 9 * s, y + way * 6 * s, stemX + 6 * s, y + way * 14 * s); g.stroke(); }
        if (Math.abs(note.duration - 1 / 3) < 0.01) { g.fillStyle = '#e2e8f0'; g.font = '700 ' + 9 * s + 'px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('3', stemX, stemYEnd - way * 4 * s + (stemsUp ? 0 : 7 * s)); }
      }
      drawSyllable(g, note, nx, Math.max(bottomLineY + 26 * s, ny + 16 * s), geo);
    });
  }

  function drawBeamedGroup(g, group, barStartX, c4Y, bottomLineY, staffTop, geo) {
    const s = geo.scale;
    const avgMidi = group.reduce((sum, n) => sum + n.midi, 0) / group.length;
    const stemsUp = avgMidi + (geo.octave || 0) < 71;
    const stemDir = stemsUp ? -1 : 1;
    const stemXOff = stemsUp ? 4.5 * s : -4.5 * s;
    const beamHeight = 22 * s;
    const beamPoints = [];
    group.forEach((note) => {
      const stepOffset = noteStep(note, geo);
      const nx = barStartX + note.beat * (geo.beatPx || geo.pxPerBar / tiempos()) + 18 * s;
      const ny = c4Y - stepOffset * (geo.lineGap / 2);
      drawLedgerLines(g, stepOffset, nx, c4Y, geo);
      drawAccidental(g, note, nx, ny, geo);
      g.beginPath();
      g.ellipse(nx, ny, 5 * s, 3.5 * s, -0.2, 0, Math.PI * 2);
      g.fillStyle = '#e2e8f0'; g.fill();
      const stemEnd = ny + beamHeight * stemDir;
      g.beginPath(); g.strokeStyle = '#e2e8f0'; g.lineWidth = 1.5;
      g.moveTo(nx + stemXOff, ny); g.lineTo(nx + stemXOff, stemEnd); g.stroke();
      beamPoints.push({ x: nx + stemXOff, y: stemEnd });
    });
    g.beginPath(); g.strokeStyle = '#e2e8f0'; g.lineWidth = 4;
    g.moveTo(beamPoints[0].x, beamPoints[0].y);
    g.lineTo(beamPoints[beamPoints.length - 1].x, beamPoints[beamPoints.length - 1].y);
    g.stroke();
    // Unidas o sueltas, todas llevan su sílaba, a la misma altura en el grupo.
    const lowest = Math.max(...group.map((n) => c4Y - noteStep(n, geo) * (geo.lineGap / 2)));
    group.forEach((n, i) => drawSyllable(g, n, beamPoints[i].x - stemXOff, Math.max(bottomLineY + 26 * s, lowest + 16 * s), geo));
  }

  // Owner: dibuja el pentagrama en UNA sola fila horizontal a lo largo de TODA la
  // sección (a diferencia del prototipo original, que lo partía en sistemas
  // verticales de 4 compases -- acá tiene que alinear con Chart/Lyric/Voz, que ya
  // son horizontales, 320px por compás).
  // Owner: BUG DE RAÍZ encontrado en vivo -- algunas secciones (ej.
  // "Pre-coro" más adelante en la canción) quedaban con el pentagrama
  // TOTALMENTE en blanco, ni siquiera las líneas del pentagrama, sin clic
  // que lo arreglara esta vez (a diferencia del bug anterior, un
  // requestAnimationFrame no alcanzaba siempre). Causa real: este dibujo
  // dependía de canvas.clientWidth/clientHeight, que necesitan que el
  // navegador ya haya hecho layout -- en una vista tan larga (11+
  // secciones, cientos de compases) el layout de una fila que cae más
  // abajo puede tardar más en resolverse que el de la primera, así que un
  // solo rAF no siempre alcanzaba a tiempo para todas. Se elimina la
  // dependencia del todo: el ancho/alto ya se conocen de antemano (los
  // puso el mismo código que crea el canvas un momento antes), así que se
  // pasan directo en vez de leerlos de vuelta del DOM.
  // Mientras se toca con el teclado, el pentagrama se redibuja solo, sin rearmar toda la pantalla.
  // from/bars: en la hoja por secciones cada renglón tiene solo sus compases.
  function onGuide(canvas, sectionKey, redraw, from, bars) {
    let last = false;
    const run = (e) => {
      if (!canvas.isConnected) { window.removeEventListener('studio936:guide-changed', run); window.removeEventListener('studio936:guide-cursor', run); return; }
      const T = window.Studio936Teclado, at = T && T.cursor(sectionKey), here = !!at && (!bars || (at.at >= from * tiempos() && at.at < (from + bars) * tiempos())), mine = e.detail && e.detail.key === sectionKey && T && T.isOpen();
      if (here || last || mine) redraw();
      if (here && !last) canvas.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
      last = here;
    };
    window.addEventListener('studio936:guide-changed', run); window.addEventListener('studio936:guide-cursor', run);
  }

  function drawPentagram(canvas, notes, totalBars, geo, opts) {
    geo = geo || DEFAULT_GEO;
    opts = opts || {}; const N = tiempos();
    // Voz muy grave (por debajo del Do 3): clave de sol con un 8 debajo, como en
    // las partituras de tenor; se escribe una octava más arriba y se lee cómoda.
    const octave = notes.some((n) => n.midi < 48) ? 12 : 0;
    canvas._octave = octave; canvas._place = { geo: { ...geo }, bars: totalBars, from: opts.barOffset || 0, key: opts.sectionKey };
    const drawClef = opts.drawClef !== false || !!octave;
    const barOffset = opts.barOffset || 0;
    const dpr = opts.dpr || window.devicePixelRatio || 1;
    const w = opts.width || (geo.pxPerBar * totalBars);
    const h = opts.height || VOZ_ROW_HEIGHT;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const g = canvas.getContext('2d');
    g.scale(dpr, dpr);
    g.clearRect(0, 0, w, h);

    const staffTop = geo.topPad;
    const bottomLineY = staffTop + 4 * geo.lineGap;
    const c4Y = bottomLineY + geo.lineGap;

    // Dónde va a caer la próxima nota cuando se toca con el teclado (js/teclado-guia.js).
    const cur = opts.sectionKey && window.Studio936Teclado?.cursor(opts.sectionKey), curBar = cur ? Math.floor(cur.at / N) - barOffset : -1;
    if (cur && curBar >= 0 && curBar < totalBars) {
      const lead = curBar === 0 && drawClef ? (opts.drawTimeSig ? 34 : 16) * geo.scale : 0, unit = (geo.pxPerBar - lead) / N, x = curBar * geo.pxPerBar + lead + (cur.at % N) * unit;
      g.fillStyle = 'rgba(0,255,204,.16)'; g.fillRect(x, staffTop - 14, Math.max(8, cur.dur * unit - 2), 4 * geo.lineGap + 28); g.fillStyle = '#00ffcc'; g.fillRect(x, staffTop - 14, 2, 4 * geo.lineGap + 28);
    }

    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < 5; i++) { const ly = staffTop + i * geo.lineGap; g.moveTo(0, ly); g.lineTo(w, ly); }
    g.stroke();

    let leftMargin = 0;
    // Owner: "el canal es solo uno... mi lógica es lo mismo canal con marca
    // de dónde hasta dónde es cada parte" (Val) -- un pentagrama real solo
    // lleva la clave UNA vez al principio de la línea, no repetida en cada
    // sección; repetirla hacía que pareciera un pentagrama nuevo y
    // desconectado en cada compás de cambio de sección ("se vuelve loco"),
    // en vez de UN SOLO canal continuo con las secciones ya marcadas arriba
    // (el "● VERSO 1" que ya pinta Chart en Vista Continua).
    if (drawClef) {
      g.save(); g.fillStyle = 'rgba(255,255,255,.92)'; g.translate(3 * geo.scale, bottomLineY - geo.lineGap); g.scale(geo.lineGap / 360, geo.lineGap / 360); g.fill(clef()); g.restore();
      if (octave) { g.fillStyle = 'rgba(255,255,255,.85)'; g.textAlign = 'left'; g.font = 'bold ' + Math.round(10 * geo.scale) + 'px serif'; g.fillText('8', 9 * geo.scale, bottomLineY + 23 * geo.scale); }
      leftMargin = 26 * geo.scale;
    }
    // Owner: "tal como está ahí abajo" (Val) -- el prototipo pone el
    // compás 4/4 pegado a la clave, en cada sistema/fila.
    if (opts.drawTimeSig) {
      g.fillStyle = 'rgba(255,255,255,.8)'; g.font = 'bold ' + Math.round(15 * geo.scale) + 'px serif'; g.textAlign = 'left';
      const [up, down] = (window.Studio936Compas?.ahora().id || '4/4').split('/');
      g.fillText(up, leftMargin + 2, staffTop + geo.lineGap * 1.6);
      g.fillText(down, leftMargin + 2, staffTop + geo.lineGap * 3.6);
      leftMargin += 16 * geo.scale;
    }

    g.strokeStyle = 'rgba(255,255,255,.12)';
    for (let b = 0; b <= totalBars; b++) {
      const x = b * geo.pxPerBar;
      g.beginPath(); g.moveTo(x, staffTop); g.lineTo(x, bottomLineY); g.stroke();
    }

    // Owner: números de compás arriba de cada uno (como el prototipo),
    // numerados dentro de ESTA sección (barOffset+1, +2, ...), no del
    // total de la canción.
    if (opts.showBarNumbers) {
      g.fillStyle = 'rgba(255,255,255,.45)'; g.font = Math.round(9 * geo.scale) + 'px Inter, sans-serif'; g.textAlign = 'left';
      for (let b = 0; b < totalBars; b++) {
        g.fillText(String(barOffset + b + 1), b * geo.pxPerBar + 4, staffTop - 5);
      }
    }

    // La primera nota no debe quedar encima de la clave (ni del 4/4): el primer
    // compás de la fila empieza un poco después y reparte sus 4 tiempos en lo
    // que queda, así el compás 2 sigue cuadrado con el Chart. El clic lee el
    // mismo corrimiento (canvas._leadPx) para poner la nota donde se ve.
    const leadPx = drawClef ? (opts.drawTimeSig ? 34 : 16) * geo.scale : 0;
    canvas._leadPx = leadPx;
    const firstBarBeatPx = (geo.pxPerBar - leadPx) / N;

    for (let bar = 0; bar < totalBars; bar++) {
      const barNotes = notes.filter(n => n.bar === barOffset + bar);
      // Las corcheas se unen por pulso: de a dos, o de a tres en 6/8.
      const pulso = (window.Studio936Compas?.ahora().pulso || 4) / 4, groups = Math.round(N / pulso), beats = Array.from({ length: groups }, () => []);
      barNotes.forEach(n => { const bi = Math.floor((n.beat + 1e-6) / pulso); if (bi >= 0 && bi < groups) beats[bi].push(n); });
      const barStartX = bar * geo.pxPerBar + (bar === 0 ? leadPx : 0);
      const barGeo = Object.assign({}, geo, { octave, accidentals: accidentalsForBar(barNotes) }, bar === 0 ? { beatPx: firstBarBeatPx } : null);
      for (let b = 0; b < groups; b++) {
        const group = beats[b].sort((a, c) => a.beat - c.beat);
        if (!group.length) continue;
        const needsBeaming = group.length > 1 && group.every(n => n.duration < 1);
        if (needsBeaming) drawBeamedGroup(g, group, barStartX, c4Y, bottomLineY, staffTop, barGeo);
        else drawIndividualNotes(g, group, barStartX, c4Y, bottomLineY, staffTop, barGeo);
      }
    }
  }

  function hitTestNote(notes, bar, exactBeat, midi) {
    return notes.findIndex(n => n.bar === bar && exactBeat >= n.beat && exactBeat <= (n.beat + n.duration) && Math.abs(midi - n.midi) <= 2);
  }

  function pointToBarBeatMidi(canvas, clientX, clientY, geo) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.clientWidth ? rect.width / canvas.clientWidth : 1;
    const scaleY = canvas.clientHeight ? rect.height / canvas.clientHeight : 1;
    const x = (clientX - rect.left) / scaleX, y = (clientY - rect.top) / scaleY;
    const bar = Math.floor(x / geo.pxPerBar);
    const xInBar = x - bar * geo.pxPerBar;
    const lead = bar === 0 ? (canvas._leadPx || 0) : 0;
    const exactBeat = Math.max(0, xInBar - lead) / ((geo.pxPerBar - lead) / tiempos());
    const staffTop = geo.topPad, bottomLineY = staffTop + 4 * geo.lineGap, c4Y = bottomLineY + geo.lineGap;
    const spaceOffset = (c4Y - y) / (geo.lineGap / 2);
    const step = Math.max(LOW_STEP, Math.min(HIGH_STEP, Math.round(spaceOffset)));
    return { bar, exactBeat, midi: midiFromStep(step) - (canvas._octave || 0) };
  }

  function attachClickHandler(canvas, sectionKey, totalBars, redraw, geo, barOffset) {
    geo = geo || DEFAULT_GEO;
    barOffset = barOffset || 0;
    canvas.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      const local = pointToBarBeatMidi(canvas, e.clientX, e.clientY, geo);
      const { exactBeat, midi } = local;
      if (local.bar < 0 || local.bar >= totalBars) return;
      const bar = local.bar + barOffset;
      const snap = selectedDuration;
      const beat = Math.floor(exactBeat / snap) * snap;
      if (beat + snap > tiempos()) return;

      let notes = getNotes(sectionKey).slice();
      const clickedIdx = hitTestNote(notes, bar, exactBeat, midi);
      if (clickedIdx !== -1) {
        notes.splice(clickedIdx, 1);
      } else {
        let preservedSyllable = '';
        const beatSlot = Math.floor(beat);
        const matched = notes.find(n => n.bar === bar && Math.floor(n.beat) === beatSlot);
        if (matched) preservedSyllable = matched.syllable || '';
        notes = notes.filter(n => !(n.bar === bar && beat < n.beat + n.duration && beat + snap > n.beat));
        const totalD = notes.filter(n => n.bar === bar).reduce((s, n) => s + n.duration, 0);
        if (totalD + snap <= tiempos()) {
          notes.push({ bar, beat, duration: snap, midi, syllable: preservedSyllable });
          playPreviewNote(midi, Math.min(snap * 0.4, 1));
        }
      }
      _noteUndo.push({ key: sectionKey, before: getNotes(sectionKey), after: notes }); if (_noteUndo.length > 60) _noteUndo.shift();
      setNotes(sectionKey, notes);
      redraw();
    });
  }

  // Owner: "letra y pentagrama" (Val) -- en el prototipo original la letra
  // vive PEGADA a cada nota (la sílaba se dibuja debajo, como en una
  // partitura de coro real), no en un cuadro de texto aparte. Doble clic
  // sobre una nota ya puesta permite escribir/editar esa sílaba sin
  // necesidad del editor grande (aunque ahí es más cómodo por el tamaño).
  function attachSyllableEditor(canvas, sectionKey, totalBars, redraw, geo, barOffset) {
    geo = geo || DEFAULT_GEO; barOffset = barOffset || 0;
    canvas.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      const { bar: local, exactBeat, midi } = pointToBarBeatMidi(canvas, e.clientX, e.clientY, geo), bar = local + barOffset;
      if (local < 0 || local >= totalBars) return;
      const notes = getNotes(sectionKey).slice();
      const idx = hitTestNote(notes, bar, exactBeat, midi);
      if (idx === -1) return;
      const typed = window.prompt('Sílaba/letra para esta nota:', notes[idx].syllable || '');
      if (typed === null) return;
      notes[idx] = Object.assign({}, notes[idx], { syllable: typed.trim() });
      setNotes(sectionKey, notes);
      redraw();
    });
  }

  // La barra de notas: qué duración pone el próximo clic en cualquier pentagrama. Es una sola, viaja con la cabecera
  // del Chart en cada redibujo y tiene el mismo porte que las partes de la canción.
  const FIGURES = [[4, 'Redonda', '4 tiempos'], [3, 'Blanca con puntillo', '3 tiempos'], [2, 'Blanca', '2 tiempos'], [1.5, 'Negra con puntillo', '1 tiempo y medio'], [1, 'Negra', '1 tiempo'], [0.5, 'Corchea', 'Medio tiempo'], [0.333, 'Tresillo', '3 en un tiempo'], [0.25, 'Semicorchea', 'Un cuarto']];
  function figureSvg(d) {
    const whole = d === 4, open = d >= 2, x = d === 0.333 ? 9 : 10, flag = (y) => '<path d="M' + (x + 4.300) + ' ' + y + 'c.6 3.400 5.400 4.200 4.200 9.200" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 24 27" aria-hidden="true">' + (whole ? '<ellipse cx="12" cy="15" rx="6" ry="4" fill="none" stroke="currentColor" stroke-width="2.200"/>'
      : '<ellipse cx="' + x + '" cy="21" rx="4.600" ry="3.300" transform="rotate(-22 ' + x + ' 21)" ' + (open ? 'fill="none" stroke="currentColor" stroke-width="1.900"' : 'fill="currentColor"') + '/><path d="M' + (x + 4.300) + ' 20V3.500" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/>')
      + (d < 1 ? flag(4) : '') + (d === 0.25 ? flag(9) : '') + (d === 3 || d === 1.5 ? '<circle cx="19" cy="20.500" r="1.900" fill="currentColor"/>' : '') + (d === 0.333 ? '<text x="19.500" y="25" text-anchor="middle" font-size="10" font-weight="700" font-family="Inter,system-ui,sans-serif" fill="currentColor">3</text>' : '') + '</svg>';
  }
  function pickFigure(d) {
    selectedDuration = d;
    document.querySelectorAll('.s936pg-figbtn[data-d]').forEach((b) => { const on = Number(b.dataset.d) === d; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
    if (_toolbarEl) _toolbarEl.querySelectorAll('.s936pg-figbtn[data-d]').forEach((b) => { const on = Number(b.dataset.d) === d; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
    const f = FIGURES.find((q) => q[0] === d), n = _toolbarEl?.querySelector('.s936pg-figname'); if (n && f) { n.firstChild.textContent = f[1].replace(' con puntillo', ' con punto'); n.lastChild.textContent = f[2]; }
  }
  function figureButtons() {
    return FIGURES.map(([d, name, time]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 's936pg-figbtn' + (d === selectedDuration ? ' is-active' : ''); b.dataset.d = d; b.innerHTML = figureSvg(d); b.title = name + ' · ' + time; b.setAttribute('aria-label', name); b.setAttribute('aria-pressed', String(d === selectedDuration)); b.onclick = (e) => { e.stopPropagation(); pickFigure(d); }; return b; });
  }
  // Deshacer notas: solo si la parte sigue como quedó con ese clic (otra canción u otro cambio no se pisan).
  const _noteUndo = [], same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const lastNote = () => { while (_noteUndo.length && !same(getNotes(_noteUndo[_noteUndo.length - 1].key), _noteUndo[_noteUndo.length - 1].after)) _noteUndo.pop(); return _noteUndo[_noteUndo.length - 1]; };
  const paintUndo = () => { const b = _toolbarEl?.querySelector('[data-undo]'); if (b) b.disabled = !lastNote(); };
  window.addEventListener('studio936:guide-changed', () => setTimeout(paintUndo, 0));
  let _toolbarEl = null;
  function ensureFiguresToolbar() {
    if (_toolbarEl) return; installStyles();
    const bar = _toolbarEl = document.createElement('div'), name = document.createElement('span'), sep = document.createElement('span'), undo = document.createElement('button');
    bar.className = 's936pg-toolbar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Nota que se escribe en el pentagrama');
    name.className = 's936pg-figname'; name.append(document.createElement('b'), document.createElement('small')); sep.className = 's936pg-figsep';
    undo.type = 'button'; undo.className = 's936pg-figbtn'; undo.dataset.undo = '1'; undo.title = 'Deshacer la última nota'; undo.setAttribute('aria-label', undo.title); undo.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5L4 9l4 4"/><path d="M4.500 9H14a5 5 0 0 1 0 10H9"/></svg>';
    undo.onclick = (e) => { e.stopPropagation(); const u = lastNote(); if (u) { _noteUndo.pop(); setNotes(u.key, u.before); } };
    bar.append(name, ...figureButtons(), sep, undo); pickFigure(selectedDuration); paintUndo();
  }
  function dockFiguresToolbar(head, before) { ensureFiguresToolbar(); head.insertBefore(_toolbarEl, before || null); paintUndo(); }

  // ── PASO 3/3: Oído IA ────────────────────────────────────────────────────
  // Owner: graba (o sube) audio, lo manda a Gemini con el mismo prompt del
  // prototipo (pedir secciones + acordes por compás + notas exactas
  // cantadas/tocadas), y con la respuesta CREA la canción completa: escribe
  // el arreglo y los acordes en el borrador de Estructura (misma fuente que
  // ya usa Auto-Acordes), y las notas en el pentagrama de cada sección. Solo
  // Gemini está realmente conectado (igual que en el prototipo -- ahí OpenAI
  // y los demás tiraban "no configurado").
  const GEMINI_KEY_STORAGE = 'studio936_gemini_key';
  const GEMINI_PROMPT = `Listen very carefully to this entire musical recording from start to finish.
CRITICAL STRUCTURAL & TRANSCRIPTION RULES:
1. SECTIONS: Divide the song into natural musical sections based on the audio (e.g., "Intro", "Verso 1", "Coro").
2. MEASURE ALIGNMENT: The very first musical sound of the instrument at 0.0 seconds MUST start at measure index 0 of the first section (Intro).
3. INTRO vs VOCALS:
   - For instrumental intro measures: detect and provide the correct "chord", set "notes": [].
   - When vocals start: detect exact sung melodic pitches (MIDI note numbers like 60 for C4, 62 for D4, etc.) and assign exact word/syllable to "syllable".
4. TIME SIGNATURE 4/4: Each measure has 4 beats (0.0 to 3.0).
Return a strict JSON array of section objects:
[
  {
    "sectionName": "Intro",
    "repeat": false,
    "measures": [
      { "measure": 0, "chord": "Cmaj7", "notes": [] }
    ]
  }
]
Return strictly valid JSON and nothing else.`;

  function getGeminiKey() {
    try { return localStorage.getItem(GEMINI_KEY_STORAGE) || ''; } catch (_) { return ''; }
  }
  function setGeminiKey(key) {
    try { localStorage.setItem(GEMINI_KEY_STORAGE, key); } catch (_) {}
  }

  function showOidoModal(icon, title, body, dismissible) {
    const backdrop = document.createElement('div');
    backdrop.className = 's936pg-modal-backdrop';
    const card = document.createElement('div');
    card.className = 's936pg-modal-card';
    const known = icon === 'brain' || icon === 'warn';
    const glyph = icon === 'brain' ? '🧠' : icon === 'warn' ? '⚠️' : icon;
    card.innerHTML =
      '<div class="s936pg-modal-icon ' + (known ? icon : 'info') + '">' + glyph + '</div>' +
      '<div class="s936pg-modal-title"></div>' +
      '<div class="s936pg-modal-body"></div>';
    card.querySelector('.s936pg-modal-title').textContent = title;
    card.querySelector('.s936pg-modal-body').textContent = body;
    if (dismissible) {
      const btn = document.createElement('button');
      btn.className = 's936pg-modal-btn';
      btn.type = 'button';
      btn.textContent = 'Entendido';
      btn.onclick = () => backdrop.remove();
      card.appendChild(btn);
    }
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
    return backdrop;
  }

  function openApiKeyPrompt() {
    const backdrop = document.createElement('div');
    backdrop.className = 's936pg-modal-backdrop';
    const card = document.createElement('div');
    card.className = 's936pg-modal-card';
    card.innerHTML =
      '<div class="s936pg-modal-title">Oído IA (Gemini)</div>' +
      '<div class="s936pg-modal-body">Necesita tu API Key de Google AI Studio para escuchar y transcribir el audio.</div>' +
      '<div class="s936pg-key-field"><label>API Key de Gemini</label><input type="password" placeholder="Pega tu API Key aquí..." /></div>' +
      '<div class="s936pg-key-actions"><button type="button" class="s936pg-key-cancel">Cancelar</button><button type="button" class="s936pg-key-save">Guardar</button></div>';
    const input = card.querySelector('input');
    input.value = getGeminiKey();
    card.querySelector('.s936pg-key-cancel').onclick = () => backdrop.remove();
    card.querySelector('.s936pg-key-save').onclick = () => {
      setGeminiKey(input.value.trim());
      backdrop.remove();
    };
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function inferSectionType(name) {
    const n = String(name || '').toLowerCase();
    if (n.includes('pre')) return 'prechorus';
    if (n.includes('coro') || n.includes('chorus')) return 'chorus';
    if (n.includes('puente') || n.includes('bridge')) return 'bridge';
    if (n.includes('interlud')) return 'interlude';
    if (n.includes('solo')) return 'solo';
    if (n.includes('outro') || n.includes('final')) return 'outro';
    if (n.includes('intro')) return 'intro';
    return 'verse';
  }

  function uniqueAiSectionKey(name, used) {
    const type = inferSectionType(name);
    let key = type, n = 2;
    while (used.has(key)) { key = type + n; n++; }
    used.add(key);
    return key;
  }

  // Owner: mismo criterio de fusión que Auto-Acordes -- un compás sin
  // acorde detectado sostiene el anterior, y compases consecutivos con el
  // mismo acorde se funden en una sola entrada más larga.
  function mergeChordsFromMeasures(measures) {
    const names = measures.map(m => String((m && m.chord) || '').trim());
    let lastName = '';
    const filled = names.map(n => { if (n) lastName = n; return n || lastName || 'C'; });
    const chords = [];
    filled.forEach((name) => {
      const prev = chords[chords.length - 1];
      if (prev && prev.name === name) { prev.bars += 1; return; }
      chords.push({ name, bass: '', notes: '', bars: 1 });
    });
    return chords;
  }

  function pentagramNotesFromMeasures(measures) {
    const notes = [];
    measures.forEach((m, barIdx) => {
      if (!m || !Array.isArray(m.notes)) return;
      m.notes.forEach((n) => {
        const midi = Number(n.midi);
        if (!Number.isFinite(midi) || midi <= 0) return;
        notes.push({
          bar: barIdx,
          beat: Number(n.beat) || 0,
          duration: Math.max(0.25, Number(n.duration) || 1),
          midi: Math.round(midi),
          syllable: n.syllable || ''
        });
      });
    });
    return notes;
  }

  // Owner: escribe la canción DETECTADA POR IA en los mismos dos lugares
  // que ya usa Auto-Acordes (borrador de Estructura + project.sections),
  // pero reemplazando el arreglo entero -- Oído IA "crea la canción, hace
  // las secciones", no agrega acordes a una que ya existe.
  function applyAiSongResult(parsedSections) {
    const used = new Set();
    const parts = [];
    const clones = {};
    const sectionsForBridge = [];
    const pentagramWrites = [];
    parsedSections.forEach((secObj) => {
      const measures = Array.isArray(secObj.measures) && secObj.measures.length ? secObj.measures : [{ chord: 'C', notes: [] }];
      const key = uniqueAiSectionKey(secObj.sectionName, used);
      const label = secObj.sectionName || key;
      parts.push({ section: key, label, bars: measures.length, repeat: 1, independent: true, type: inferSectionType(secObj.sectionName) });
      const chords = mergeChordsFromMeasures(measures);
      clones[key] = { source: '', items: chords, createdAt: new Date().toISOString() };
      sectionsForBridge.push({ key, chords });
      pentagramWrites.push({ key, notes: pentagramNotesFromMeasures(measures) });
    });

    try {
      const raw = JSON.parse(localStorage.getItem(STRUCTURE_DRAFT_KEY) || '{}');
      raw.draft = raw.draft && typeof raw.draft === 'object' ? raw.draft : {};
      raw.draft.parts = parts;
      raw.draft.clones = clones;
      localStorage.setItem(STRUCTURE_DRAFT_KEY, JSON.stringify(raw));
    } catch (_) {}

    pentagramWrites.forEach((w) => setNotes(w.key, w.notes));

    window.Studio936AppBridge?.replaceSongFromAI?.(sectionsForBridge);
    try { window.dispatchEvent(new CustomEvent('studio936:section-chords-updated', { detail: { full: true } })); } catch (_) {}
  }

  async function transcribeAudioWithAI(blob) {
    const apiKey = getGeminiKey();
    if (!apiKey) { openApiKeyPrompt(); return; }
    const raw = (() => { try { return JSON.parse(localStorage.getItem(STRUCTURE_DRAFT_KEY) || '{}'); } catch (_) { return {}; } })();
    const hasExisting = !!(raw.draft && Array.isArray(raw.draft.parts) && raw.draft.parts.length);
    if (hasExisting && !window.confirm('Oído IA va a reemplazar TODA la estructura, acordes y pentagramas de la canción actual con lo que detecte en este audio. ¿Continuar?')) {
      return;
    }
    const loading = showOidoModal('brain', 'Oído IA (Gemini) analizando audio...', 'Mapeando secciones musicales y melodía exacta...');
    try {
      const base64Data = await blobToBase64(blob);
      const mimeType = blob.type || 'audio/webm';
      const payload = {
        contents: [{ role: 'user', parts: [{ text: tiempos() === 3 ? GEMINI_PROMPT.replace('4/4: Each measure has 4 beats (0.0 to 3.0)', window.Studio936Compas.ahora().id + ': Each measure lasts 3 quarter notes; "beat" counts quarter notes (0.0 to 2.5)') : GEMINI_PROMPT }, { inlineData: { mimeType, data: base64Data } }] }],
        generationConfig: { responseMimeType: 'application/json' }
      };
      const apiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey);
      const response = await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const result = await response.json();
      let jsonText = result?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!jsonText) throw new Error((result?.error?.message) || 'Gemini no devolvió transcripción.');
      jsonText = jsonText.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(jsonText);
      if (!Array.isArray(parsed) || !parsed.length) throw new Error('Gemini no detectó secciones válidas en el audio.');
      applyAiSongResult(parsed);
      loading.remove();
    } catch (err) {
      loading.remove();
      showOidoModal('warn', 'Aviso de Oído IA', err?.message || 'No se pudo transcribir el audio.', true);
    }
  }

  // Botones de la fila Melodía guía. Cantar o tocar es Cántalo, que oye las notas en el equipo y no usa IA.
  // La IA (Gemini) queda solo para subir una canción entera y sacarle también letra, secciones y acordes.
  let _vozPanelEl = null, _guide = null;
  function ensureVozPanel() {
    if (_vozPanelEl) return;
    installStyles();
    const panel = document.createElement('div');
    panel.className = 's936pg-oido';
    const upload = document.createElement('input');
    upload.type = 'file';
    upload.accept = 'audio/*';
    upload.hidden = true;
    upload.onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file) transcribeAudioWithAI(file);
    };
    _guide = window.Studio936TrackRecorder.buildGuideControls({
      play: () => window.Studio936Teclado.open(),
      sing: () => { const parts = songParts(); if (parts.length) window.Studio936Cantalo.open({ lane: 'guia', key: parts[0].key }); else openBigEditor(null, 0, null); },
      editor: () => openBigEditor(null, 0, null),
      ai: [['Subir una canción y sacar letra y secciones (usa IA)', () => upload.click()], ['Llave de la IA (Gemini)', openApiKeyPrompt]]
    });
    panel.append(..._guide.items, upload);
    _vozPanelEl = panel;
  }

  // ── Mover, duplicar o quitar secciones sin mezclar su contenido ──
  // La melodía y los canales de una sección repetida se guardan por su lugar
  // ("chorus", "chorus__occ1"…). Al cambiar el arreglo esos lugares se corren:
  // aquí cada sección se lleva lo suyo. Se toma una foto antes
  // (snapshotStructure) y se aplica después (commitStructure). Lo de una
  // sección quitada nunca se borra: queda apartado para poder deshacer.
  function snapshotStructure(parts) {
    let bars = 0;
    return parts.map((ref, i) => {
      const item = { ref, key: computeInstanceKeyForPart(parts, i), bars };
      bars += Math.max(1, Number(ref.bars) || 4);
      return item;
    });
  }
  function commitStructure(before, parts, opts) {
    const { copies = new Map(), restore = new Map() } = opts || {};
    const after = snapshotStructure(parts), old = new Map(before.map((x) => [x.ref, x]));
    const secPerBar = tiempos() * 60 / (Number(window.Studio936AppBridge?.getBpm?.()) || 95);
    const moves = [], shifts = {}, stamp = Date.now().toString(36);
    const targets = new Set(after.filter((x) => !(old.get(x.ref) && old.get(x.ref).key === x.key)).map((x) => x.key));
    after.forEach((x) => {
      const prev = old.get(x.ref) || restore.get(x.ref);
      if (!prev) return;
      if (prev.key !== x.key) moves.push({ from: prev.key, to: x.key });
      if (prev.bars !== x.bars) shifts[x.key] = (x.bars - prev.bars) * secPerBar;
    });
    const archived = (key) => key + '__quitada_' + stamp;
    const remap = (store) => {
      const next = Object.assign({}, store);
      moves.forEach((m) => { delete next[m.from]; });
      targets.forEach((key) => { if (next[key] !== undefined) { next[archived(key)] = next[key]; delete next[key]; } });
      moves.forEach((m) => { if (store[m.from] !== undefined) next[m.to] = store[m.from]; });
      return next;
    };
    const notes = readStore(), nextNotes = remap(notes);
    after.forEach((x) => {
      const source = copies.has(x.ref) && old.get(copies.get(x.ref));
      if (source && notes[source.key]) nextNotes[x.key] = JSON.parse(JSON.stringify(notes[source.key]));
    });
    // Las notas propias de cada músico (js/papeles.js) van en la llave «parte~canal» y se mueven con su parte.
    const R = window.Studio936Papeles, twins = after.map((x) => [copies.has(x.ref) && old.get(copies.get(x.ref))?.key, x.key]).filter((p) => p[0]);
    (R?.lanesIn(notes) || []).forEach((lane) => {
      const mine = {}; Object.keys(notes).forEach((k) => { const [section, l] = R.split(k); if (l === lane) { mine[section] = notes[k]; delete nextNotes[k]; } });
      const moved = remap(mine); twins.forEach(([from, to]) => { if (mine[from]) moved[to] = JSON.parse(JSON.stringify(mine[from])); }); Object.keys(moved).forEach((k) => { nextNotes[R.keyOf(k, lane)] = moved[k]; });
    });
    writeStore(nextNotes);
    window.Studio936TrackRecorder?.remapSections?.(remap, shifts, twins);
    // Dónde quedó lo de cada sección quitada, para "Deshacer".
    const kept = new Set(parts), removed = new Map();
    before.forEach((x) => { if (!kept.has(x.ref)) removed.set(x.ref, { key: targets.has(x.key) ? archived(x.key) : x.key, bars: x.bars }); });
    return removed;
  }

  // Owner: "LETRA Y COMPASES" -- calcado del prototipo original: una fila
  // por compás, una grilla de 4 casillas de texto (una por tiempo). Si el
  // tiempo ya tiene una nota, muestra/edita su sílaba; si no tiene nota y
  // se escribe algo, crea una nota nueva ahí mismo (midi 60 por defecto,
  // igual que el prototipo) -- exactamente la misma lógica, no una versión
  // simplificada.
  function buildLyricGrid(listEl, sectionKey, totalBars, redrawCanvas) {
    const beatNotesOf = (notes, bar, b) => notes.filter(n => n.bar === bar && Math.floor(n.beat) === b).sort((x, y) => x.beat - y.beat);
    function paint(input, beatNotes, b) {
      input.value = beatNotes.map(n => n.syllable).filter(Boolean).join('-');
      input.classList.toggle('has-syllable', beatNotes.length > 0);
      input.placeholder = beatNotes.length ? '' : 'T' + (b + 1);
    }
    // Si la cuadrícula ya está armada solo se actualiza, sin tocar la casilla
    // donde se está escribiendo: así la letra se escribe de corrido.
    const existing = listEl.querySelectorAll('.s936pg-lyric-input');
    if (listEl.dataset.key === sectionKey && existing.length === totalBars * tiempos()) {
      const current = getNotes(sectionKey);
      existing.forEach((input, i) => { if (input !== document.activeElement) paint(input, beatNotesOf(current, Math.floor(i / tiempos()), i % tiempos()), i % tiempos()); });
      return;
    }
    listEl.dataset.key = sectionKey;
    listEl.innerHTML = '';
    const notes = getNotes(sectionKey);
    for (let bar = 0; bar < totalBars; bar++) {
      const row = document.createElement('div');
      row.className = 's936pg-lyricrow';
      const label = document.createElement('span');
      label.className = 's936pg-lyricrow-label';
      label.textContent = 'C ' + (bar + 1);
      const grid = document.createElement('div');
      grid.className = 's936pg-lyricrow-grid';
      for (let b = 0; b < tiempos(); b++) {
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 's936pg-lyric-input';
        paint(input, beatNotesOf(notes, bar, b), b);
        input.addEventListener('change', (e) => {
          const val = e.target.value.trim();
          const current = getNotes(sectionKey).slice();
          // Varias notas en el mismo tiempo: "de-un" reparte una sílaba por nota, en orden.
          const inBeat = current.map((n, i) => i).filter((i) => current[i].bar === bar && Math.floor(current[i].beat) === b).sort((x, y) => current[x].beat - current[y].beat);
          if (inBeat.length) {
            const pieces = val.split('-');
            inBeat.forEach((noteIdx, k) => {
              const syllable = (k === inBeat.length - 1 ? pieces.slice(k).join('-') : pieces[k] || '').trim();
              current[noteIdx] = Object.assign({}, current[noteIdx], { syllable });
            });
          } else if (val) {
            current.push({ bar, beat: b, duration: 1, midi: 60, syllable: val });
            playPreviewNote(60, 0.5);
          } else {
            return;
          }
          setNotes(sectionKey, current);
          // Se redibuja después de que el cursor pase a la siguiente casilla.
          setTimeout(() => { buildLyricGrid(listEl, sectionKey, totalBars, redrawCanvas); redrawCanvas(); }, 0);
        });
        grid.appendChild(input);
      }
      row.append(label, grid);
      listEl.appendChild(row);
    }
  }


  // Owner: "el panel de edición grande con letra y pentagrama, como te lo
  // di" (Val) -- ESTE modal es "el Editor / el cerebro" que definió Val en
  // su prototipo ("Studio936 DAW - Master Edition"): panel de acciones 2x2
  // (Grabar/Subir/Auto-Acordes/Analizar Vibe), columna "LETRA Y COMPASES",
  // y el pentagrama con su propia cabecera (título, PLAY, figuras,
  // imprimir/exportar/config IA). No es una reinvención -- es el mismo
  // diseño y los mismos botones del HTML que trajo, adaptado a UNA sección
  // (las demás secciones/canción entera se siguen gobernando en Estructura
  // y en el panel flotante de Oído IA). Lo único realmente nuevo es la
  // conexión real: "Auto-Acordes" de acá escribe el acorde sugerido
  // directo en el Chart real -- de ahí en más, ese acorde se edita en Chart.
  function openBigEditor(sectionKey, totalBars, sectionLabel) {
    installStyles();
    const backdrop = document.createElement('div');
    backdrop.className = 's936pg-big-backdrop';
    const card = document.createElement('div');
    card.className = 's936pg-big-card';

    // Owner: "no hay sección... la lógica 100% del render que te di debe
    // ser igual" (Val, con captura) -- el prototipo original muestra TODAS
    // las secciones de la canción en LETRA Y COMPASES (con "+ Añadir
    // Sección" para crear más), no solo la que se abrió. Esto lee el
    // arreglo REAL (mismo draft.parts que ya usan Auto-Acordes/Oído IA),
    // y cualquier alta/baja/reordenar que se haga acá escribe ahí mismo --
    // el Chart ya lo muestra apenas se guarda (misma fuente de siempre).
    let parts = readStructureParts();
    let _structureSnap = snapshotStructure(parts);
    function reloadParts() { parts = readStructureParts(); _structureSnap = snapshotStructure(parts); _undoRemove = null; }
    const initialIdx = Math.max(0, parts.findIndex((p, i) => computeInstanceKeyForPart(parts, i) === sectionKey));
    // Owner, por voz: "las notas están en el pentagrama pero no está
    // activada la casilla del texto en el lado izquierdo" (Val) -- clic
    // directo en la PARTITURA (agregar/quitar una nota) solo redibujaba su
    // propio canvas, nunca refrescaba la grilla LETRA Y COMPASES de esa
    // misma sección -- quedaba desincronizada hasta que algo más forzara
    // un renderSectionsList() completo (ej. subir/bajar otra sección).
    // Este mapa guarda, por clave de sección, su grilla real en pantalla
    // para poder refrescarla justo ahí, cada vez que la partitura cambia.
    const lyricGridRefs = {};

    const head = document.createElement('div');
    head.className = 's936pg-big-head';
    const headText = document.createElement('div');
    const title = document.createElement('div');
    title.className = 's936pg-big-title';
    const sub = document.createElement('div');
    sub.className = 's936pg-big-sub';
    sub.textContent = 'Editor grande — letra y voz';
    headText.append(title, sub);
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 's936pg-big-close';
    closeBtn.textContent = '✕';
    // closeBtn.onclick real se define más abajo (closeEditor), una vez que
    // existen backdrop/card y el listener de resize que hay que limpiar.
    head.append(headText, closeBtn);

    // Owner: "aquí es donde nace la canción, es la cabeza de todo" (Val,
    // con captura del original) -- el header del prototipo trae Nombre de
    // Canción/Autor/BPM bien visibles, y Val marcó que faltaban. Son los
    // mismos project.title/project.author/project.bpm reales (no un campo
    // suelto): esto lee y escribe la MISMA canción que ya gobierna el
    // resto del DAW, vía los getters/setters nuevos del bridge.
    const bridge = window.Studio936AppBridge;
    const metaBar = document.createElement('div');
    metaBar.className = 's936pg-big-meta';
    const titleField = document.createElement('div');
    titleField.className = 's936pg-meta-field s936pg-meta-title';
    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.placeholder = 'Nombre de Canción';
    titleInput.value = bridge?.getTitle?.() || '';
    titleInput.addEventListener('change', () => bridge?.setTitle?.(titleInput.value));
    titleField.appendChild(titleInput);
    const authorField = document.createElement('div');
    authorField.className = 's936pg-meta-field s936pg-meta-author';
    const authorInput = document.createElement('input');
    authorInput.type = 'text';
    authorInput.placeholder = 'Autor';
    authorInput.value = bridge?.getAuthor?.() || '';
    authorInput.addEventListener('change', () => bridge?.setAuthor?.(authorInput.value));
    authorField.appendChild(authorInput);
    const bpmField = document.createElement('div');
    bpmField.className = 's936pg-meta-field';
    const bpmLabel = document.createElement('span');
    bpmLabel.textContent = 'BPM:';
    const bpmInput = document.createElement('input');
    bpmInput.type = 'number';
    bpmInput.className = 's936pg-meta-bpm-input';
    bpmInput.min = '40'; bpmInput.max = '240';
    const C = window.Studio936Compas, shown = (b) => Math.round(C.vista(b) * 10) / 10; bpmInput.value = shown(bridge?.getBpm?.() || 95);
    bpmInput.addEventListener('change', () => bridge?.setBPM?.(C.real(Number(bpmInput.value) || 95)));
    bpmField.append(bpmLabel, bpmInput);
    metaBar.append(titleField, authorField, bpmField);

    // Panel de acciones 2x2, igual al actionPanel del prototipo.
    const actions = document.createElement('div');
    actions.className = 's936pg-big-actions';
    const recBtn = document.createElement('button');
    recBtn.type = 'button';
    recBtn.className = 's936pg-actbtn rec';
    recBtn.textContent = '🎤 Cantar la melodía';
    const keysBtn = document.createElement('button');
    keysBtn.type = 'button';
    keysBtn.className = 's936pg-actbtn rec';
    keysBtn.textContent = '🎹 Tocarla en mi teclado';
    keysBtn.title = 'Con tu teclado conectado por USB o por el Flow 8';
    keysBtn.onclick = () => window.Studio936Teclado.open({ key: sectionKey });
    const uploadBtn = document.createElement('label');
    uploadBtn.className = 's936pg-actbtn upload';
    uploadBtn.textContent = '✨ Subir una canción (IA)';
    const uploadInput = document.createElement('input');
    uploadInput.type = 'file';
    uploadInput.accept = 'audio/*';
    uploadInput.hidden = true;
    uploadInput.onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file) { await transcribeAudioWithAI(file); reloadParts(); renderSectionsList(); mountAllSections(); }
    };
    uploadBtn.appendChild(uploadInput);
    const chordsBtn = document.createElement('button');
    chordsBtn.type = 'button';
    chordsBtn.className = 's936pg-actbtn chords';
    chordsBtn.textContent = '🎸 Acordes sugeridos';
    chordsBtn.title = 'Ver qué acordes le quedan a la melodía. Tú eliges cuáles usar';
    // Owner: en el prototipo, "Auto-Acordes" corre sobre AppState.sections
    // ENTERO (todas las secciones de una), no una sola -- acá igual.
    chordsBtn.onclick = () => window.Studio936Acordes?.open();
    const vibeBtn = document.createElement('button');
    vibeBtn.type = 'button';
    vibeBtn.className = 's936pg-actbtn vibe';
    vibeBtn.textContent = '🧑‍🚀 Analizar Vibe';
    vibeBtn.onclick = () => showOidoModal('🧑‍🚀', 'Analizar Vibe', analyzeVibeAllText(), true);
    vibeBtn.style.gridColumn = '1 / -1';
    actions.append(recBtn, keysBtn, uploadBtn, chordsBtn, vibeBtn);

    // Owner: "los 4 botones estaban muy grandes, ponerlos a la izquierda...
    // al lado subes todas las notas del pentagrama bien distribuidos" (Val,
    // con captura) -- en el prototipo original actionPanel y LETRA Y
    // COMPASES viven en la MISMA columna angosta de la izquierda (un
    // <aside> apilado), no en una fila propia de ancho completo; yo los
    // había puesto arriba de las dos columnas, ocupando todo el ancho, lo
    // que dejaba a los botones enormes y el pentagrama con menos alto útil
    // del que en realidad tiene disponible. Corregido: acciones + LETRA Y
    // COMPASES apiladas en la columna izquierda angosta; el pentagrama pasa
    // a ocupar todo el alto disponible al lado.
    const leftCol = document.createElement('div');
    leftCol.className = 's936pg-big-leftcol';
    leftCol.appendChild(actions);

    // Columnas: [acciones + LETRA Y COMPASES] (izquierda) + pentagrama (derecha).
    const columns = document.createElement('div');
    columns.className = 's936pg-big-columns';

    const lyricsPanel = document.createElement('aside');
    lyricsPanel.className = 's936pg-big-lyricspanel';
    const lyricsHead = document.createElement('div');
    lyricsHead.className = 's936pg-big-panelhead';
    lyricsHead.textContent = 'LETRA Y COMPASES';
    const lyricsList = document.createElement('div');
    lyricsList.className = 's936pg-big-lyriclist';
    const addSectionBtn = document.createElement('button');
    addSectionBtn.type = 'button';
    addSectionBtn.className = 's936pg-add-section';
    addSectionBtn.textContent = '+ Añadir Sección';
    addSectionBtn.onclick = openAddSectionModal;
    lyricsPanel.append(lyricsHead, lyricsList, addSectionBtn);
    leftCol.appendChild(lyricsPanel);

    const scorePanel = document.createElement('div');
    scorePanel.className = 's936pg-big-scorepanel';
    const scoreHead = document.createElement('div');
    scoreHead.className = 's936pg-big-scorehead';
    const scoreTitle = document.createElement('span');
    scoreTitle.className = 's936pg-big-scoretitle';
    scoreTitle.innerHTML = PENTAGRAM_ICON_SVG + ' LETRA Y MELODÍA <small>(Haz clic para dibujar)</small>';
    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 's936pg-big-playbtn';
    playBtn.textContent = '▶ PLAY';
    playBtn.onclick = () => playAllSections(playBtn);
    const figures = document.createElement('div');
    figures.className = 's936pg-big-figures';
    const keyBtn = document.createElement('button');
    keyBtn.type = 'button';
    keyBtn.className = 's936pg-big-iconbtn';
    keyBtn.textContent = '🔑';
    keyBtn.title = 'Configurar API Key de Gemini';
    keyBtn.onclick = openApiKeyPrompt;
    const printBtn = document.createElement('button');
    printBtn.type = 'button';
    printBtn.className = 's936pg-big-iconbtn';
    printBtn.textContent = '🖨️';
    printBtn.title = 'Imprimir partitura (próximo cambio)';
    printBtn.onclick = () => alert('Imprimir partitura: próximo cambio.');
    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 's936pg-big-iconbtn';
    exportBtn.textContent = '📤';
    exportBtn.title = 'Exportar proyecto (próximo cambio)';
    exportBtn.onclick = () => alert('Exportar proyecto DAW: próximo cambio.');
    // El mismo instrumento de la fila: cambiarlo aquí lo cambia allá. El de arriba es el de los acordes.
    const instSel = window.Studio936TrackRecorder?.guideSoundButton?.('s936pg-big-inst') || '';
    scoreHead.append(scoreTitle, playBtn, instSel, figures, keyBtn, printBtn, exportBtn);

    const scoreBody = document.createElement('div');
    scoreBody.className = 's936pg-big-scorebody';

    scorePanel.append(scoreHead, scoreBody);
    columns.append(leftCol, scorePanel);
    card.append(head, metaBar, columns);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);

    // Owner: "debe salir posicionada como al inicio de los canales... no
    // debe tapar el control de los botones de los canales... pero debe
    // reemplazar toda la ventana de los canales, pegada hasta el último
    // lado" (Val) -- si la Vista Continua está en pantalla, el Editor se
    // ancla en esa misma posición (empieza después de la columna fija de
    // controles de canal, ".s936-ch-cont-headerspacer", 320px), en vez de
    // flotar centrado tapando toda la app.
    // Owner, ronda siguiente: "quedó muy colapsada... tiene que quedar
    // hasta abajo para que yo vea todo lo que tengo en la canción... como
    // un inspector de un workflow maker... sale la ventana desde el lado
    // derecho en la misma posición que la tiene... repasaría casi toda la
    // vista del DAW" (Val, por voz) -- el alto ya NO se limita a la cajita
    // corta de ".s936-ch-body" (bastaba para 1-2 filas y cortaba el resto);
    // ahora usa casi todo el alto de la ventana del DAW, de arriba a abajo,
    // como una hoja de partitura completa. Si esa ventana no está visible
    // (otra pestaña del DAW activa), se cae de vuelta a la tarjeta
    // centrada de siempre.
    function applyDockPosition() {
      try {
        const viewport = document.querySelector('.s936-ch-cont-viewport');
        const panel = viewport && (viewport.closest('.s936-ch-body') || viewport.parentElement);
        const panelRect = panel && panel.getBoundingClientRect();
        const spacer = viewport && viewport.querySelector('.s936-ch-cont-headerspacer');
        const spacerW = spacer ? spacer.getBoundingClientRect().width : 0;
        if (!panelRect || panelRect.width < 240 || panelRect.height <= 0) throw new Error('no-dock-target');
        const wasDocked = backdrop.classList.contains('is-docked');
        // Owner, por voz: "hay que subir un poquitito más todo el frame del
        // editor para que tape las notas de arriba que tenía yo abiertas y
        // no se vean dobles notas de pentagrama" (Val) -- ".s936-ch-body"
        // (el área de canales en sí) empieza JUSTO debajo de
        // ".s936-ch-head" (el header con el selector de vista + la barra de
        // Figura recién anclada ahí) -- si el Editor solo cubría desde el
        // body, ese header con su fila de Vista Continua quedaba visible
        // por encima, mostrando dos pentagramas a la vez (el inline de
        // Vista Continua y el del Editor). Se extiende el borde superior
        // hasta el header (si existe como hermano directo del body), para
        // que no quede ningún resto visible por arriba.
        const headSibling = panel && panel.previousElementSibling;
        const headRect = headSibling && headSibling.classList.contains('s936-ch-head') ? headSibling.getBoundingClientRect() : null;
        const left = panelRect.left + spacerW;
        const top = headRect ? headRect.top : panelRect.top;
        const width = panelRect.right - left;
        const height = Math.max(320, window.innerHeight - 12 - top);
        backdrop.classList.add('is-docked');
        card.style.position = 'fixed';
        card.style.left = Math.round(left) + 'px';
        card.style.top = Math.round(top) + 'px';
        card.style.width = Math.round(width) + 'px';
        card.style.height = Math.round(height) + 'px';
        if (!wasDocked) {
          // Owner: "sale la ventana desde el lado derecho... como si yo
          // abriera una hoja de un libro" (Val) -- solo la PRIMERA vez que
          // se ancla entra deslizándose desde el borde derecho; en cada
          // recalculo posterior (resize de ventana) se queda quieta en su
          // nuevo lugar, sin repetir la animación.
          card.style.transition = 'none';
          card.style.transform = 'translateX(100%)';
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              card.style.transition = 'transform .32s cubic-bezier(.22,.85,.28,1)';
              card.style.transform = 'translateX(0)';
            });
          });
        }
      } catch (_) {
        backdrop.classList.remove('is-docked');
        card.style.position = '';
        card.style.left = '';
        card.style.top = '';
        card.style.width = '';
        card.style.height = '';
        card.style.transition = '';
        card.style.transform = '';
      }
    }
    function onWindowResize() { applyDockPosition(); mountAllSections(); }
    function closeEditor() {
      window.removeEventListener('resize', onWindowResize);
      // Owner: "al cerrarse salvaría o miraría si lo que yo cambié pasa a
      // la plantilla del DAW" (Val) -- título/autor/BPM/acordes/notas ya se
      // guardan en vivo apenas cambian, pero al cerrar se fuerza un último
      // refresco completo de Vista Continua, sin depender de que el campo
      // enfocado haya disparado su "change" todavía.
      try { bridge?.setTitle?.(titleInput.value); bridge?.setAuthor?.(authorInput.value); bridge?.setBPM?.(C.real(Number(bpmInput.value) || 95)); } catch (_) {}
      try { window.dispatchEvent(new CustomEvent('studio936:section-chords-updated', { detail: { full: true } })); } catch (_) {}
      if (backdrop.classList.contains('is-docked')) {
        card.style.transition = 'transform .22s ease-in';
        card.style.transform = 'translateX(100%)';
        setTimeout(() => backdrop.remove(), 220);
      } else {
        backdrop.remove();
      }
    }
    closeBtn.onclick = closeEditor;
    backdrop.addEventListener('mousedown', (e) => { if (e.target === backdrop) closeEditor(); });
    window.addEventListener('resize', onWindowResize);

    figures.append(...figureButtons());

    // Owner: "tal como está ahí abajo" (Val, con captura del HTML real) --
    // el prototipo dibuja TODAS las secciones como sistemas apilados, cada
    // uno con su propia clave (es una partitura real: cada sistema nuevo
    // lleva su clave) y su "[ Nombre ]" arriba -- no una sola sección a la
    // vez. Esto arma esa misma hoja de trabajo completa.
    // Owner: "el estándar es 4 compases por sesión [línea]" (Val, con
    // captura del HTML real) -- el prototipo parte cada sección en filas
    // de 4 compases (cada una con su propia clave y compás 4/4, números de
    // compás arriba), no una sola línea larga con todos los compases de la
    // sección de corrido.
    const MEASURES_PER_ROW = 4;
    // Owner: "los cuatro compases se deben ver plenos en la ventana no debe
    // haber scroll hacia el lado, eso debe ser como una hoja de
    // composición" (Val) -- una escala fija (1.6) dibujaba cada fila de 4
    // compases más ancha que el panel real (512px/compás x 4 = 2048px),
    // forzando scroll horizontal. En vez de una escala fija, se calcula al
    // vuelo a partir del ancho REAL disponible del panel, para que 4
    // compases llenen justo la ventana visible, sin sobrar ni recortarse.
    function computeRowGeo() {
      const PADDING_ALLOWANCE = 32; // .s936pg-big-scorebody{padding:16px} (izq+der)
      const avail = Math.max(240, scoreBody.clientWidth - PADDING_ALLOWANCE);
      const scale = avail / (PX_PER_BAR * MEASURES_PER_ROW);
      return makeGeo(scale);
    }
    // El mismo filtro del Chart: aquí también se trabaja solo la parte escogida.
    const listed = () => parts.map((p, i) => ({ key: computeInstanceKeyForPart(parts, i), section: p.section, type: p.type, bars: p.bars, label: p.label || labelForType(p.section) }));
    const seenKeys = () => { const l = listed(); return new Set((window.Studio936Secciones ? window.Studio936Secciones.pick(l) : l).map((p) => p.key)); };
    const onFilter = () => { if (!document.body.contains(backdrop)) { window.removeEventListener('studio936:secciones', onFilter); return; } renderSectionsList(); mountAllSections(); scoreBody.scrollTop = 0; lyricsList.scrollTop = 0; };
    window.addEventListener('studio936:secciones', onFilter);
    function mountAllSections() {
      const geo = computeRowGeo();
      scoreBody.innerHTML = '';
      if (!parts.length) return;
      const seen = seenKeys();
      parts.forEach((part, idx) => {
        const key = computeInstanceKeyForPart(parts, idx); if (!seen.has(key)) return;
        const bars = Math.max(1, Number(part.bars) || 4);
        const sys = document.createElement('div');
        sys.className = 's936pg-score-system';
        sys.dataset.sectionIdx = String(idx);
        const label = document.createElement('div');
        label.className = 's936pg-score-seclabel';
        label.textContent = '[ ' + (part.label || labelForType(part.section)) + ' ]';
        sys.appendChild(label);
        for (let rowStart = 0; rowStart < bars; rowStart += MEASURES_PER_ROW) {
          const rowBars = Math.min(MEASURES_PER_ROW, bars - rowStart);
          const rowHeight = Math.round(VOZ_ROW_HEIGHT * geo.scale);
          const canvas = document.createElement('canvas');
          canvas.className = 's936pg-canvas';
          canvas.style.width = (geo.pxPerBar * rowBars) + 'px';
          canvas.style.height = rowHeight + 'px';
          canvas.style.display = 'block';
          canvas.style.marginBottom = '10px';
          canvas.title = 'Letra y melodía: clic para poner o quitar una nota';
          sys.appendChild(canvas);
          function redraw() {
            drawPentagram(canvas, getNotes(key), rowBars, geo, {
              width: geo.pxPerBar * rowBars, height: rowHeight,
              sectionKey: key, drawClef: true, drawTimeSig: rowStart === 0, showBarNumbers: true, barOffset: rowStart
            });
            // Owner: "las notas están en el pentagrama pero no está
            // activada la casilla del texto en el lado izquierdo" (Val) --
            // un clic acá (poner/quitar nota) redibujaba solo este canvas;
            // la grilla LETRA Y COMPASES de esta misma sección se refresca
            // también, para que quede sincronizada al toque, sin esperar a
            // que otra acción fuerce un renderSectionsList() completo.
            const ref = lyricGridRefs[key];
            if (ref) buildLyricGrid(ref.el, key, ref.bars, () => mountAllSections());
          }
          attachClickHandler(canvas, key, rowBars, redraw, geo, rowStart);
          onGuide(canvas, key, redraw);
          redraw();
        }
        scoreBody.appendChild(sys);
      });
      // Owner: el ancho real puede cambiar apenas se termina de montar
      // (aparece/desaparece la barra de scroll vertical según cuántas
      // secciones entren) -- se vuelve a medir una vez montado y, si
      // cambió de verdad, se reconstruye ya con el ancho final correcto
      // (misma idea de doble pasada que ya usa la fila en línea de Vista
      // Continua para cerrar el hueco entre secciones).
      requestAnimationFrame(() => {
        const fresh = computeRowGeo();
        if (Math.abs(fresh.pxPerBar - geo.pxPerBar) > 1) mountAllSections();
      });
    }

    // Owner: "▶ PLAY" del prototipo reproduce LA CANCIÓN COMPLETA de
    // corrido (todas las secciones, en orden), no una sección aislada.
    let _allPlayTimer = null;
    let _allPlayNotes = [];
    function stopAllSections(btn) {
      clearInterval(_allPlayTimer); _allPlayTimer = null;
      _allPlayNotes.forEach((n) => n && n.stop()); _allPlayNotes = [];
      btn.textContent = '▶ PLAY'; btn.classList.remove('is-playing');
    }
    function playAllSections(btn) {
      if (_allPlayTimer) { stopAllSections(btn); return; }
      let barOffset = 0;
      const allNotes = [];
      parts.forEach((part, idx) => {
        const key = computeInstanceKeyForPart(parts, idx);
        const bars = Math.max(1, Number(part.bars) || 4);
        getNotes(key).forEach((n) => allNotes.push({ midi: n.midi, duration: n.duration, globalBeat: (n.bar + barOffset) * tiempos() + n.beat }));
        barOffset += bars;
      });
      allNotes.sort((a, b) => a.globalBeat - b.globalBeat);
      if (!allNotes.length) return;
      const bpm = Number(window.Studio936AppBridge?.getBpm?.()) || 95;
      const secPerBeat = 60 / bpm;
      btn.textContent = '⏹ STOP'; btn.classList.add('is-playing');
      // Cada nota se agenda en el reloj de audio, contando siempre desde el
      // inicio: un retraso de la pantalla no corre el ritmo ni se acumula.
      const ctx = getAudioCtx(), firstBeat = allNotes[0].globalBeat, LOOKAHEAD = 0.6;
      let i = 0, t0 = 0, endAt = 0;
      const step = () => {
        if (!document.body.contains(btn)) { stopAllSections(btn); return; }
        if (ctx.state !== 'running') return; // el navegador todavía está abriendo el audio
        if (!t0) t0 = ctx.currentTime + 0.1;
        while (i < allNotes.length) {
          const n = allNotes[i], at = t0 + (n.globalBeat - firstBeat) * secPerBeat;
          if (at > ctx.currentTime + LOOKAHEAD) break;
          const dur = n.duration * secPerBeat;
          _allPlayNotes.push(playNote(n.midi, dur, at));
          if (_allPlayNotes.length > 24) _allPlayNotes.shift();
          endAt = Math.max(endAt, at + dur); i++;
        }
        if (i >= allNotes.length && ctx.currentTime > endAt) stopAllSections(btn);
      };
      _allPlayTimer = setInterval(step, 50);
      step();
    }

    // Owner: "Analizar Vibe" también corre sobre la canción entera en el
    // prototipo (no una sección aislada).
    function analyzeVibeAllText() {
      let totalNotes = 0, minorish = 0, totalChords = 0;
      parts.forEach((part, idx) => {
        const key = computeInstanceKeyForPart(parts, idx);
        const bars = Math.max(1, Number(part.bars) || 4);
        totalNotes += getNotes(key).length;
        const chords = computeChordsForSection(key, bars) || [];
        totalChords += chords.length;
        minorish += chords.filter((c) => /m(?!aj)/.test(c.name)).length;
      });
      if (!totalNotes) return 'Todavía no hay notas en la canción para analizar.';
      const bpm = Number(window.Studio936AppBridge?.getBpm?.()) || 95;
      const mood = totalChords && minorish > totalChords / 2 ? 'introspectivo / melancólico' : 'luminoso / positivo';
      const energy = bpm >= 120 ? 'alta energía' : bpm >= 90 ? 'energía media' : 'energía baja, calmado';
      return 'Vibe detectado en toda la canción: ' + mood + ', ' + energy + ' (' + bpm + ' BPM).';
    }

    recBtn.onclick = () => { closeEditor(); window.Studio936Cantalo.open({ lane: 'guia', key: sectionKey || computeInstanceKeyForPart(parts, 0) }); };

    let _undoRemove = null;
    function persistParts(opts) {
      const removed = commitStructure(_structureSnap, parts, opts);
      _structureSnap = snapshotStructure(parts);
      _undoRemove = null;
      writeStructureParts(parts);
      try { window.dispatchEvent(new CustomEvent('studio936:section-chords-updated', { detail: { full: true } })); } catch (_) {}
      return removed;
    }

    // Owner: el 🎼 de cada tarjeta ya no "cambia de sección" (ahora se ven
    // TODAS a la vez) -- se convierte en un salto directo a su sistema en
    // la hoja de la derecha.
    function scrollToSection(idx) {
      const sys = scoreBody.querySelector('[data-section-idx="' + idx + '"]');
      if (sys) sys.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Owner: "LETRA Y COMPASES" -- una tarjeta por sección REAL, calcada
    // del prototipo (nombre editable, ↻ x2 para duplicar -- misma
    // convención de "Coro"/"Coro BIS" que ya usa el resto de la app --,
    // compases, subir/bajar, borrar), con su propia grilla de letra debajo.
    function buildSectionCard(part, idx) {
      const block = document.createElement('div');
      block.className = 's936pg-secblock';
      const header = document.createElement('div');
      header.className = 's936pg-sec-header';

      const moves = document.createElement('div');
      moves.className = 's936pg-sec-moves';
      const upBtn = document.createElement('button');
      upBtn.type = 'button'; upBtn.textContent = '▲'; upBtn.disabled = idx === 0 || seenKeys().size < parts.length;
      upBtn.onclick = () => {
        [parts[idx - 1], parts[idx]] = [parts[idx], parts[idx - 1]];
        persistParts(); renderSectionsList(); mountAllSections();
      };
      const downBtn = document.createElement('button');
      downBtn.type = 'button'; downBtn.textContent = '▼'; downBtn.disabled = idx === parts.length - 1 || seenKeys().size < parts.length;
      downBtn.onclick = () => {
        [parts[idx + 1], parts[idx]] = [parts[idx], parts[idx + 1]];
        persistParts(); renderSectionsList(); mountAllSections();
      };
      moves.append(upBtn, downBtn);

      const nameWrap = document.createElement('div');
      nameWrap.className = 's936pg-sec-namewrap';
      const bracketL = document.createElement('span'); bracketL.textContent = '[';
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 's936pg-sec-name';
      nameInput.value = part.label || labelForType(part.section);
      nameInput.addEventListener('change', () => {
        part.label = nameInput.value.trim() || labelForType(part.section);
        persistParts();
        mountAllSections();
      });
      const bracketR = document.createElement('span'); bracketR.textContent = ']';
      nameWrap.append(bracketL, nameInput, bracketR);

      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 's936pg-sec-dup';
      dupBtn.textContent = '↻ x2';
      dupBtn.title = 'Duplicar esta sección (queda como "BIS", copia la melodía y la letra, y comparte los mismos acordes)';
      dupBtn.onclick = () => {
        const copy = Object.assign({}, part);
        parts.splice(idx + 1, 0, copy);
        persistParts({ copies: new Map([[copy, part]]) }); renderSectionsList(); mountAllSections();
      };

      const barsSelect = document.createElement('select');
      barsSelect.className = 's936pg-sec-bars';
      const barOptions = [2, 4, 8, 12, 16], currentBars = Math.max(1, Number(part.bars) || 4);
      if (!barOptions.includes(currentBars)) barOptions.push(currentBars);
      barOptions.sort((a, b) => a - b).forEach((n) => {
        const opt = document.createElement('option');
        opt.value = String(n); opt.textContent = n + ' Cmp';
        if (currentBars === n) opt.selected = true;
        barsSelect.appendChild(opt);
      });
      barsSelect.addEventListener('change', () => {
        part.bars = Number(barsSelect.value) || 4;
        persistParts(); renderSectionsList(); mountAllSections();
      });

      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 's936pg-sec-view';
      viewBtn.textContent = '🎼';
      viewBtn.title = 'Ir al pentagrama de esta sección';
      viewBtn.onclick = () => scrollToSection(idx);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 's936pg-sec-del';
      delBtn.textContent = '🗑';
      delBtn.title = 'Borrar esta sección';
      delBtn.onclick = () => {
        if (parts.length <= 1) { alert('La canción necesita al menos una sección.'); return; }
        if (!window.confirm('¿Borrar la sección "' + (part.label || labelForType(part.section)) + '"? Esto la quita del arreglo.')) return;
        parts.splice(idx, 1);
        const removed = persistParts();
        _undoRemove = { part, idx, removed };
        renderSectionsList(); mountAllSections();
      };

      header.append(moves, nameWrap, viewBtn, dupBtn, barsSelect, delBtn);
      block.appendChild(header);

      const grid = document.createElement('div');
      grid.className = 's936pg-sec-lyricgrid';
      const key = computeInstanceKeyForPart(parts, idx);
      const bars = Math.max(1, Number(part.bars) || 4);
      lyricGridRefs[key] = { el: grid, bars };
      buildLyricGrid(grid, key, bars, () => mountAllSections());
      block.appendChild(grid);

      block.addEventListener('click', (e) => {
        if (e.target === block || e.target === header) scrollToSection(idx);
      });

      return block;
    }

    const filterRow = document.createElement('div'); filterRow.className = 's936pg-big-filter'; metaBar.after(filterRow);
    function renderSectionsList() {
      lyricsList.innerHTML = ''; filterRow.replaceChildren(); if (window.Studio936Secciones) filterRow.append(window.Studio936Secciones.bar(listed()));
      if (_undoRemove) {
        const { part, idx, removed } = _undoRemove;
        const bar = document.createElement('div');
        bar.className = 's936pg-undobar';
        const text = document.createElement('span');
        text.textContent = 'Quitaste "' + (part.label || labelForType(part.section)) + '"';
        const undoBtn = document.createElement('button');
        undoBtn.type = 'button';
        undoBtn.className = 's936pg-undo';
        undoBtn.textContent = '↩ Deshacer';
        undoBtn.onclick = () => {
          parts.splice(Math.min(idx, parts.length), 0, part);
          persistParts({ restore: removed }); renderSectionsList(); mountAllSections();
        };
        bar.append(text, undoBtn);
        lyricsList.appendChild(bar);
      }
      if (!parts.length) {
        const empty = document.createElement('div');
        empty.className = 's936pg-sec-empty';
        empty.textContent = 'Esta canción todavía no tiene secciones. Usá "+ Añadir Sección" para crear la primera.';
        lyricsList.appendChild(empty);
        return;
      }
      const seen = seenKeys(); parts.forEach((part, idx) => { if (seen.has(computeInstanceKeyForPart(parts, idx))) lyricsList.appendChild(buildSectionCard(part, idx)); });
    }

    // Owner: "+ Añadir Sección" -- mismo modal simple del prototipo
    // (Nombre + Compases, Cancelar/Crear), no un formulario de tipos nuevo.
    function openAddSectionModal() {
      const modalBackdrop = document.createElement('div');
      modalBackdrop.className = 's936pg-modal-backdrop';
      const modalCard = document.createElement('div');
      modalCard.className = 's936pg-modal-card s936pg-addsec-card';
      modalCard.innerHTML =
        '<div class="s936pg-modal-title" style="text-align:left">Añadir Nueva Sección</div>' +
        '<div class="s936pg-key-field"><label>Nombre</label><input type="text" value="Verso" /></div>' +
        '<div class="s936pg-key-field"><label>Compases</label>' +
        '<select><option value="2">2 Compases</option><option value="4" selected>4 Compases</option>' +
        '<option value="8">8 Compases</option><option value="12">12 Compases</option><option value="16">16 Compases</option></select></div>' +
        '<div class="s936pg-key-actions"><button type="button" class="s936pg-key-cancel">Cancelar</button><button type="button" class="s936pg-key-save">Crear</button></div>';
      const nameInput = modalCard.querySelector('input');
      const barsSelect = modalCard.querySelector('select');
      modalCard.querySelector('.s936pg-key-cancel').onclick = () => modalBackdrop.remove();
      modalCard.querySelector('.s936pg-key-save').onclick = () => {
        const name = nameInput.value.trim() || 'Sección';
        const bars = Number(barsSelect.value) || 4;
        const type = inferSectionType(name);
        const used = new Set(parts.map((p) => p.section));
        let key = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '') || 'seccion';
        let n = 2;
        while (used.has(key)) { key = key.replace(/\d+$/, '') + n; n++; }
        const newPart = { section: key, label: name, bars, repeat: 1, independent: true, type };
        parts.push(newPart);
        persistParts();
        renderSectionsList();
        mountAllSections();
        modalBackdrop.remove();
        scrollToSection(parts.length - 1);
      };
      modalBackdrop.appendChild(modalCard);
      document.body.appendChild(modalBackdrop);
      nameInput.focus();
      nameInput.select();
    }

    title.textContent = '🎼 ' + (bridge?.getTitle?.() || 'Canción');
    applyDockPosition();
    renderSectionsList();
    mountAllSections();
    if (initialIdx > 0) requestAnimationFrame(() => scrollToSection(initialIdx));
  }

  // Owner: "debe tener un icono de pentagrama limpio SVG" (Val) -- el
  // emoji 🎼 no combinaba con los íconos reales (SVG) del resto de la app.
  // Un pentagrama de 5 líneas + dos notas, en el mismo tono cian de los
  // demás íconos de la barra superior.
  const PENTAGRAM_ICON_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0">' +
    '<line x1="1" y1="6" x2="23" y2="6" stroke="#5eead4" stroke-width="1.4"/>' +
    '<line x1="1" y1="9.5" x2="23" y2="9.5" stroke="#5eead4" stroke-width="1.4"/>' +
    '<line x1="1" y1="13" x2="23" y2="13" stroke="#5eead4" stroke-width="1.4"/>' +
    '<line x1="1" y1="16.5" x2="23" y2="16.5" stroke="#5eead4" stroke-width="1.4"/>' +
    '<line x1="1" y1="20" x2="23" y2="20" stroke="#5eead4" stroke-width="1.4"/>' +
    '<circle cx="8.5" cy="16.5" r="2.1" fill="#5eead4"/>' +
    '<line x1="10.4" y1="16.5" x2="10.4" y2="6.5" stroke="#5eead4" stroke-width="1.3"/>' +
    '<circle cx="16.5" cy="13" r="2.1" fill="#5eead4"/>' +
    '<line x1="18.4" y1="13" x2="18.4" y2="3" stroke="#5eead4" stroke-width="1.3"/>' +
    '</svg>';

  function renderSectionPentagram(block, sectionKey, opts) {
    try {
      if (!block || !sectionKey) return;
      installStyles();
      const totalBars = Number(opts && opts.totalMeasures) || 0;
      if (!(totalBars > 0)) return;
      const sectionLabel = (opts && opts.sectionLabel) || sectionKey;

      // Owner: "el pentagrama debe iniciar en el mismo punto que el primer
      // tiempo del Chart" (Val, con captura) -- Chart/Lyric/Voz reservan
      // 320px de columna de controles SOLO en la primera sección de la
      // canción (arrIndex === 0) y las demás arrancan pegadas al borde;
      // el pentagrama no tenía ese mismo espaciador, así que su compás 1
      // quedaba corrido hacia la izquierda, debajo de esa columna, en vez
      // de alinear con el compás 1 real de Chart.
      const row = document.createElement('div');
      row.className = 's936pg-lanerow';
      if (!(opts && opts.hideLabelColumn)) {
        const spacer = document.createElement('div');
        spacer.className = 's936pg-labelspacer';
        // Owner: "no se debe llamar Pentagrama, esta es la Voz cantante"
        // (Val) -- este carril ES la voz (la melodía cantada, notada),
        // no un instrumento genérico aparte; se llama igual que la voz
        // real de siempre para que quede claro que es la misma cosa,
        // solo vista como partitura en vez de forma de onda.
        const iconBtn = document.createElement('button');
        iconBtn.type = 'button';
        iconBtn.className = 's936pg-lane-icon';
        if (window.Studio936Iconos) iconBtn.append(window.Studio936Iconos.art('letra')); else iconBtn.innerHTML = PENTAGRAM_ICON_SVG;
        iconBtn.dataset.name = 'Letra y melodía'; iconBtn.setAttribute('aria-label', 'Abrir el editor grande de letra y melodía');
        iconBtn.onclick = () => openBigEditor(sectionKey, totalBars, sectionLabel);
        const col = document.createElement('div');
        col.className = 's936pg-lane-col';
        const name = document.createElement('span');
        name.className = 's936pg-lane-name';
        name.textContent = 'Letra y melodía';
        // La misma barra se muda a la fila nueva en cada redibujo (así no se corta una grabación).
        ensureVozPanel();
        const top = document.createElement('div'); top.className = 's936pg-lane-top'; top.append(name);
        col.append(top, _vozPanelEl, _guide.volume);
        _guide.paint();
        spacer.append(iconBtn, col);
        row.appendChild(spacer);
      }

      const wrap = document.createElement('div');
      wrap.className = 's936pg-wrap';
      const canvas = document.createElement('canvas');
      canvas.className = 's936pg-canvas';
      // Owner: "las secciones se ven pero todo está pegado, no como está
      // ahora" (Val, con captura) -- Chart deja 10px de padding-right en
      // cada bloque de sección (.s936-ch-cont-block) antes de que arranque
      // el siguiente; en las filas de Chart no se nota (fondo oscuro
      // parejo), pero en el pentagrama esos 10px partían las líneas del
      // pentagrama en dos, con un corte visible justo en cada cambio de
      // sección. Se extiende el canvas esos mismos 10px para que las
      // líneas sigan de largo hasta pegar con el próximo -- los clics ahí
      // no hacen nada (quedan fuera de cualquier compás real).
      const canvasWidth = PX_PER_BAR * totalBars + BLOCK_TRAILING_GAP_PX;
      canvas.style.width = canvasWidth + 'px';
      canvas.title = 'Letra y melodía: clic para poner o quitar una nota';
      // Owner: "el botón Auto-Acorde... no debe estar encima del
      // pentagrama, un solo botón en el área de panel" (Val) -- estaba
      // flotando arriba del canvas en las 11 secciones, tapando el
      // pentagrama. Se saca de acá -- Auto-Acordes vive ahora junto al
      // Editor en el panel flotante único de Voz (ensureVozPanel), y corre
      // sobre TODA la canción (igual que el resto de los botones de ese
      // panel), no una sección aislada.
      wrap.append(canvas);
      row.appendChild(wrap);
      block.appendChild(row);
      const drawClef = !(opts && opts.hideLabelColumn);
      let fillWidth = canvasWidth;
      function redraw() { drawPentagram(canvas, getNotes(sectionKey), totalBars, DEFAULT_GEO, { sectionKey, drawClef, width: fillWidth, height: VOZ_ROW_HEIGHT }); }
      attachClickHandler(canvas, sectionKey, totalBars, redraw);
      attachSyllableEditor(canvas, sectionKey, totalBars, redraw);
      onGuide(canvas, sectionKey, redraw);
      redraw();
      // Owner: el +10px de arriba a veces no alcanzaba -- .s936pg-lanerow
      // (sin ancho propio) en realidad se estira para llenar TODO el ancho
      // real del bloque de Chart (que a veces es un poco más ancho que
      // compases*320px por redondeos de la regla de tiempo/otros carriles),
      // así que sobraba espacio real DESPUÉS del canvas. Este segundo paso
      // mide ese ancho real una vez que el layout ya está listo y estira
      // el canvas hasta ahí -- si por lo que sea todavía no se puede medir
      // bien, se queda con el dibujo ya correcto de arriba (nunca en
      // blanco, solo el corte volvería a su tamaño original de 10px).
      requestAnimationFrame(() => {
        try {
          const spacerWidth = (opts && opts.hideLabelColumn) ? 0 : 251;
          const available = row.getBoundingClientRect().width - spacerWidth;
          if (available > fillWidth + 1) {
            fillWidth = available;
            canvas.style.width = fillWidth + 'px';
            redraw();
          }
        } catch (_) {}
      });
      ensureFiguresToolbar();
    } catch (e) {
      console.error('[Pentagrama] renderSectionPentagram falló:', e);
    }
  }

  // Hoja por secciones: la melodía de los compases de un renglón, alineada con sus acordes.
  function renderSheetLine(row, sectionKey, { from, bars, cols, tone = 0 }) {
    installStyles();
    const wrap = document.createElement('div'), canvas = document.createElement('canvas'), geo = makeGeo(1);
    wrap.className = 's936-ch-sheetline'; canvas.style.height = VOZ_ROW_HEIGHT + 'px';
    canvas.title = 'Letra y melodía: clic para poner o quitar una nota';
    wrap.append(canvas); row.append(wrap);
    const redraw = () => {
      const width = wrap.clientWidth; if (!width) return;
      geo.pxPerBar = width / cols; canvas.style.width = geo.pxPerBar * bars + 'px';
      const notes = getNotes(sectionKey); drawPentagram(canvas, tone ? notes.map((n) => ({ ...n, midi: n.midi + tone })) : notes, bars, geo, { sectionKey, barOffset: from, width: geo.pxPerBar * bars, height: VOZ_ROW_HEIGHT });
    };
    attachClickHandler(canvas, sectionKey, bars, redraw, geo, from);
    attachSyllableEditor(canvas, sectionKey, bars, redraw, geo, from);
    onGuide(canvas, sectionKey, redraw, from, bars);
    new ResizeObserver(redraw).observe(wrap);
    ensureFiguresToolbar();
  }

  // Dónde cae en la hoja un momento de la canción, a la altura de esa nota. Lo usa la voz que se graba (js/mi-voz.js).
  function spot(canvas, key, bar, beat, midi) {
    const p = canvas._place, b = p ? bar - p.from : -1; if (!p || p.key !== key || b < 0 || b >= p.bars) return null; const { geo } = p, lead = b === 0 ? canvas._leadPx || 0 : 0;
    return { x: b * geo.pxPerBar + lead + beat * (geo.pxPerBar - lead) / tiempos() + 18 * geo.scale, y: geo.topPad + 5 * geo.lineGap - noteStep({ midi }, { octave: canvas._octave }) * geo.lineGap / 2 };
  }

  // Para papel (js/hoja.js): el mismo pentagrama, en tinta negra y nítido al imprimir.
  function paper(canvas, sectionKey, { from, bars, width, first, tone = 0 }) {
    const geo = makeGeo(1), notes = getNotes(sectionKey); geo.pxPerBar = width / bars; canvas.style.width = width + 'px'; canvas.style.height = VOZ_ROW_HEIGHT + 'px';
    drawPentagram(canvas, tone ? notes.map((n) => ({ ...n, midi: n.midi + tone })) : notes, bars, geo, { barOffset: from, width, height: VOZ_ROW_HEIGHT, dpr: 3, drawTimeSig: first });
    const g = canvas.getContext('2d'), im = g.getImageData(0, 0, canvas.width, canvas.height), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { d[i] = 20; d[i + 1] = 24; d[i + 2] = 26; d[i + 3] = Math.min(255, 255 * 1.3 * Math.pow(d[i + 3] / 255, .6)); } g.putImageData(im, 0, 0);
  }

  window.Studio936Pentagram = {
    CLEF,
    paper,
    renderSectionPentagram,
    renderSheetLine,
    spot,
    mountControls: (host) => { ensureVozPanel(); host.append(_vozPanelEl); _guide.paint(); },
    getNotes,
    setNotes,
    calculateChordForNotes,
    playNote,
    parts: songParts,
    transcribeAudioWithAI,
    openBigEditor,
    snapshotStructure,
    commitStructure,
    dockFiguresToolbar
  };
})();
