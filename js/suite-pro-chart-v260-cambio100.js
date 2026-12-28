// Studio 936 Composer - Chart View v2.5.9 Cambio 94 (ZOOM NO PERSISTE ENTRE VISITAS)
// 🎸 Click en el mástil → pone dedos → detecta acorde automáticamente
// 🎹 Click en teclas del piano → arma acorde → detecta automáticamente
// Cambio 94: el Chart ya no recupera el Zoom guardado en localStorage al
// cargar la página — consistente con el mismo cambio en structure.js, cada
// recarga empieza sin ninguna sección enfocada.
window.Studio936SuiteProChart = (() => {
  "use strict";
  const VERSION = "chart-v2.5.9-cambio-94";
  const STYLE_ID = "s936-chart-v259-cambio94";

  const INSTRUMENTS = [
    { id: "piano",   label: "Piano" },
    { id: "guitar",  label: "Guitarra" },
    { id: "ukulele", label: "Ukulele" },
    { id: "bass",    label: "Bajo" }
  ];

  // Cambio 18: el selector superior del Main es la fuente de verdad para la vista instrumental del Chart.
  const MAIN_TO_CHART_INSTRUMENT = {
    piano: "piano",
    epiano: "piano",
    organ: "piano",
    synth: "piano",
    sax: "piano",
    drums: "piano",
    guitar: "guitar",
    lead: "guitar",
    guitarsteel: "guitar",
    guitarelectric: "guitar",
    ukulele: "ukulele",
    bass: "bass",
    bajoSub: "bass", bajoAcido: "bass", bajoReese: "bass", bajoWobble: "bass"
  };

  function normalizeChartInstrumentId(value) {
    const raw = String(value || "").trim().toLowerCase();
    if (MAIN_TO_CHART_INSTRUMENT[String(value || "").trim()]) return MAIN_TO_CHART_INSTRUMENT[String(value).trim()];
    return MAIN_TO_CHART_INSTRUMENT[raw] || (INSTRUMENTS.some(i => i.id === raw) ? raw : "piano");
  }

  function chartInstrumentLabel(id) {
    return INSTRUMENTS.find(i => i.id === normalizeChartInstrumentId(id))?.label || "Piano";
  }

  function getMainInstrumentSelect() {
    return document.getElementById("instrumentSelect") || document.querySelector(".instrument-select");
  }

  function getMainSelectedChartInstrument() {
    const sel = getMainInstrumentSelect();
    return normalizeChartInstrumentId(sel?.value || window.Studio936AppBridge?.getEditorState?.()?.instrument || _chartInstrument || "piano");
  }

  // Cambio 105: el rastreo de "ya conecté esto" vivía en el propio
  // `container` — pero Suite Pro remonta el panel del Chart en un elemento
  // NUEVO cada vez que sales y vuelves a entrar (Estructura/Chart), así que
  // esta función nunca reconocía que ya había una escucha viva y agregaba
  // otra sobre el selector COMPARTIDO (#instrumentSelect), sin borrar la
  // anterior. Con el tiempo se acumulaban varias, cada una con su propio
  // `container` capturado (a veces uno ya viejo/desmontado) — al cambiar de
  // instrumento, todas disparaban a la vez y competían entre sí (a veces
  // ganaba una vieja con datos planos, a veces dos arrancaban el reproductor
  // casi juntas y se pisaban). Ahora el rastreo vive a nivel de módulo: solo
  // existe UNA escucha viva, siempre apuntando al contenedor más reciente.
  let _mainInstrumentChangeHandler = null;
  let _mainInstrumentChangeSelect = null;

  function bindMainInstrumentController(container, onChordEdit) {
    const sel = getMainInstrumentSelect();
    if (!container || !sel) return;
    if (_mainInstrumentChangeSelect && _mainInstrumentChangeHandler) {
      try { _mainInstrumentChangeSelect.removeEventListener("change", _mainInstrumentChangeHandler); } catch(_) {}
    }
    const handler = () => {
      const next = getMainSelectedChartInstrument();
      if (next === _chartInstrument) return;
      _chartInstrument = next;
      try { localStorage.setItem("s936_chart_inst_v1", next); } catch(_) {}
      render({ container, instrument: next, onChordEdit });
    };
    sel.addEventListener("change", handler);
    _mainInstrumentChangeSelect = sel;
    _mainInstrumentChangeHandler = handler;
  }

  let _chartInstrument = localStorage.getItem("s936_chart_inst_v1") || "piano";
  // Owner: "al lado izquierdo donde dice Compose, quiero que al darle
  // clic me llegue el DAW -- ese que está en una sola línea, ese es el
  // que quiero que me llegue de primeras". Vista Continua (una fila por
  // pista -- Chart/Lyric/tomas grabadas) arranca activa por defecto en
  // vez de Vista Bloques. Sigue viviendo solo en memoria (no
  // localStorage) -- el botón "Vista: Bloques/Continua" del header del
  // Chart la sigue alternando en cualquier momento.
  let _chartContinuousViewOn = true;
  // Hoja por secciones: la letra y la melodía bajo cada renglón (se recuerda si se esconde).
  let sheetMelody = true;
  try { sheetMelody = localStorage.getItem("s936_hoja_melodia_v1") !== "0"; } catch(_) {}
  // Cambio 261: estado del péndulo/karaoke de la vista continua — se
  // reconstruye en cada render() de esa vista; solo un listener activo a
  // la vez (se limpia el anterior antes de crear uno nuevo).
  let _contPlayheadRAF = null;
  let _contPlayheadCleanup = null;
  // Owner: "un canal se graba donde se necesite... si pasa de sección a
  // sección debe empalmar" -- track-recorder.js necesita los límites
  // reales (en segundos, con el BPM real) de cada sección de la canción
  // para poder partir una grabación larga en pedazos exactos por
  // sección al guardarla, sin hueco ni corte entre una y otra. Se llena
  // en cada render() de Vista Continua (mismo reloj plano que ya usa el
  // karaoke) y se expone via getSongSectionBoundaries() en la API
  // pública, más abajo.
  let _lastSongSectionBoundaries = [];
  // Owner: Val -- "tengo un diseño hecho para componer: compongo la
  // intro una vez y donde se repite ya sale igual (Coro/Coro BIS,
  // Pre-coro/Pre-coro BIS) -- eso está atado a la letra y no se puede
  // perder." Los acordes y la letra siguen exactamente así: se guardan
  // por TIPO de sección (SECTION_LYRICS_KEY, más abajo) y por eso
  // "BIS" siempre hereda lo compuesto en el original -- esto NO se
  // toca.
  // El bug real reportado ("grabo en Pre-coro y sale clonado en Pre-coro
  // BIS") es otra cosa: las TOMAS DE VOZ grabadas (track-recorder.js)
  // usaban esa MISMA llave de tipo para guardarse, así que dos
  // secciones que sólo COMPARTEN acordes/letra por diseño terminaban
  // también compartiendo, sin querer, el audio grabado -- que sí debe
  // ser independiente por cada ocurrencia (cada "Coro BIS" es su propia
  // toma, puede tener una voz distinta o ninguna).
  // Esta función da, para cada aparición real de una sección en el
  // arreglo, una llave única SOLO para lo que graba track-recorder.js
  // (tomas, canales reservados, mute/solo por canal) -- nunca para
  // acordes/letra. La primera aparición de cada tipo conserva la llave
  // vieja tal cual (ej. "chorus"), así que ninguna toma ya grabada se
  // pierde ni hay que migrar nada; solo las repeticiones (2da en
  // adelante) reciben una llave nueva y propia (ej. "chorus__occ1"),
  // arrancando vacías -- listas para grabar algo propio ahí.
  function computeSectionInstanceKey(arrangement, arrIndex) {
    const item = arrangement[arrIndex];
    if (item?._key) return item._key; // con partes escondidas, «Coro BIS» sigue siendo «Coro BIS»
    const type = item?.section || "";
    let occurrenceIndex = 0;
    for (let i = 0; i < arrIndex; i++) {
      if (arrangement[i]?.section === type) occurrenceIndex++;
    }
    return occurrenceIndex === 0 ? type : (type + "__occ" + occurrenceIndex);
  }
  // Owner: "si quiero grabar a continuación, posiciono el péndulo y no
  // graba a partir de ahí" -- posición real (en segundos de LA CANCIÓN)
  // de donde está el péndulo AHORA MISMO, se mueva a mano (arrastre,
  // seekFromClientX) o solo (tick(), durante el play). track-recorder.js
  // la usa para que "grabar" arranque de verdad desde ahí -- antes
  // siempre arrancaba del inicio de la sección "actual" del selector,
  // ignorando por completo a dónde se había arrastrado el péndulo.
  let _currentPendulumSongSec = 0;
  let _contScroll = 0;  // hasta dónde estaba corrida la vista lineal, para no perder el lugar al redibujar
  let _lineBars = 0;    // la misma posición, en compases: no se mueve al cambiar la velocidad
  let _songRun = null;  // con qué se arrancó la canción completa, para seguir desde otro punto
  let _activeBeatEl = null;
  let _activeBarEl = null;
  let _activeLyricWordEl = null; // Cambio 51: palabra de letra resaltada tipo karaoke
  let _playbackInterval = null;
  let _currentPlaybackPos = null;

  // Cambio 384 (color de chips): subido a nivel de módulo — antes vivía
  // solo adentro de renderContinuousTimelineView(); ahora también lo usa
  // openZoomSectionPicker() para pintar cada chip del color real de su
  // sección, en vez de un solo color genérico.
  const SECTION_COLORS = {
    intro: "#5DCAA5", verso: "#AFA9EC", verse: "#AFA9EC",
    prechorus: "#E8C468", "pre-ch": "#E8C468",
    chorus: "#F0997B", coro: "#F0997B",
    bridge: "#7BC3E8", intrl: "#7BC3E8", interlude: "#7BC3E8",
    outro: "#C99CE0"
  };
  const DEFAULT_SECTION_COLOR = "#8FA3A0";
  // Cambio 386: lista completa de secciones (sin filtrar), para el
  // popover de Zoom — ver dónde se llena, en renderContinuousTimelineView.
  let _lastFullArrangementForZoomPicker = [];


  // El filtro vive en js/secciones.js: es el mismo en bloques, en lineal y en el editor de la canción.
  const keyed = (list) => list.map((p) => ({ key: p.key, section: p.section, label: p.label }));
  function readFocusSection() {
    const all = keyed(_lastFullArrangementForZoomPicker), S = window.Studio936Secciones; if (!S || !S.some(all)) return null;
    const on = S.pick(all); return { active: true, keys: on.map((p) => p.key), sections: on.map((p) => p.section), section: on[0].section, label: on[0].label, labels: on.map((p) => p.label) };
  }

  // Cambio 384: setFocusSection ahora acepta UNA sección (string, como
  // siempre) O una LISTA de hasta 2 secciones (array) — Val pidió poder
  // hacer Zoom a una o dos secciones a la vez, vía un selector de chips.
  // Se guarda siempre como array internamente (_focusSection.sections);
  // el campo viejo .section (singular) se mantiene en el objeto SOLO para
  // no romper código externo que todavía lo lea (apunta al primero de la
  // lista), pero el filtro real usa .sections.
  // Cambio 386: se saca el tope de 2 — Val redefinió el modelo del
  // selector como "filtro por excepción" (todas prendidas por defecto,
  // vas apagando las que no querés ver), sin límite de cuántas quedan
  // encendidas a la vez.
  function setFocusSection(sectionOrList, info = {}) {
    const list = (Array.isArray(sectionOrList) ? sectionOrList : [sectionOrList])
      .map((s) => String(s || "").trim())
      .filter(Boolean);
    if (!list.length) return clearFocusSection();
    window.Studio936Secciones?.set(_lastFullArrangementForZoomPicker.filter((p) => !list.includes(p.section)).map((p) => p.key));
    return true;
  }

  function clearFocusSection() { window.Studio936Secciones?.set([]); return true; }
  window.addEventListener("studio936:secciones", () => {
    stopChartRhythmConsole({ stopAudio: true }); _lineBars = 0; _currentPendulumSongSec = 0; _contScroll = 0;
    const panel = getActiveChartPanel?.(); if (panel) render({ container: panel, instrument: _chartInstrument });
  });

  window.addEventListener("studio936:chart-focus-section", (ev) => {
    const detail = ev.detail || {};
    if (detail.section) setFocusSection(detail.sections || detail.section, detail);
  });
  window.addEventListener("studio936:chart-clear-focus-section", () => clearFocusSection());


  // ─── MAPAS DE NOTAS PARA INSTRUMENTOS ──────────────────────────────────
  const FRETBOARD_CONFIG = {
    guitar: {
      strings: ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'],
      open: [64, 59, 55, 50, 45, 40],
      frets: 23,
      label: 'Guitarra'
    },
    ukulele: {
      strings: ['A4', 'E4', 'C4', 'G4'],
      open: [69, 64, 60, 67],
      frets: 12,
      label: 'Ukulele'
    },
    bass: {
      strings: ['G2', 'D2', 'A1', 'E1'],
      open: [43, 38, 33, 28],
      frets: 12,
      label: 'Bajo'
    }
  };

  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  function midiToNote(midi) {
    const octave = Math.floor(midi / 12) - 1;
    const note = NOTE_NAMES[midi % 12];
    return note + octave;
  }

  function noteToMidi(note) {
    const m = note.match(/^([A-G][#b]?)(\d+)$/);
    if (!m) return null;
    const octave = parseInt(m[2]);
    const noteIndex = NOTE_NAMES.indexOf(m[1]);
    if (noteIndex === -1) return null;
    return (octave + 1) * 12 + noteIndex;
  }
  // ─── CAMBIO 8: MINI AUDIO INTERNO DEL CHART ─────────────────────────────
  let _popupAudioCtx = null;
  let _popupAudioTimers = [];
  let _popupAudioNodes = [];
  let _popupRhythmTimer = null;
  let _popupRhythmProvider = null;
  let _popupRhythmPercussion = false;
  let _popupRhythmStep = 0;

  // ─── CAMBIO 14: BRIDGE DE PRÁCTICA CHART ↔ MAIN ─────────────────────
  let _chartRhythmTimer = null;
  let _chartRhythmSteps = [];
  let _chartRhythmIndex = 0;
  // Cambio 411: true = se repite para siempre (comportamiento de
  // "Loop"); false = suena una vez y para al llegar al final
  // (comportamiento de "Play"). Antes no existía esta distinción — todo
  // usaba módulo, así que siempre se repetía sin parar.
  let _chartRhythmLoop = true;
  // Cambio 412: Mute/Solo por canal — Chart (acordes) y Lyric (letra),
  // cada uno independiente. Con un canal en Solo, los demás quedan
  // silenciados automáticamente.
  // Cambio 441: Mute vuelve (Val lo pidió de nuevo, en todos lados,
  // revirtiendo el Cambio 440) — combinado con volumen: el canal está
  // audible si NO está muteado Y el volumen no está en cero. Solo sigue
  // siendo el gate de más arriba (si hay Solo activo en cualquier
  // canal, los demás quedan afuera salvo que sean el que está en Solo).
  let _chartChannelMuted = false;
  let _chartChannelSolo = false;
  let _lyricChannelSolo = false;
  // Cambio 442: Mute de Lyric vuelve también — cosmético (ese canal
  // todavía no produce sonido propio), pero visible por consistencia.
  let _lyricChannelMuted = false;
  // Cambio 439: volumen de Chart SÍ es real (ver isChartChannelAudible
  // abajo); el de Lyric sigue siendo cosmético (ese canal todavía no
  // produce sonido propio).
  let _chartChannelVolume = 0.8;
  let _lyricChannelVolume = 0.8;
  function isChartChannelAudible() {
    const locallyAudible = !_chartChannelMuted && _chartChannelVolume > 0.02;
    const anySolo = _chartChannelSolo || _lyricChannelSolo;
    if (anySolo) return _chartChannelSolo && locallyAudible;
    return locallyAudible;
  }
  let _chartRhythmPulse = false;
  let _chartActiveStepEl = null;
  let _chartActiveRepeatEl = null;
  let _chartPracticeBridge = { source: "interno", started: false, harmonySink: false, bpm: 95, style: "" };
  // Cambio 102: recuerda las opciones de la última sesión de práctica
  // arrancada con éxito, para poder retomarla automáticamente si un
  // re-render (ej. cambio de instrumento) la apaga a medio camino.
  let _lastPracticeStartOptions = null;

  function getPopupAudioCtx() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!_popupAudioCtx) _popupAudioCtx = new Ctx();
    if (_popupAudioCtx.state === "suspended") {
      try { _popupAudioCtx.resume(); } catch(_) {}
    }
    return _popupAudioCtx;
  }

  function stopChartPopupAudio() {
    _popupAudioTimers.forEach(id => clearTimeout(id));
    _popupAudioTimers = [];
    if (_popupRhythmTimer) {
      clearInterval(_popupRhythmTimer);
      _popupRhythmTimer = null;
    }
    _popupRhythmProvider = null;
    _popupRhythmStep = 0;
    _popupAudioNodes.forEach(node => {
      try { node.stop(0); } catch(_) {}
      try { node.disconnect(); } catch(_) {}
    });
    _popupAudioNodes = [];
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (Number(midi) - 69) / 12);
  }

  function schedulePopupTone(midi, startOffset, duration, gainValue) {
    const n = Number(midi);
    if (!Number.isFinite(n)) return;
    if (playEngineNote(n, Math.max(0.05, Number(duration) || 0.22), Math.max(0.02, Number(gainValue) || 0.055), "triangle", startOffset)) return;
    const ctx = getPopupAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const start = now + Math.max(0, Number(startOffset) || 0);
    const dur = Math.max(0.05, Number(duration) || 0.22);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(midiToFreq(n), start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.002, gainValue || 0.055), start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.03);
    _popupAudioNodes.push(osc);

    const cleanup = setTimeout(() => {
      _popupAudioNodes = _popupAudioNodes.filter(n => n !== osc);
      try { osc.disconnect(); } catch(_) {}
      try { gain.disconnect(); } catch(_) {}
    }, Math.ceil((startOffset + dur + 0.18) * 1000));
    _popupAudioTimers.push(cleanup);
  }

  function schedulePopupPercussion(step, startOffset = 0) {
    const strong = (Number(step) || 0) % 4 === 0;
    if (playEngineClick(strong, startOffset)) return;
    const ctx = getPopupAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const start = now + Math.max(0, Number(startOffset) || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = strong ? "sine" : "square";
    osc.frequency.setValueAtTime(strong ? 82 : 1180, start);
    if (strong) {
      osc.frequency.exponentialRampToValueAtTime(46, start + 0.09);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(strong ? 0.09 : 0.022, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + (strong ? 0.16 : 0.045));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + (strong ? 0.18 : 0.06));
    _popupAudioNodes.push(osc);

    const cleanup = setTimeout(() => {
      _popupAudioNodes = _popupAudioNodes.filter(n => n !== osc);
      try { osc.disconnect(); } catch(_) {}
      try { gain.disconnect(); } catch(_) {}
    }, Math.ceil((startOffset + 0.24) * 1000));
    _popupAudioTimers.push(cleanup);
  }

  function normalizePopupMidis(midis) {
    return [...new Set((midis || [])
      .map(Number)
      .filter(m => Number.isFinite(m) && m >= 12 && m <= 108))]
      .sort((a, b) => a - b);
  }

  function getMainAudioCtx() {
    return window.__studio936AudioCtx || null;
  }

  function hasMainAudioEngine() {
    const Audio = window.Studio936AudioEngine;
    return !!(Audio && typeof Audio.playNote === "function" && typeof Audio.resumeAudio === "function" && getMainAudioCtx());
  }

  function mainEngineWhen(offset = 0) {
    const ctx = getMainAudioCtx();
    return ctx ? ctx.currentTime + Math.max(0, Number(offset) || 0) : undefined;
  }

  function playEngineNote(midi, duration = 0.22, gain = 0.05, type = "triangle", offset = 0) {
    const n = Number(midi);
    if (!Number.isFinite(n)) return false;
    const Audio = window.Studio936AudioEngine;
    if (!hasMainAudioEngine()) return false;
    try {
      Audio.resumeAudio?.();
      Audio.playNote(n, duration, gain, type, mainEngineWhen(offset));
      return true;
    } catch (error) {
      console.warn("Studio936 Chart: AudioEngine note failed", error);
      return false;
    }
  }

  function playEngineChord(midis, duration = 0.22, gain = 0.26, offset = 0) {
    const notes = normalizePopupMidis(midis);
    const Audio = window.Studio936AudioEngine;
    if (!notes.length || !hasMainAudioEngine()) return false;
    try {
      Audio.resumeAudio?.();
      if (typeof Audio.strumChord === "function") {
        Audio.strumChord(notes, duration, gain, mainEngineWhen(offset), "active-chord");
      } else {
        notes.forEach((m, i) => Audio.playNote(m, duration, Math.max(0.035, gain / Math.max(2, notes.length)), "triangle", mainEngineWhen(offset + i * 0.012)));
      }
      return true;
    } catch (error) {
      console.warn("Studio936 Chart: AudioEngine chord failed", error);
      return false;
    }
  }

  function playEngineClick(accent = false, offset = 0) {
    const Audio = window.Studio936AudioEngine;
    if (!hasMainAudioEngine() || typeof Audio.playMetronomeClick !== "function") return false;
    try {
      Audio.resumeAudio?.();
      Audio.playMetronomeClick(!!accent, mainEngineWhen(offset));
      return true;
    } catch (error) {
      console.warn("Studio936 Chart: AudioEngine click failed", error);
      return false;
    }
  }

  // Cambio 104: dispara la batería REAL de Main (mismo kit/patrón por
  // sección y estilo) para un paso de dieciseisavo (0-15) dentro del
  // groove de práctica del Chart. Antes de este cambio, el Chart no
  // tocaba percusión en absoluto.
  function playEngineDrumStep(sectionKey, step16, offset = 0) {
    const bridge = window.Studio936AppBridge;
    if (!hasMainAudioEngine() || typeof bridge?.scheduleDrumStep !== "function") return false;
    try {
      bridge.scheduleDrumStep(sectionKey, step16, mainEngineWhen(offset));
      return true;
    } catch (error) {
      console.warn("Studio936 Chart: batería vía Bridge falló", error);
      return false;
    }
  }

  function rootMidiForChord(chordName) {
    const m = String(chordName || "").match(/^([A-G][b#]?)/i);
    if (!m) return 36;
    const pc = PC[m[1].toUpperCase().replace("b","B")] ?? 0;
    let midi = 36 + pc;
    while (midi < 36) midi += 12;
    while (midi > 47) midi -= 12;
    return midi;
  }

  function bassPatternMidi(rootMidi, chordMidis, step16, styleName) {
    const root = Number(rootMidi) || 36;
    const style = String(styleName || "").toLowerCase();
    const fifth = root + 7;
    const octave = root + 12;
    if (style === "jazz") {
      const pool = [root, chordMidis?.[0] || root + 4, chordMidis?.[1] || fifth, root + 11];
      return pool[[0,4,8,12].indexOf(step16)] || root;
    }
    if (style === "blues") return step16 % 6 === 0 ? fifth : root;
    if (style === "bossa") return (step16 === 0 || step16 === 8) ? root : fifth;
    if (style === "funk") return (step16 === 6 || step16 === 14) ? fifth : root;
    if (style === "bolero") return step16 === 8 ? fifth : root;
    if (style === "salsa") return (step16 === 7 || step16 === 14) ? fifth : (step16 === 10 ? octave : root);
    if (style === "cumbia") return (step16 === 4 || step16 === 12) ? fifth : root;
    if (style === "reggae") return step16 === 8 ? fifth : root;
    return root;
  }

  function thinChartChord(notes) {
    const list = normalizePopupMidis(notes);
    if (list.length <= 2) return list;
    return [list[0], list[list.length - 1]];
  }

  // Cuánto falta (en semicorcheas) para que cambie el acorde, cuál sigue y desde hace cuánto suena.
  function chordSpanFrom(step) {
    const list = _chartRhythmSteps, n = list.length, at = list.indexOf(step), name = step?.chord || "";
    if (at < 0) return { left: 16 - (Number(step?.beat) || 0) * 4, since: 0, next: "", first: false };
    const isRest = (s) => normalizeRhythmMode(s?.rhythm || "hit") === "rest";
    let k = 1; while (k < 16 && (at + k < n || _chartRhythmLoop)) { const s = list[(at + k) % n]; if (isRest(s) || (s.chord || "") !== name || s.beat === 0) break; k++; }
    const after = at + k < n || _chartRhythmLoop ? list[(at + k) % n] : null;
    let b = 0; while (b < 3 && at - b > 0 && list[at - b].beat > 0 && (list[at - b - 1].chord || "") === name && !isRest(list[at - b - 1])) b++;
    return { left: k * 4, since: b * 4, next: after && !isRest(after) ? after.chord || "" : "", first: at === 0 };
  }

  let _quiet = {};
  function scheduleChartPracticeGroove(step, mode, bridgeState) {
    // Cambio 412: si el canal Chart está muteado (o hay Solo activo en
    // Lyric, silenciando a todos los demás), no se programa ningún
    // sonido — pero se devuelve true (como si hubiera sonado) para no
    // romper la cuenta de pasos ni el resaltado visual, que sigue
    // andando igual con o sin sonido real.
    if (!isChartChannelAudible()) return true;
    const normalizedMode = normalizeRhythmMode(mode || step?.rhythm || "hit");
    if (normalizedMode === "rest") {
      if (_chartRhythmPulse) playEngineClick(Number(step?.beat || 0) === 0, 0);
      return true;
    }

    const chordName = step?.chord || "";
    const chordMidis = chordToChartMidis(chordName, step);
    if (!chordMidis.length) return false;

    const bpm = Number(bridgeState?.bpm || getCurrentChartBpm()) || 95;
    const styleName = String(bridgeState?.style || getCurrentChartStyle() || "funk").toLowerCase();
    const rhythm = window.Studio936Rhythms?.[styleName] || window.Studio936Rhythms?.funk || { bass:[0], chord:[0], ghost:[] };
    const beatIndex = Math.max(0, Math.min(3, Number(step?.beat) || 0));
    const sixteenth = 60 / bpm / 4;
    const rootBass = rootMidiForChord(chordName);
    const useEngine = hasMainAudioEngine();

    if (!useEngine) {
      schedulePopupRhythmHit(chordMidis, bpm, false, normalizedMode);
      if (_chartRhythmPulse) schedulePopupPercussion(_chartRhythmIndex - 1, 0);
      return false;
    }

    // La orquesta (js/orquesta.js): cada músico con su instrumento, siguiendo los mapas del Chart.
    const orq = window.Studio936Orquesta;
    if (orq?.on()) {
      const span = chordSpanFrom(step);
      for (let sub = 0; sub < 4; sub += 1) {
        const step16 = beatIndex * 4 + sub, offset = sub * sixteenth;
        const late = orq.step({ style: styleName, bpm, step: step16, bar: Number(step?.bar) || 0, section: step?.section, chord: chordName, next: span.next, left: span.left - sub, since: span.since + sub, notes: chordMidis, when: mainEngineWhen(offset), first: span.first });
        if (!orq.silent("drums") && !_quiet.bateria) playEngineDrumStep(step?.section, step16, offset + late);
        if (_chartRhythmPulse && sub === 0) playEngineClick(beatIndex === 0, offset);
      }
      return true;
    }

    for (let sub = 0; sub < 4; sub += 1) {
      const step16 = beatIndex * 4 + sub;
      const offset = sub * sixteenth;
      if (!_quiet.bateria) playEngineDrumStep(step?.section, step16, offset);
      if (_chartRhythmPulse && sub === 0) playEngineClick(beatIndex === 0, offset);
      if (_quiet.tu) continue; // sin orquesta, tu instrumento hace el bajo y los acordes
      if (Array.isArray(rhythm.bass) && rhythm.bass.includes(step16)) {
        const bass = bassPatternMidi(rootBass, chordMidis, step16, styleName);
        playEngineNote(bass, 0.29, normalizedMode === "hold" ? 0.40 : 0.46, "sine", offset);
        if (step16 === 0 || styleName === "rock" || styleName === "ballad") {
          playEngineNote(Math.max(24, bass - 12), 0.16, normalizedMode === "hold" ? 0.50 : 0.62, "sine", offset);
        }
      }
      if (rhythm.arp) {
        const arpSteps = styleName === "ballad" ? [0,2,4,6,8,10,12,14] : [0,3,6,8,11,14];
        if (arpSteps.includes(step16)) {
          const m = chordMidis[(Math.floor(step16 / 2) + Number(step?.bar || 0)) % chordMidis.length];
          playEngineNote(m, 0.12, normalizedMode === "hold" ? 0.46 : 0.54, "triangle", offset);
        }
      }
      if (Array.isArray(rhythm.chord) && rhythm.chord.includes(step16)) {
        playEngineChord(chordMidis, 0.13, normalizedMode === "hold" ? 0.29 : 0.36, offset);
      }
      if (Array.isArray(rhythm.ghost) && rhythm.ghost.includes(step16)) {
        playEngineChord(thinChartChord(chordMidis), 0.055, 0.18, offset);
      }
    }

    // Si el estilo no dispara nada justo en ese beat, deja respirar el acorde para que no parezca mudo.
    const hasAny = [rhythm.bass, rhythm.chord, rhythm.ghost].some(list => Array.isArray(list) && list.some(v => v >= beatIndex * 4 && v < beatIndex * 4 + 4));
    if (!hasAny && !_quiet.tu && normalizedMode === "hold") {
      playEngineChord(chordMidis, Math.min(0.55, 60 / bpm * 0.85), 0.23, 0);
    }
    return true;
  }

  function chordNameToPreviewMidis(chordName) {
    const pcs = [...chordPitchClasses(chordName)];
    return normalizePopupMidis(pcs.map(pc => 60 + pc));
  }

  // La práctica puede ir más lenta sin cambiar la velocidad de la canción.
  let _practiceRate = 1;
  function getCurrentChartBpm() { return getSongBpm() * _practiceRate; }
  function getSongBpm() {
    const valid = value => {
      const n = Number(value);
      return Number.isFinite(n) && n >= 30 && n <= 260 ? n : null;
    };
    try {
      const bridgeBpm = window.Studio936AppBridge?.getBpm?.();
      const b = valid(bridgeBpm);
      if (b) return b;
    } catch(_) {}
    try {
      const raw = JSON.parse(localStorage.getItem("s936_suitepro_structure_v4") || "{}");
      const b = valid(raw?.draft?.meta?.bpm || raw?.meta?.bpm);
      if (b) return b;
    } catch(_) {}
    const selectors = [
      "#bpmSlider", "#bpmDisplay", "#tempoInput", "#bpmInput", "[data-bpm]", ".tempo-value", ".bpm-value"
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      const b = valid(el?.value || el?.textContent || el?.dataset?.bpm);
      if (b) return b;
    }
    return 95;
  }

  function schedulePopupRhythmHit(midis, bpm, withPercussion = false, playMode = "hit") {
    const notes = normalizePopupMidis(midis);
    if (!notes.length) return;
    const beatMs = Math.max(180, Math.round(60000 / (Number(bpm) || 95)));
    const mode = normalizeRhythmMode(playMode || "hit");

    // Cambio 14:
    // "hold" no es silencio. Si el acorde pertenece al compás,
    // los beats 2, 3 y 4 también deben sonar/respirar ese acorde,
    // pero con ataque más suave para sentirse como sostén.
    const isHold = mode === "hold";
    const gain = isHold
      ? (notes.length > 5 ? 0.016 : 0.023)
      : (notes.length > 5 ? 0.034 : 0.046);
    const duration = isHold
      ? Math.min(0.88, beatMs / 1000 * 0.92)
      : Math.min(0.38, beatMs / 1000 * 0.62);

    notes.forEach(m => schedulePopupTone(m, 0, duration, gain));
    if (withPercussion) {
      schedulePopupPercussion(_popupRhythmStep, 0);
      _popupRhythmStep += 1;
    }
  }

  function playPopupChord(midis, duration = 0.75) {
    const notes = normalizePopupMidis(midis);
    if (!notes.length) return;
    stopChartPopupAudio();
    const gain = notes.length > 5 ? 0.038 : 0.052;
    notes.forEach(m => schedulePopupTone(m, 0, duration, gain));
  }

  function playPopupArpeggio(midis, bpm) {
    const notes = normalizePopupMidis(midis);
    if (!notes.length) return;
    stopChartPopupAudio();
    const step = Math.max(0.09, (60 / (Number(bpm) || 95)) / 2);
    notes.forEach((m, i) => schedulePopupTone(m, i * step, step * 0.92, 0.06));
  }

  function startPopupRhythm(midisOrProvider, bpm, withPercussion = false) {
    const provider = typeof midisOrProvider === "function" ? midisOrProvider : () => midisOrProvider;
    const notes = normalizePopupMidis(provider());
    if (!notes.length) return false;
    stopChartPopupAudio();
    _popupRhythmProvider = provider;
    _popupRhythmPercussion = !!withPercussion;
    _popupRhythmStep = 0;
    const beatMs = Math.max(180, Math.round(60000 / (Number(bpm) || 95)));
    const hit = () => schedulePopupRhythmHit(_popupRhythmProvider?.() || [], getCurrentChartBpm(), _popupRhythmPercussion);
    hit();
    _popupRhythmTimer = setInterval(hit, beatMs);
    return true;
  }

  function restartPopupRhythmIfNeeded(withPercussion) {
    if (!_popupRhythmProvider || !_popupRhythmTimer) return false;
    return startPopupRhythm(_popupRhythmProvider, getCurrentChartBpm(), !!withPercussion);
  }

  function playPopupSingleMidi(midi) {
    const n = Number(midi);
    if (!Number.isFinite(n)) return;
    schedulePopupTone(n, 0, 0.24, 0.07);
  }

  function closeRepeatPracticeView(el) {
    if (!el) return;
    el.classList.remove("repeat-practice-open");
    el.querySelectorAll(".s936-repeat-practice-grid").forEach(node => node.remove());
  }

  function openRepeatPracticeView(el, step) {
    if (!el || !el.classList.contains("s936-ch-repeat-bar")) return;
    el.classList.add("repeat-practice-open");
    let grid = el.querySelector(".s936-repeat-practice-grid");
    if (!grid) {
      grid = document.createElement("div");
      grid.className = "s936-repeat-practice-grid";
      const chord = el.dataset.repeatChord || step?.chord || "";
      [0, 1, 2, 3].forEach((idx) => {
        const cell = document.createElement("div");
        cell.className = "s936-repeat-practice-cell";
        cell.dataset.repeatBeat = String(idx);
        const symbol = document.createElement("strong");
        symbol.textContent = "♩";
        const label = document.createElement("span");
        label.textContent = String(idx + 1);
        const chordLabel = document.createElement("em");
        chordLabel.textContent = chord || "—";
        cell.append(symbol, label, chordLabel);
        grid.appendChild(cell);
      });
      el.appendChild(grid);
    }
    const beat = Math.max(0, Math.min(3, Number(step?.beat) || 0));
    grid.querySelectorAll(".s936-repeat-practice-cell").forEach((cell) => {
      cell.classList.toggle("active", Number(cell.dataset.repeatBeat) === beat);
    });
    _chartActiveRepeatEl = el;
  }

  function clearChartStepLight({ closeRepeat = true } = {}) {
    if (_chartActiveStepEl) {
      _chartActiveStepEl.classList.remove(
        "chart-step-active",
        "chart-step-hit",
        "chart-step-hold",
        "chart-step-rest",
        "chart-step-repeat"
      );
      if (closeRepeat && _chartActiveStepEl.classList?.contains("s936-ch-repeat-bar")) {
        closeRepeatPracticeView(_chartActiveStepEl);
      }
      _chartActiveStepEl = null;
    }
    if (closeRepeat && _chartActiveRepeatEl && _chartActiveRepeatEl !== _chartActiveStepEl) {
      closeRepeatPracticeView(_chartActiveRepeatEl);
      _chartActiveRepeatEl = null;
    }
  }

  let _chartActiveRow = null;
  function setChartStepLight(el, rhythmMode, step = null) {
    clearChartStepLight({ closeRepeat: el !== _chartActiveRepeatEl });
    if (!el) return;
    const mode = normalizeRhythmMode(rhythmMode || "hit");
    el.classList.add("chart-step-active", "chart-step-" + mode);
    if (el.classList.contains("s936-ch-repeat-bar")) {
      openRepeatPracticeView(el, step || { beat: 0, chord: el.dataset.repeatChord || "" });
    }
    _chartActiveStepEl = el;
    // La hoja baja un renglón a la vez, y deja a la vista el que sigue.
    const row = el.closest(".s936-ch-row");
    if (row && row === _chartActiveRow) return;
    _chartActiveRow = row;
    try { (row || el).scrollIntoView({ block: row ? "center" : "nearest", inline: "nearest", behavior: "smooth" }); } catch(_) {}
  }

  function emitChartPracticeStep(step, mode) {
    try {
      window.dispatchEvent(new CustomEvent("studio936:chart-practice-step", {
        detail: {
          section: step?.section || "",
          instance: step?.instance || "",
          index: (_chartRhythmIndex - 1) % Math.max(1, _chartRhythmSteps.length),
          bar: Number.isFinite(Number(step?.bar)) ? Number(step.bar) : null,
          beat: Number.isFinite(Number(step?.beat)) ? Number(step.beat) : null,
          chord: step?.chord || "",
          rhythm: normalizeRhythmMode(mode || step?.rhythm || "hit"),
          label: step?.label || "",
          bpm: _chartPracticeBridge?.bpm || getCurrentChartBpm(),
          style: _chartPracticeBridge?.style || getCurrentChartStyle(),
          sourceClock: _chartPracticeBridge?.source || "interno",
          source: "Studio936SuiteProChart",
          version: VERSION
        }
      }));
    } catch(_) {}
  }

  function getCurrentChartStyle() {
    try {
      const bridgeStyle = window.Studio936AppBridge?.getStyle?.();
      if (bridgeStyle) return String(bridgeStyle);
    } catch(_) {}
    try {
      const raw = JSON.parse(localStorage.getItem("s936_suitepro_structure_v4") || "{}");
      const style = raw?.draft?.meta?.style || raw?.draft?.style || raw?.meta?.style || raw?.style;
      if (style) return String(style);
    } catch(_) {}
    const selectors = ["#styleSelect", "#songStyle", "[data-style]", ".style-value"];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      const value = el?.value || el?.textContent || el?.dataset?.style;
      if (value) return String(value).trim();
    }
    return "";
  }

  function tryBridgeCall(names, ...args) {
    const bridge = window.Studio936AppBridge;
    if (!bridge) return false;
    for (const name of names) {
      const fn = bridge[name];
      if (typeof fn === "function") {
        try {
          fn.apply(bridge, args);
          return true;
        } catch (error) {
          console.warn("Studio936 Chart bridge call failed:", name, error);
        }
      }
    }
    return false;
  }

  function startChartCentralPracticeBridge({ withPulse = false } = {}) {
    const bpm = getCurrentChartBpm();
    const style = getCurrentChartStyle();
    let started = false;

    tryBridgeCall(["setBpm"], bpm);
    if (style) tryBridgeCall(["setStyle"], style);

    // Cambio 16: no arrancamos el groove Main viejo si no acepta armonía del Chart,
    // porque tocaría la progresión antigua. Primero usamos el AudioEngine + RhythmEngine
    // central como motor sonoro, y dejamos eventos para que el Main completo se conecte
    // cuando exponga un sink armónico real.
    started = hasMainAudioEngine();

    if (!started) {
      started = tryBridgeCall(
        ["startChartPractice", "startPracticeGroove"],
        { bpm, style, withPulse, source: "Studio936SuiteProChart", version: VERSION }
      );
    }

    try {
      window.dispatchEvent(new CustomEvent("studio936:chart-practice-start", {
        detail: { bpm, style, withPulse: !!withPulse, centralStarted: started, version: VERSION, section: getCurrentChartSectionKey(), scope: "chart" }
      }));
    } catch(_) {}

    _chartPracticeBridge = {
      source: started ? (hasMainAudioEngine() ? "audio-engine" : "main") : "interno",
      started,
      harmonySink: false,
      bpm,
      style
    };
    return _chartPracticeBridge;
  }

  function stopChartCentralPracticeBridge() {
    const wasStarted = !!_chartPracticeBridge?.started;
    if (wasStarted) {
      tryBridgeCall(["stopGroove", "stopRhythm", "stopPracticeGroove", "stopChartPractice"]);
    }
    try {
      window.dispatchEvent(new CustomEvent("studio936:chart-practice-stop", {
        detail: { centralStopped: wasStarted, version: VERSION }
      }));
    } catch(_) {}
    _chartPracticeBridge = { source: "interno", started: false, harmonySink: false, bpm: getCurrentChartBpm(), style: getCurrentChartStyle() };
  }

  function publishChartHarmonyStep(step, mode) {
    const detail = {
      section: step?.section || "",
      bar: Number.isFinite(Number(step?.bar)) ? Number(step.bar) : null,
      beat: Number.isFinite(Number(step?.beat)) ? Number(step.beat) : null,
      chord: step?.chord || "",
      rhythm: normalizeRhythmMode(mode || step?.rhythm || "hit"),
      bpm: _chartPracticeBridge?.bpm || getCurrentChartBpm(),
      style: _chartPracticeBridge?.style || getCurrentChartStyle(),
      sourceClock: _chartPracticeBridge?.source || "interno",
      source: "Studio936SuiteProChart",
      version: VERSION
    };

    let sent = false;
    const bridge = window.Studio936AppBridge;
    if (bridge) {
      const names = ["onChartHarmony", "setChartChord", "setCurrentChord", "receiveChartChord", "updateCurrentChord"];
      for (const name of names) {
        if (typeof bridge[name] === "function") {
          try {
            bridge[name](detail);
            sent = true;
            break;
          } catch (error) {
            console.warn("Studio936 Chart harmony bridge failed:", name, error);
          }
        }
      }
    }

    try {
      window.dispatchEvent(new CustomEvent("studio936:chart-harmony", { detail }));
    } catch(_) {}

    _chartPracticeBridge.harmonySink = sent;
    return sent;
  }

  window.addEventListener("studio936:chart-practice-stop", () => document.querySelectorAll("[data-sheet-play].is-on").forEach((b) => { b.classList.remove("is-on"); b.textContent = b.dataset.sheetPlay; }));
  // Cambiar la velocidad arriba redibuja la regla (y espera a que la música pare).
  let _bpmTimer = 0, _bpmPending = false;
  const redrawForBpm = () => { _bpmPending = false; const panel = getActiveChartPanel(); if (panel) render({ container: panel, instrument: _chartInstrument }); };
  window.addEventListener("studio936:bpm-changed", () => { clearTimeout(_bpmTimer); _bpmTimer = setTimeout(() => { if (_chartRhythmTimer) _bpmPending = true; else redrawForBpm(); }, 250); });
  window.addEventListener("studio936:chart-practice-stop", () => { if (_bpmPending) setTimeout(() => { if (_bpmPending && !_chartRhythmTimer) redrawForBpm(); }, 60); });

  function stopChartRhythmConsole({ stopAudio = true, stopBridge = true, preserveResume = false } = {}) {
    try { window.Studio936Orquesta?.stop(); } catch(_) {}
    if (_chartRhythmTimer) {
      clearInterval(_chartRhythmTimer);
      _chartRhythmTimer = null;
    }
    _chartRhythmSteps = [];
    _chartRhythmIndex = 0;
    clearChartStepLight({ closeRepeat: true });
    if (stopBridge) stopChartCentralPracticeBridge();
    document.querySelectorAll(".s936-ch-console-btn.playing").forEach(btn => btn.classList.remove("playing"));
    document.querySelectorAll(".s936-ch-console-status").forEach(el => {
      el.textContent = "Listo";
      el.classList.remove("on");
    });
    document.querySelectorAll(".s936-ch-console-source").forEach(el => {
      el.textContent = "Motor: listo";
      el.classList.remove("main", "fallback");
    });
    setMainTransportChartState(false);
    if (stopAudio) stopChartPopupAudio();
    // Cambio 102: un stop EXPLÍCITO (usuario le da Stop) olvida la sesión;
    // un stop interno por re-render (preserveResume:true) la conserva para
    // poder retomarla automáticamente después de redibujar.
    if (!preserveResume) _lastPracticeStartOptions = null;
  }

  // Cambio 100: conversión de una digitación real ({frets:[...]} para
  // guitarra/ukelele/bajo, o {midis:[...]} para piano) a notas MIDI reales,
  // usando la misma tabla de afinación (FRETBOARD_CONFIG) que ya usa el
  // diapasón visual — así el audio y el dibujo siempre coinciden.
  function chordVoicingToMidis(voicing, inst) {
    if (!voicing) return null;
    if (inst === "piano") {
      if (Array.isArray(voicing.midis) && voicing.midis.length) {
        return voicing.midis.map(Number).filter(Number.isFinite);
      }
      return null;
    }
    const config = FRETBOARD_CONFIG[inst];
    if (!config || !Array.isArray(voicing.frets)) return null;
    const midis = voicing.frets
      .map((fret, i) => {
        if (fret === null || fret === undefined || String(fret).toUpperCase() === "X") return null;
        const base = config.open[i];
        if (!Number.isFinite(base)) return null;
        const n = Number(fret);
        return Number.isFinite(n) ? base + n : null;
      })
      .filter(m => Number.isFinite(m));
    return midis.length ? midis : null;
  }

  // Cambio 100: busca la digitación real del acorde, en el mismo orden de
  // prioridad que ya usa el dibujo del diapasón (renderBeat): voicing
  // guardado para ese beat exacto → librería de voicings del instrumento
  // actual (viene del Bridge, misma fuente que Main) → forma de acorde
  // conocida (GUITAR_SHAPES/UKU_SHAPES). Si nada de eso existe, devuelve
  // null y el llamador cae al genérico anterior (nunca se queda mudo).
  function realChartChordMidis(chordName, sectionKey, barIndex, beatIndex, inst) {
    if (!chordName) return null;
    const nameUpper = chordName.toUpperCase().trim();
    let voicing = null;
    if (sectionKey !== undefined && barIndex !== undefined && beatIndex !== undefined) {
      voicing = getBeatVoicing(sectionKey, barIndex, beatIndex, inst);
    }
    if (!voicing) {
      try {
        const edState = window.Studio936AppBridge?.getEditorState?.() || {};
        voicing = edState.voicingLibrary?.[inst]?.[nameUpper] || null;
      } catch(_) { voicing = null; }
    }
    if (!voicing && inst !== "piano") {
      voicing = calcFretVoicing(chordName, inst);
    }
    return chordVoicingToMidis(voicing, inst);
  }

  function chordToChartMidis(chordName, step) {
    const inst = getMainSelectedChartInstrument();
    const real = realChartChordMidis(chordName, step?.section, step?.bar, step?.beat, inst);
    if (real && real.length) return real;
    // Fallback: apilado genérico de clases de altura (comportamiento anterior).
    return chordNameToPreviewMidis(chordName);

  }

  // Cambio 390: BUG grande encontrado — collectChartRhythmSteps() solo
  // sabe leer pasos desde el HTML de Vista Bloques (".s936-ch-beat",
  // ".s936-ch-repeat-bar"). Vista Continua tiene su PROPIO HTML
  // (".s936-ch-cont-*"), así que esa búsqueda siempre devolvía una lista
  // vacía ahí — y startChartRhythmConsole() corta con
  // "if (!_chartRhythmSteps.length) return false" ANTES de arrancar el
  // motor de audio real (startChartCentralPracticeBridge). Por eso el
  // Play nunca sonaba estando en Vista Continua: ni el principal, ni el
  // de la barra mini de sesión — los dos pasan por esta misma función.
  //
  // Arreglo: si no se encuentra NINGÚN elemento de Vista Bloques (porque
  // esa vista no está montada), se arman los mismos "pasos" directo
  // desde los DATOS guardados (acordes + overrides de tiempo/ritmo por
  // sección) — los mismos datos que usan las dos vistas para dibujarse,
  // no HTML. Así el audio funciona sin importar cuál vista está activa.
  function collectChartRhythmStepsFromData() {
    try {
      let arrangement = [];
      let sections = {};
      try {
        const bridge = window.Studio936AppBridge;
        const edState = bridge?.getEditorState?.() || {};
        // Owner: "arranca bien y en 3 compases se devuelve al inicio" --
        // causa real encontrada: esto leía edState.arrangement, una
        // propiedad que NUNCA existió en getEditorState() (se puede
        // confirmar: Object.keys(getEditorState()) no la trae) -- así
        // que arrangement quedaba siempre vacío, y esta función caía
        // siempre al respaldo de más abajo (readStructureDraftSnapshot,
        // que lee un snapshot de borrador en localStorage que puede
        // quedar viejo/corto -- ej. con solo la sección "intro" de
        // cuando se creó la canción, antes de agregar Verso/Coro/etc).
        // Vista Continua (el timeline que se ve en pantalla) SÍ usa la
        // fuente correcta y en vivo (bridge.getArrangement()) -- por
        // eso el timeline se veía completo, pero el audio real (armado
        // acá) sonaba solo esas primeras secciones cortas del borrador
        // viejo y volvía a empezar (se le acababan los pasos). Se prueba
        // primero bridge.getArrangement() (la misma fuente real que ya
        // usa el timeline) antes de caer a los respaldos de siempre.
        const liveArrangement = bridge?.getArrangement?.();
        arrangement = Array.isArray(liveArrangement) && liveArrangement.length
          ? liveArrangement
          : (Array.isArray(edState.arrangement) ? edState.arrangement : []);
        sections = edState.sections || {};
      } catch(_) {}
      if (!arrangement.length) {
        const draftFallback = readStructureDraftSnapshot();
        arrangement = draftFallback?.arrangement || [];
        sections = draftFallback?.edState?.sections || {};
      }
      const steps = [];
      arrangement.forEach((item, arrIndex) => {
        const sectionKey = item.section;
        const instance = computeSectionInstanceKey(arrangement, arrIndex);
        const chords = sections[sectionKey] || [];
        const totalMeasures = chords.reduce((s, c) => s + (Number(c.bars) || 1), 0) || Number(item.bars) || 4;
        const barMap = {};
        let bi = 0;
        chords.forEach((chord) => {
          const bars = Math.max(1, Number(chord.bars) || 1);
          for (let k = 0; k < bars; k++) barMap[bi + k] = { chord, isFirst: k === 0 };
          bi += bars;
        });
        const beatsData = getBeatsData(sectionKey);
        const rhythmData = getRhythmData(sectionKey);
        for (let bar = 0; bar < totalMeasures; bar++) {
          const info = barMap[bar];
          let activeChord = beatsData[bar + "_0"] || info?.chord?.name || "";
          for (let beat = 0; beat < 4; beat++) {
            const explicit = beatsData[bar + "_" + beat];
            if (explicit !== undefined) activeChord = explicit;
            const mode = normalizeRhythmMode(rhythmData[bar + "_" + beat] || (beat === 0 ? "hit" : (activeChord ? "hold" : "rest")));
            steps.push({
              el: null,
              instance,
              section: sectionKey,
              bar,
              beat,
              chord: activeChord,
              rhythm: mode,
              label: (item.label || sectionKey) + " · c" + (bar + 1) + " t" + (beat + 1)
            });
          }
        }
      });
      return steps;
    } catch (error) {
      console.warn("Cambio 390: no se pudo armar los pasos desde datos", error);
      return [];
    }
  }

  function collectChartRhythmSteps(container) {
    const root = container || document;
    const nodes = Array.from(root.querySelectorAll(".s936-ch-beat, .s936-ch-repeat-bar"));
    if (!nodes.length) {
      // Cambio 390: no hay Vista Bloques montada (ej. estamos en Vista
      // Continua) — se arma desde datos en vez de devolver vacío.
      return collectChartRhythmStepsFromData();
    }
    const steps = [];
    let lastChord = "";
    let activeBarChord = "";

    nodes.forEach((el) => {
      if (el.classList.contains("s936-ch-repeat-bar")) {
        const chord = el.dataset.repeatChord || activeBarChord || lastChord || "";
        if (chord) {
          activeBarChord = chord;
          lastChord = chord;
        }
        [0, 1, 2, 3].forEach((beat) => {
          steps.push({
            el,
            instance: el.closest(".s936-ch-sec")?.dataset.instance || "",
            section: el.dataset.section || "",
            bar: Number(el.dataset.bar),
            beat,
            chord,
            rhythm: beat === 0 ? "repeat" : "hold",
            label: "% " + (beat + 1)
          });
        });
        return;
      }

      const barNum = Number(el.dataset.bar);
      const beatNum = Number(el.dataset.beat);
      if (beatNum === 0) activeBarChord = "";

      const mode = normalizeRhythmMode(el.dataset.rhythm || "hit");
      let chord = el.dataset.chord || "";
      if (chord && beatNum === 0) activeBarChord = chord;
      if (chord) lastChord = chord;

      // Cambio 14:
      // Si la celda es sostén/repetición, hereda el acorde activo del compás.
      // Esto evita que los beats 2-4 queden mudos cuando hay un solo acorde
      // ocupando todo el compás.
      if (!chord && (mode === "hold" || mode === "repeat")) {
        chord = activeBarChord || lastChord || "";
      }
      if (mode === "hold" && !activeBarChord && chord) {
        activeBarChord = chord;
      }

      steps.push({
        el,
        instance: el.closest(".s936-ch-sec")?.dataset.instance || "",
        section: el.dataset.section || "",
        bar: barNum,
        beat: beatNum,
        chord,
        rhythm: mode,
        label: (barNum + 1) + "." + (beatNum + 1)
      });
    });

    return steps;
  }


  function normalizeStepKey(section, bar, beat = 0) {
    return String(section || "") + "::" + String(Number(bar) || 0) + "::" + String(Number(beat) || 0);
  }

  function findStepIndex(steps, section, bar, beat = 0, preferLastBeat = false) {
    const targetSection = String(section || "");
    const targetBar = Number(bar) || 0;
    const filtered = steps
      .map((step, index) => ({ step, index }))
      .filter(({ step }) => String(step.section || "") === targetSection && Number(step.bar) === targetBar);
    if (!filtered.length) return -1;
    if (preferLastBeat) return filtered[filtered.length - 1].index;
    const exact = filtered.find(({ step }) => Number(step.beat) === Number(beat || 0));
    return exact ? exact.index : filtered[0].index;
  }

  function applyPracticeNavigationToSteps(steps) {
    const list = Array.isArray(steps) ? steps : [];
    if (!list.length) return list;
    const marks = readNavigationMarks().filter(isBarPracticeMark);

    // Cambio 23:
    // El loop de práctica es temporal y manda sobre el recorrido visual.
    // Si existen Loop inicio + Loop final en una sección, Practicar Chart toca solo ese rango.
    const loopStart = marks.find(mark => String(mark.type || "") === "loopStart");
    const loopEnd = marks.find(mark => String(mark.type || "") === "loopEnd"
      && (!loopStart || String(mark.section || "") === String(loopStart.section || "")));

    if (loopStart && loopEnd) {
      const a = findStepIndex(list, loopStart.section, loopStart.bar, 0, false);
      const b = findStepIndex(list, loopEnd.section, loopEnd.bar, 3, true);
      if (a >= 0 && b >= 0) {
        const start = Math.min(a, b);
        const end = Math.max(a, b);
        return list.slice(start, end + 1).map(step => Object.assign({}, step, { practiceRange: "loop" }));
      }
    }

    // Practicar desde aquí no crea loop: solo arranca en ese compás y continúa hacia adelante.
    const practiceStart = marks.find(mark => String(mark.type || "") === "practiceStart");
    if (practiceStart) {
      const start = findStepIndex(list, practiceStart.section, practiceStart.bar, 0, false);
      if (start >= 0) return expandSectionRepeatsInSteps(list.slice(start)).map(step => Object.assign({}, step, { practiceRange: "fromHere" }));
    }

    return expandSectionRepeatsInSteps(list);
  }

  // Los pasos de UNA parte de la canción, aunque esté escondida por el filtro de secciones.
  function stepsOfInstance(container, instance, all, range) {
    const mine = (all || collectChartRhythmSteps(container)).filter((s) => s.instance === instance);
    const list = mine.length ? mine : collectChartRhythmStepsFromData().filter((s) => s.instance === instance);
    return range ? list.filter((s) => s.bar >= range.from && s.bar < range.from + range.bars) : expandSectionRepeatsInSteps(list);
  }

  function startChartRhythmConsole(container, { withPulse = false, scope = "auto", section = "", instance = "", range = null, sourceLabel = "", loop = true, fromLine = false } = {}) {
    _songRun = fromLine ? { withPulse, scope, sourceLabel, loop, fromLine } : null;
    _chartRhythmLoop = !!loop;
    stopChartRhythmConsole({ stopAudio: true, stopBridge: true });
    // Cambio 101: el Chart y el Main son dos relojes de reproducción
    // independientes (cada uno con su propio setInterval/rAF). Si Main ya
    // estaba sonando (arrancado antes de entrar al Chart, sin pasar por el
    // botón interceptado #playBtn), su transporte seguía corriendo en
    // paralelo al del Chart — ambos mandando notas al mismo motor de audio
    // sin coordinarse, produciendo dos ritmos simultáneos. Se detiene el
    // transporte de Main explícitamente antes de arrancar el del Chart.
    try { window.Studio936AppBridge?.stopPlayback?.(); } catch(_) {}
    const baseSteps = collectChartRhythmSteps(container);
    if (instance) {
      _chartRhythmSteps = stepsOfInstance(container, instance, baseSteps, range).map(step => Object.assign({}, step, { practiceRange: "section" }));
    } else if (scope === "song") {
      const seen = fromLine && readFocusSection(), shown = seen ? baseSteps.filter((step) => seen.keys.includes(step.instance)) : baseSteps; // con partes escondidas, suenan las que se ven
      _chartRhythmSteps = expandSectionRepeatsInSteps(shown.length ? shown : baseSteps).map(step => Object.assign({}, step, { practiceRange: "song" }));
    } else if (scope === "section") {
      const sectionKey = String(section || getCurrentChartSectionKey() || "");
      const filtered = baseSteps.filter(step => String(step.section || "") === sectionKey);
      _chartRhythmSteps = expandSectionRepeatsInSteps(filtered.length ? filtered : baseSteps).map(step => Object.assign({}, step, { practiceRange: "section" }));
    } else {
      _chartRhythmSteps = applyPracticeNavigationToSteps(baseSteps);
    }
    if (!_chartRhythmSteps.length) return false;

    _chartRhythmPulse = !!withPulse;
    _chartRhythmIndex = 0;
    // En la vista lineal la canción arranca donde está la línea; al repetir, vuelve al inicio.
    let first = _chartRhythmSteps[0], fromHere = false;
    if (fromLine && _chartContinuousViewOn && _lineBars >= .01) {
      let left = Math.floor(_lineBars + .001); const part = _lastSongSectionBoundaries.find((b) => left < b.bars || ((left -= b.bars), false)), at = part ? _chartRhythmSteps.findIndex((s) => s.instance === part.instanceKey && s.bar === left && s.beat === 0) : -1;
      if (at > 0) { _chartRhythmIndex = at; first = _chartRhythmSteps[at]; fromHere = true; }
    }
    const bridgeState = startChartCentralPracticeBridge({ withPulse: _chartRhythmPulse });
    try {
      window.dispatchEvent(new CustomEvent("studio936:chart-practice-start", {
        detail: {
          bpm: bridgeState.bpm || getCurrentChartBpm(),
          style: bridgeState.style || getCurrentChartStyle(),
          withPulse: _chartRhythmPulse,
          centralStarted: !!bridgeState.started,
          version: VERSION,
          section: instance || (fromHere ? first.instance : first?.section) || "",
          bar: first?.bar || 0,
          scope: fromHere ? "auto" : scope || "auto",
          again: fromHere ? { scope: "song", section: _chartRhythmSteps[0].section, bar: 0 } : undefined,
          sourceLabel: sourceLabel || ""
        }
      }));
    } catch(_) {}

    const sourceEl = container?.querySelector?.(".s936-ch-console-source");
    if (sourceEl) {
      const isMain = bridgeState.source === "main" || bridgeState.source === "audio-engine";
      const firstRange = _chartRhythmSteps[0]?.practiceRange || "";
      let range = sourceLabel ? (" · " + sourceLabel) : "";
      if (!range) {
        if (firstRange === "loop") range = " · Loop activo";
        else if (firstRange === "fromHere") range = " · Desde aquí";
        else if (firstRange === "section") range = " · Sesión";
        else if (firstRange === "song") range = " · Canción";
      }
      sourceEl.textContent = (bridgeState.source === "audio-engine"
        ? "Motor: Main Audio + Rhythm · BPM " + bridgeState.bpm
        : (isMain ? "Motor: Main/Groove · BPM " + bridgeState.bpm : "Motor: Interno fallback · BPM " + bridgeState.bpm)) + range;
      sourceEl.classList.toggle("main", isMain);
      sourceEl.classList.toggle("fallback", !isMain);
    }

    const runStep = () => {
      if (!_chartRhythmSteps.length) return;
      // Cambio 411: cuando _chartRhythmLoop es false (Play, a diferencia
      // de Loop), al llegar al último paso NO vuelve a empezar — suena
      // una vez y para solo. Antes esto siempre usaba módulo, así que
      // Play y Loop hacían exactamente lo mismo (repetir para siempre) —
      // no había ninguna diferencia real entre los dos botones.
      if (!_chartRhythmLoop && _chartRhythmIndex >= _chartRhythmSteps.length) {
        stopChartRhythmConsole({});
        return;
      }
      // Al repetir, las grabaciones de los canales también vuelven a empezar.
      if (_chartRhythmIndex && _chartRhythmIndex % _chartRhythmSteps.length === 0) window.dispatchEvent(new CustomEvent("studio936:chart-practice-loop"));
      const step = _chartRhythmSteps[_chartRhythmIndex % _chartRhythmSteps.length];
      _chartRhythmIndex += 1;

      const mode = normalizeRhythmMode(step.rhythm || "hit");
      setChartStepLight(step.el, mode, step);

      publishChartHarmonyStep(step, mode);
      emitChartPracticeStep(step, mode);

      if (mode === "hit" || mode === "repeat" || mode === "hold" || mode === "rest") {
        scheduleChartPracticeGroove(step, mode, bridgeState);
      }

      const status = container?.querySelector?.(".s936-ch-console-status");
      if (status) {
        const action = mode === "hold" ? "sostiene" : (mode === "rest" ? "silencio" : "toca");
        status.textContent = "Practicando · " + (step.label || "beat") + " · " + action + (step.chord ? " · " + step.chord : "");
        status.classList.add("on");
      }
    };

    runStep();
    const beatMs = Math.max(180, Math.round(60000 / (bridgeState.bpm || getCurrentChartBpm())));
    _chartRhythmTimer = setInterval(runStep, beatMs);
    _lastPracticeStartOptions = { withPulse, scope, section, instance, range, sourceLabel, loop };
    return true;
  }


  // ─── DETECCIÓN DE ACORDES ──────────────────────────────────────────────
  function detectChordFromFrets(frets, inst) {
    if (!frets || frets.length === 0) return null;
    
    const config = FRETBOARD_CONFIG[inst];
    if (!config) return null;
    
    const notes = frets.map((fret, i) => {
      if (fret === null || fret === 'X' || fret === undefined) return null;
      const midi = config.open[i] + fret;
      return midiToNote(midi);
    }).filter(n => n !== null);
    
    if (notes.length === 0) return null;
    
    const MT = window.Studio936MusicTheory;
    if (MT?.detectChord) {
      try {
        const result = MT.detectChord(notes);
        if (result) return result;
      } catch(_) {}
    }
    
    // Cambio 273: MT.detectChord no existe de verdad — este código
    // siempre caía en el respaldo de abajo. Ese respaldo asumía que la
    // PRIMERA cuerda del arreglo (Mi aguda, E4) era automáticamente la
    // raíz del acorde — funciona por casualidad en posición abierta,
    // pero se rompe apenas la forma se mueve a otro traste o es una
    // inversión (exactamente el caso "G detectado como Bm" que reportó
    // Val). Se reemplaza por window.detectChordFromPcs — el mismo
    // algoritmo que ya usa app.js, que SÍ prueba cada nota como posible
    // raíz y elige la que mejor encaja con un acorde real, en vez de
    // asumir cuál es la raíz de antemano.
    if (window.detectChordFromPcs) {
      try {
        const pcs = notes.map(n => {
          const midi = noteToMidi(n);
          return midi != null ? ((midi % 12) + 12) % 12 : null;
        }).filter(pc => pc !== null);
        const detected = window.detectChordFromPcs(pcs);
        if (detected) return detected;
      } catch(_) {}
    }

    // Respaldo final, solo si detectChordFromPcs tampoco estuviera
    // disponible por algún motivo — mismo comportamiento de antes.
    const rootNote = notes[0];
    const rootMatch = rootNote.match(/^([A-G][#b]?)/);
    if (!rootMatch) return null;
    
    const root = rootMatch[1];
    
    const hasMinorThird = notes.some(n => {
      const midi = noteToMidi(n);
      if (!midi) return false;
      const rootMidi = noteToMidi(root + '4');
      if (!rootMidi) return false;
      const diff = ((midi - rootMidi) % 12 + 12) % 12;
      return diff === 3;
    });
    
    const hasSeventh = notes.some(n => {
      const midi = noteToMidi(n);
      if (!midi) return false;
      const rootMidi = noteToMidi(root + '4');
      if (!rootMidi) return false;
      const diff = ((midi - rootMidi) % 12 + 12) % 12;
      return diff === 10 || diff === 11;
    });
    
    let chord = root;
    if (notes.length === 1) {
      return root;
    } else if (notes.length === 2) {
      return root + '5';
    } else if (notes.length >= 3) {
      if (hasMinorThird) chord = root + 'm';
      if (hasSeventh) chord += hasMinorThird ? '7' : 'maj7';
    }
    return chord;
  }

  function detectChordFromNotes(midis) {
    if (!midis || midis.length === 0) return null;
    
    const notes = midis.map(m => midiToNote(m));
    if (notes.length === 0) return null;
    
    const MT = window.Studio936MusicTheory;
    if (MT?.detectChord) {
      try {
        const result = MT.detectChord(notes);
        if (result) return result;
      } catch(_) {}
    }
    
    const sorted = [...midis].sort((a, b) => a - b);
    const rootMidi = sorted[0];
    const root = midiToNote(rootMidi).replace(/\d+$/, '');
    
    const intervals = sorted.map(m => ((m - rootMidi) % 12 + 12) % 12);
    const hasMinorThird = intervals.some(i => i === 3);
    const hasSeventh = intervals.some(i => i === 10 || i === 11);
    
    let chord = root;
    if (midis.length === 1) {
      return root;
    } else if (midis.length === 2) {
      return root + '5';
    } else if (midis.length >= 3) {
      if (hasMinorThird) chord = root + 'm';
      if (hasSeventh) chord += hasMinorThird ? '7' : 'maj7';
    }
    return chord;
  }

  // ─── ESTILOS ──────────────────────────────────────────────────────────────
  // Cambio 433: se instala UNA sola vez (bandera propia, separada de
  // installStyles) — escucha el evento que dispara track-recorder.js
  // cuando el usuario colapsa/expande el panel de pistas, y aplica esa
  // misma clase a TODAS las columnas de Chart/Lyric ya dibujadas en
  // pantalla en ese momento (puede haber varias vistas montadas).
  let _lanesCollapseSyncInstalled = false;
  function installLanesCollapseSync() {
    if (_lanesCollapseSyncInstalled) return;
    _lanesCollapseSyncInstalled = true;
    window.addEventListener('studio936:lanes-collapse-changed', (ev) => {
      const collapsed = !!(ev && ev.detail && ev.detail.collapsed);
      document.querySelectorAll('.s936-ch-cont-headerspacer').forEach(el => {
        el.classList.toggle('is-collapsed', collapsed);
      });
      // Cambio 436: el riel también reacciona — se corre de 320px a
      // 56px (o al revés) junto con las columnas, y cambia su estado
      // visual (is-collapsed) para el hover.
      document.querySelectorAll('.s936-lanes-collapse-rail').forEach(el => {
        el.classList.toggle('is-collapsed', collapsed);
        el.style.left = (collapsed ? 56 : 248) + 'px';
      });
    });
  }

  // Cambio 436: riel único de colapso, al estilo "jalar" de Apple —
  // corre de punta a punta del bloque (Chart+Lyric+instrumentos), pegado
  // al borde derecho de la columna de 320px. Sin flecha (a Val no le
  // gustaba, sobre todo cerrada) — el ícono es siempre el mismo, tres
  // puntitos, tanto abierto como cerrado. Se ABRE con click O con hover
  // (para "espiar" sin comprometerse a dejarlo abierto); se CIERRA con
  // click (arrastrar los puntitos hacia adentro queda pendiente para
  // más adelante, es una interacción más difícil de armar bien).
  function installLanesCollapseRail(block) {
    if (!block) return;
    block.style.position = 'relative';
    const rail = document.createElement('div');
    rail.className = 's936-lanes-collapse-rail';
    if (window.Studio936TrackRecorder && window.Studio936TrackRecorder.isLanesCollapsed && window.Studio936TrackRecorder.isLanesCollapsed()) {
      rail.classList.add('is-collapsed');
      rail.style.left = '56px';
    } else {
      rail.style.left = '248px';
    }
    let openedAt = 0; rail.title = 'Esconder o mostrar los controles de los canales';
    const dots = document.createElement('div');
    dots.className = 's936-lanes-collapse-rail-dots';
    for (let i = 0; i < 3; i++) dots.appendChild(document.createElement('span'));
    rail.appendChild(dots);
    rail.addEventListener('click', (e) => {
      e.stopPropagation(); if (Date.now() - openedAt < 600) return; // pasar el mouse ya la abrió: este clic no la vuelve a cerrar
      window.Studio936TrackRecorder?.toggleAllLaneWraps?.();
    });
    rail.addEventListener('mouseenter', () => {
      // Cambio 436: hover solo ABRE (nunca cierra solo) — cerrar es
      // siempre una acción explícita (click), como pidió Val.
      if (window.Studio936TrackRecorder?.isLanesCollapsed?.()) openedAt = Date.now();
      window.Studio936TrackRecorder?.setLanesCollapsed?.(false);
    });
    block.appendChild(rail);
  }

  function installStyles() {
    installLanesCollapseSync();
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement("style");
    s.id = STYLE_ID;
    s.textContent = `
/* Cambio 260 (paso 1) — vista continua, solo lectura */
.s936-ch-continuous-toggle{
  margin-left:8px;padding:4px 10px;border-radius:999px;
  background:rgba(0,255,204,.08);border:1px solid rgba(0,255,204,.3);
  color:#bfffee;font-size:.55rem;font-weight:800;text-transform:uppercase;
  letter-spacing:.4px;cursor:pointer;
}
.s936-ch-continuous-toggle:hover{background:rgba(0,255,204,.16)}
/* Owner: reemplaza el botón de texto de arriba por dos íconos (grilla =
   Bloques, líneas = Continua) -- ver setContinuousView() en render(). */
.s936-ch-viewtoggle{display:inline-flex;align-items:center;gap:2px;margin-left:8px;padding:2px;border-radius:999px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);flex-shrink:0;}
.s936-ch-viewtoggle-btn{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;border-radius:999px;border:none;background:transparent;color:rgba(255,255,255,.4);cursor:pointer;}
.s936-ch-viewtoggle-btn:hover{color:rgba(255,255,255,.75);}
.s936-ch-viewtoggle-btn.is-active{background:rgba(0,255,204,.16);color:#7dffe0;}
/* Cambio 430: BUG real encontrado — display:inline-flex + min-width:100%
   dejaba que el scroller creciera hasta el ancho de TODO su contenido
   (18487px en una canción larga), no solo el 100% visible. El
   contenedor de afuera (.s936-ch-cont-viewport) sí recortaba la vista,
   pero el scroller en sí nunca quedaba angosto de verdad — scrollWidth
   y clientWidth terminaban siendo IGUALES (nada para scrollear), por
   eso scrollLeft no tenía ningún efecto durante el Play. Con
   display:flex + width:100% (fijo, no mínimo), el scroller ahora sí
   queda limitado a lo visible, y su contenido interno (los bloques de
   sección) es lo que se desborda — ahí sí funciona overflow-x:auto de
   verdad. */
/* Owner: "el panel de controles de canales no esta ajustado a la
   izquierda y se ve [contenido] para el scroll" -- causa real: el
   padding-left de este scroller (10px) MÁS el padding-left del
   contenedor de arriba (.s936-ch-body, otros 10px) dejaban un hueco de
   ~18px A LA IZQUIERDA de la columna pegada (Chart/Lyric) que NINGÚN
   fondo sólido cubría -- ahí se veía pasar el contenido (trastes de
   guitarra, etc.) al hacer scroll. Se saca el padding-left de acá (el
   de arriba también se cancela con margin-left en .s936-ch-cont-viewport,
   ver más abajo) para que la columna pegada quede al ras del borde
   real, sin hueco. */
.s936-ch-cont-scroller{display:flex;width:100%;overflow-x:auto;padding:10px 10px 10px 0;box-sizing:border-box}
/* Cambio 397: Val pidió sacar el límite de "4 compases" — ahora la
   ventana usa todo el ancho disponible de la pantalla (los compases que
   entren, entran; no se fuerza un número fijo). También se agrandó el
   compás en sí (ver .s936-ch-cont-cell, de 150px a 200px) para que los
   mini-mapas se vean más grandes y claros. */
/* Owner: mismo arreglo del hueco a la izquierda (ver
   .s936-ch-cont-scroller) -- .s936-ch-body (el contenedor de arriba)
   tiene su propio padding-left de 10px, que empujaba TODO este
   viewport (y con él, la columna pegada) 10px más a la derecha del
   borde real. Se cancela con un margin-left negativo, solo para este
   viewport puntual -- el padding de .s936-ch-body sigue intacto para
   el resto del Chart (título, metadatos, etc.). */
.s936-ch-cont-viewport{width:calc(100% + 8px);overflow:hidden;margin-left:-8px}
/* Cambio 389: se oculta la barra de scroll NATIVA del navegador (fea,
   pesada, abajo del todo) — el scroll sigue funcionando igual (rueda,
   touch, arrastre), solo no se dibuja la barra del sistema. Antes se
   reemplazaba por una barrita fina propia arriba
   (.s936-ch-cont-progress-track/-thumb) -- Owner: "borrar el antiguo
   péndulo arriba", quedó redundante frente al péndulo real de abajo
   (.s936-ch-cont-playhead), que ahora cumple las dos funciones
   (mostrar posición Y arrastrarse). Se retira esa barrita entera. */
.s936-ch-cont-scroller::-webkit-scrollbar{display:none}
.s936-ch-cont-scroller{scrollbar-width:none;-ms-overflow-style:none}
.s936-ch-cont-block{flex-shrink:0;padding:0 10px 0 0;min-width:220px;position:relative}
/* Owner: "el nombre de la sección en la regleta (ej Verso 1) esta muy
   arriba, bajarlo mas a nivel de titulo de la regleta, asi se ve la
   regleta menos alta" -- antes esto era una fila propia, aparte, ARRIBA
   de la regleta (ocupaba sus propios ~14px de alto). Se saca del flujo
   (position:absolute) y se pone AL MISMO nivel que la fila de la
   regleta (top:0, igual que .s936-ch-cont-rulerrow) -- ya no agrega su
   propia altura, la regleta completa queda más baja/compacta. Vive
   pegado con fondo sólido para que se lea limpio encima del primer
   compás de la sección (que además, siendo el primero, ya se identifica
   por este mismo letrero -- no hace falta ver también su número ahí). */
.s936-ch-cont-label{font-size:.55rem;font-weight:800;text-transform:uppercase;
  letter-spacing:.4px;white-space:nowrap;position:absolute;top:0;left:2px;
  z-index:5;background:#0b0d0d;padding:0 4px 0 0;border-radius:3px}
.s936-ch-cont-row{display:flex;gap:3px;margin-bottom:3px}
.s936-ch-cont-chordrow{min-height:76px;align-items:flex-start}
/* Cambio 414: Val aclaró que había pedido duplicar el ALTO, no el ancho
   — se revierte a 320px (posición cero, como antes del Cambio 413). */
/* Owner, con captura real: "la barra de controles de canales se debe
   quedar inmóvil cuando el play camina y la canción pasa por debajo".
   Antes este espaciador (con el mini-panel de Chart/Lyric adentro) era
   un hijo flex más de la fila -- al scrollear (el auto-scroll de
   práctica, o manual), se iba con el resto del contenido como cualquier
   otra celda. position:sticky lo clava al borde izquierdo real del
   scroller (.s936-ch-cont-scroller, el ancestro con overflow-x:auto) --
   sigue reservando su propio espacio en el flujo (nada se corre), pero
   ya no se va de la pantalla. Fondo sólido para que las celdas de
   compás no se transparenten por debajo al pasar. */
/* Owner: el panel de controles (Chart/Lyric/pistas) se perdía después de
   cierto compás -- position:sticky solo puede quedarse "pegado" dentro
   de los límites de SU PROPIA fila (la fila vive solo en el primer
   bloque/sección, con el ancho de ESA sección nada más). En cuanto el
   scroll avanza más que ese ancho, sticky se queda sin margen para
   seguir pegado y se suelta, arrastrado fuera de pantalla para siempre
   (no vuelve a aparecer en ninguna sección después de la primera). Se
   cambia a position:relative -- el desplazamiento real ahora lo pone
   JS por transform (ver syncStickyHeaderColumn más abajo), que no
   tiene ese límite y funciona en TODO el rango de scroll. */
.s936-ch-cont-headerspacer{width:248px;flex-shrink:0;transition:width .15s ease;position:relative;z-index:7;background:#0b0d0d}
/* Cambio 433: cuando el botón único de track-recorder.js colapsa TODAS
   las columnas de nombre a la vez (incluida esta, la de Chart/Lyric),
   320px → 56px — mismo ancho que la columna colapsada de instrumento,
   para que quede una tira pareja de arriba a abajo, como pidió Val
   viendo GarageBand. Este archivo no tiene el botón en sí (vive en
   track-recorder.js) — se entera por el evento
   'studio936:lanes-collapse-changed' (ver abajo, installLanesCollapseSync). */
.s936-ch-cont-headerspacer.is-collapsed{width:56px}
/* Cambio 436: riel de colapso — línea delgada de punta a punta del
   bloque, pegada al borde de la columna de 320px (o 56px colapsada).
   position:absolute sobre el bloque completo (Chart+Lyric+instrumentos,
   ver installLanesCollapseRail) — "left" lo mueve el listener del
   Cambio 433/436 cuando cambia el estado. */
.s936-lanes-collapse-rail{
  position:absolute;top:0;bottom:0;width:12px;margin-left:-12px;
  cursor:pointer;display:flex;align-items:center;justify-content:center;
  z-index:8;
}
.s936-lanes-collapse-rail:hover{background:rgba(0,255,204,.06)}
.s936-lanes-collapse-rail-dots{display:flex;flex-direction:column;gap:3px;pointer-events:none}
.s936-lanes-collapse-rail-dots span{
  width:3px;height:3px;border-radius:50%;
  background:rgba(200,255,240,.35);transition:background .15s ease;
}
.s936-lanes-collapse-rail:hover .s936-lanes-collapse-rail-dots span{background:#7dffe0}
/* Cambio 377/378: barra mini de sesión (Play/Loop/Zoom/Editar), ahora
   DENTRO de la columna fija de 160px (chordSpacer), en la misma fila
   que los mini-charts de acordes — mismo look de celda (fondo, radio,
   alineación vertical) para que se vea unánime con el resto de la fila. */
.s936-ch-mini-sesion-spacer{
  display:flex;align-items:center;justify-content:center;
  /* Fondo sólido (no el rgba(255,255,255,.05) traslúcido de antes) --
     ahora que la columna es sticky (ver .s936-ch-cont-headerspacer),
     necesita taparle el paso de verdad a las celdas de compás que
     scrollean por debajo, si no se transparentaban encima. */
  background:#0b0d0d;border-radius:5px;
  box-sizing:border-box;
  /* Cambio 408: revierte el Cambio 407 — Val aclaró que NO quiere que se
     centre respecto a toda la celda (nombre del acorde + diagrama
     juntos, más alta) — quiere que quede a la altura del DIAGRAMA
     nomás, alineada abajo, en línea con el mini-mapa, ignorando el
     renglón del nombre del acorde que está arriba. */
  align-self:flex-end;
  /* Cambio 414: se duplica el ALTO de la caja (antes ~24px de contenido
     natural, ahora 48px mínimo) — Val aclaró que había pedido esto, no
     el ancho (que se revirtió a 320px). Los botones (centrados con
     align-items:center, ya presente) quedan en el medio de esta caja
     más alta. */
  /* Cambio 415: se sube un poco más (48px → 56px) y queda como el
     ESTÁNDAR — TODAS las barras de canal (Chart, Lyric, y las que se
     agreguen a futuro con instrumentos) usan esta misma clase, así que
     comparten automáticamente la misma altura, sin tener que repetir el
     valor en cada una. */
  /* Cambio 433: 56px → 68px — sube junto con .s936tr-lanelabel en
     track-recorder.js (Cambio 431), que ahora mide 68px para igualar el
     chip de acorde (.s936-ch-fret-mini). Como esta clase es el ESTÁNDAR
     compartido (comentario de arriba), este único cambio ya empareja
     Chart, Lyric e instrumentos de una vez. */
  min-height:68px;
}
/* Cambio 444: BUG real encontrado — esta barra vivía dentro de un
   spacer con justify-content:center (.s936-ch-mini-sesion-spacer) sin
   ancho propio, así que quedaba centrada a su tamaño de CONTENIDO en
   vez de ocupar los 320px reales. Por eso el slider de volumen
   (flex:1) nunca tenía espacio real para crecer — flex:1 solo funciona
   si el contenedor mismo está forzado a un ancho, y acá no lo estaba.
   Con width:100% + el mismo padding horizontal que .s936tr-lanelabel en
   track-recorder.js (8px), el volumen de Chart/Lyric queda con el
   MISMO ancho real que el de los instrumentos, no solo el mismo CSS. */
.s936-ch-mini-sesion-bar{
  display:flex;align-items:center;gap:10px;margin:0;
  width:100%;box-sizing:border-box;padding:0 10px 0 8px;
}
/* Cambio 379 (ajuste): el control "+" reusado de track-recorder.js trae
   su propio margin-top pensado para la lista vertical de pistas — acá,
   en línea con el ícono de canal, hay que resetearlo para que no quede
   descolgado. */
.s936-ch-mini-sesion-bar .s936tr-laneadd{margin-top:0}
/* Cambio 442: agrandado — MISMO valor que .s936tr-lanebtn-lg en
   track-recorder.js (26→29px). Si se cambia uno, cambiar el otro. */
/* Cambio 444: EXACTO igual que .s936tr-lanebtn-lg en track-recorder.js
   — antes tenía padding:0 6px (ensanchaba el botón más allá de 29px
   real con texto largo como "☰"/"✎") y font-size en rem en vez de px
   (.78rem ≈ 12.48px vs 15px real de instrumentos), dos diferencias que
   hacían que no se vieran 100% iguales aunque el número base (29px)
   coincidiera. */
.s936-ch-mini-sesion-btn{
  width:29px;height:29px;padding:0;
  border-radius:6px;border:1px solid rgba(255,255,255,.12);
  background:rgba(255,255,255,.04);color:rgba(255,255,255,.75);
  font-size:15px;line-height:1;cursor:pointer;
  display:inline-flex;align-items:center;justify-content:center;
}
.s936-ch-mini-sesion-btn:hover{background:rgba(255,255,255,.1)}
.s936-ch-mini-sesion-btn.is-active{background:rgba(0,255,204,.2);border-color:rgba(0,255,204,.45);color:#7dffe0}
.s936-ch-mini-sesion-btn.is-placeholder{opacity:.4;cursor:not-allowed}
/* Cambio 439: el ícono de canal (🎼/🎤) pasa de texto plano a un chip
   redondeado con fondo tenue del color del canal — Val dijo que "no
   está bonito", y comparado con el ícono de instrumento (que al menos
   tiene tamaño consistente) este quedaba como un emoji suelto sin peso
   visual. .is-chart y .is-lyric dan el color — antes era un
   channelIcon.style.color puesto a mano en JS, ahora es CSS, más fácil
   de ajustar. Cambio 442: agrandado, mismo criterio que arriba. */
.s936-ch-mini-sesion-channel-icon{
  font-size:1.6rem;line-height:1;display:inline-flex;align-items:center;
  justify-content:center;width:50px;height:50px;border-radius:10px;flex-shrink:0;
}
.s936-ch-mini-sesion-channel-icon.is-chart{overflow:hidden;background:rgba(0,255,204,.14);border:1px solid rgba(0,255,204,.3)}
.s936-ch-mini-sesion-channel-icon.is-lyric{background:rgba(55,138,221,.14);border:1px solid rgba(55,138,221,.35)}
/* Cambio 439: nombre del canal ("Chart"/"Lyric") — mismo criterio visual
   que .s936tr-lanename en track-recorder.js (Cambio 367), para que esta
   barra tenga tantos elementos como una fila de instrumento. */
/* Cambio 442: width FIJO 50px (no max-width) — MISMO valor que
   .s936tr-lanename en track-recorder.js. Antes eran 44px acá vs 52px
   allá, esa diferencia desalineaba los íconos entre Chart/Lyric y las
   filas de instrumento. Si se cambia acá, cambiar allá también. */
.s936-ch-mini-sesion-name{
  font-size:.78rem;font-weight:700;color:#e2ecea;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0;
}
/* Cambio 441: mismo slider fino/elegante que .s936tr-lanevol en
   track-recorder.js — antes usaba accent-color, que en muchos
   navegadores sigue dibujando una pista y perilla gruesas (Val: "muy
   grande y muy tosco"). Con -webkit-appearance:none + pseudo-elementos
   se controla el tamaño real. */
.s936-ch-mini-vol{display:flex;align-items:center;width:104px;flex-shrink:0;}
/* Cabecera de canal en dos renglones, igual en Chart, Lyric, Voz e
   instrumentos: ícono grande; arriba nombre y volumen; abajo los botones. */
.s936-lane-col{display:flex;flex-direction:column;justify-content:center;gap:5px;flex:1;min-width:0;}
.s936-lane-line{display:flex;align-items:center;gap:6px;min-width:0;}
.s936-ch-mini-vol input[type=range]{
  -webkit-appearance:none;appearance:none;width:100%;height:16px;
  background:transparent;cursor:pointer;margin:0;
}
.s936-ch-mini-vol input[type=range]::-webkit-slider-runnable-track{
  height:4px;border-radius:2px;background:rgba(255,255,255,.15);
}
.s936-ch-mini-vol input[type=range]::-webkit-slider-thumb{
  -webkit-appearance:none;appearance:none;width:12px;height:12px;
  border-radius:50%;background:#5be8c9;margin-top:-4px;
  box-shadow:0 0 4px rgba(91,232,201,.5);
}
.s936-ch-mini-vol input[type=range]::-moz-range-track{
  height:4px;border-radius:2px;background:rgba(255,255,255,.15);
}
.s936-ch-mini-vol input[type=range]::-moz-range-thumb{
  width:12px;height:12px;border-radius:50%;background:#5be8c9;
  border:none;box-shadow:0 0 4px rgba(91,232,201,.5);
}
/* Cambio 438: cuando el riel colapsa la columna (56px), TODO adentro de
   la barra de Chart/Lyric se oculta EXCEPTO el ícono de canal (🎼/🎤) —
   antes no había ninguna regla acá, así que los botones simplemente se
   apretaban/desbordaban dentro de los 56px en vez de reducirse a un
   solo ícono, como sí hacían las filas de instrumento desde el Cambio
   431. */
.s936-ch-cont-headerspacer.is-collapsed .s936-ch-mini-sesion-bar{padding:0 4px}
.s936-ch-cont-headerspacer.is-collapsed .s936-ch-mini-sesion-channel-icon{width:36px;height:36px}
.s936-ch-cont-headerspacer.is-collapsed .s936-ch-mini-sesion-channel-icon svg{width:35px;height:35px}
.s936-ch-cont-headerspacer.is-collapsed .s936-ch-mini-sesion-bar > *:not(.s936-ch-mini-sesion-channel-icon){
  display:none;
}
/* Cambio 438: menú "⋮" de las barras de Chart/Lyric — mismo patrón de
   portal a document.body que .s936tr-lanemenu en track-recorder.js
   (Cambio 435), pero con su propia clase para no depender de que ese
   archivo haya cargado su <style> primero. */
.s936-ch-mini-more-wrap{position:relative;flex-shrink:0}
.s936-ch-mini-more-menu{display:none;position:fixed;margin-top:2px;
  background:#0d1a1a;border:1px solid rgba(91,232,201,.3);border-radius:8px;
  padding:8px;z-index:99999;box-shadow:0 8px 24px rgba(0,0,0,.5);min-width:190px;}
.s936-ch-mini-more-menu.is-open{display:flex;flex-direction:column;gap:6px;}
.s936-ch-mini-more-menu button{padding:6px 8px;border-radius:6px;
  border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);
  color:#c9d8d5;font-size:.68rem;cursor:pointer;text-align:left;}
.s936-ch-mini-more-menu button:hover{background:rgba(255,255,255,.1)}
.s936-ch-mini-more-menu button.is-active{background:rgba(0,255,204,.2);border-color:rgba(0,255,204,.45);color:#7dffe0;}
/* Cambio 384: popover de selección de secciones para el Zoom (1 o 2). */
.s936-ch-zoom-picker{
  z-index:10070;background:#0c1017;border:1px solid rgba(0,255,204,.3);
  border-radius:8px;padding:10px;width:300px;box-shadow:0 8px 24px rgba(0,0,0,.5);
}
.s936-ch-zoom-picker-title{font-size:.7rem;font-weight:800;color:#e8fffb;margin-bottom:2px;text-transform:none;letter-spacing:.2px}
.s936-ch-zoom-picker-subtitle{font-size:.6rem;font-weight:700;color:#bfffee;margin-bottom:8px;text-transform:none;letter-spacing:.2px}
.s936-ch-zoom-picker-notice{
  font-size:.6rem;font-weight:700;color:#ffb020;
  background:rgba(255,176,32,.12);border:1px solid rgba(255,176,32,.4);
  border-radius:5px;padding:5px 7px;margin-bottom:8px;
}
.s936-ch-zoom-picker-chips{display:flex;flex-wrap:wrap;gap:5px;max-height:160px;overflow-y:auto;margin-bottom:10px}
/* Cambio 416: envoltura arrastrable de cada chip (chip + botón ✕ de
   borrar juntos), y su estado mientras se está arrastrando. */
.s936-ch-zoom-chip-wrap{display:flex;align-items:center;gap:2px;cursor:grab}
.s936-ch-zoom-chip-wrap.is-dragging{opacity:.4}
.s936-ch-zoom-chip-del{
  border:none;background:rgba(255,90,90,.12);color:rgba(255,140,140,.8);
  border-radius:50%;width:16px;height:16px;font-size:.55rem;line-height:1;
  cursor:pointer;flex-shrink:0;
}
.s936-ch-zoom-chip-del:hover{background:rgba(255,90,90,.3);color:#ffb3b3}
.s936-ch-zoom-picker-draghint{font-size:.55rem;color:rgba(255,255,255,.4);margin-bottom:8px;font-style:italic}
/* Cambio 417: mini-menú de mantener presionado el chip, y el "+" chico
   de adicionar sección debajo de la lista. */
.s936-ch-chip-menu{
  z-index:10080;background:#111720;border:1px solid rgba(0,255,204,.35);
  border-radius:6px;padding:4px;box-shadow:0 6px 16px rgba(0,0,0,.5);
  display:flex;flex-direction:column;min-width:110px;
}
.s936-ch-chip-menu-item{
  background:none;border:none;color:#e8fffb;text-align:left;
  padding:6px 8px;font-size:.62rem;font-weight:700;border-radius:4px;cursor:pointer;
}
.s936-ch-chip-menu-item:hover{background:rgba(0,255,204,.14)}
.s936-ch-chip-menu-item.danger{color:#ff8080}
.s936-ch-chip-menu-item.danger:hover{background:rgba(255,90,90,.14)}
.s936-ch-zoom-add-chip{
  width:24px;height:24px;border-radius:50%;
  border:1px dashed rgba(0,255,204,.4);background:rgba(0,255,204,.06);
  color:#7dffe0;font-size:.85rem;line-height:1;cursor:pointer;margin-bottom:8px;
}
.s936-ch-zoom-add-chip:hover{background:rgba(0,255,204,.16);border-style:solid}
.s936-ch-zoom-addform{
  display:none;flex-direction:column;gap:6px;margin-bottom:10px;
  background:rgba(255,255,255,.04);border:1px solid rgba(0,255,204,.2);
  border-radius:6px;padding:8px;
}
.s936-ch-zoom-addform-select,
.s936-ch-zoom-addform-input,
.s936-ch-zoom-addform-bars{
  background:#0c1017;border:1px solid rgba(255,255,255,.18);color:#e8fffb;
  border-radius:5px;padding:5px 7px;font-size:.62rem;width:100%;box-sizing:border-box;
}
.s936-ch-zoom-addform-submit{
  background:#00ffcc;color:#00201c;border:none;border-radius:5px;
  padding:6px;font-size:.62rem;font-weight:800;cursor:pointer;
}
.s936-ch-zoom-addform-submit:hover{background:#3dffdb}
.s936-ch-zoom-chip{
  border-radius:14px;border:1px solid var(--chip-color, rgba(255,255,255,.3));
  background:rgba(255,255,255,.05);
  color:#d8f4ee;font-size:.62rem;padding:4px 10px;cursor:pointer;
}
.s936-ch-zoom-chip:hover{filter:brightness(1.3)}
.s936-ch-zoom-chip.is-selected{background:var(--chip-color, #00ffcc);border-color:var(--chip-color, #00ffcc);color:#00201c;font-weight:700}
.s936-ch-zoom-picker-actions{display:flex;flex-wrap:wrap;justify-content:space-between;gap:5px}
.s936-ch-zoom-picker-btn{border-radius:6px;padding:5px 8px;font-size:.58rem;font-weight:700;cursor:pointer;border:1px solid transparent;display:flex;align-items:center;gap:3px;flex:1;justify-content:center;white-space:nowrap}
.s936-ch-zoom-picker-btn-icon{font-size:.72rem;line-height:1}
.s936-ch-zoom-picker-btn.ghost{background:transparent;border-color:rgba(255,255,255,.2);color:rgba(255,255,255,.6)}
.s936-ch-zoom-picker-btn.ghost:hover{border-color:rgba(255,255,255,.4);color:#fff}
.s936-ch-zoom-picker-btn.primary{background:#00ffcc;color:#00201c}
.s936-ch-zoom-picker-btn.primary:hover{background:#3dffdb}
.s936-ch-cont-zoombtn{width:100%;background:rgba(0,255,204,.08);border:1px solid rgba(0,255,204,.3);
  border-radius:6px;color:#7dffe0;font-size:.6rem;font-weight:700;padding:5px 4px;cursor:pointer;}
.s936-ch-cont-zoombtn:hover{background:rgba(0,255,204,.16)}
/* Cambio 434: fila de regla (número de compás + mm:ss real) — mismo
   ancho fijo (320px) que .s936-ch-cont-cell para quedar SIEMPRE alineada
   verticalmente con el acorde de abajo, sin cálculo de sincronización
   aparte (se mueve con el mismo scroll horizontal porque es parte del
   mismo bloque de sección). */
/* Owner: el panel de controles (ver .s936-ch-cont-headerspacer) se veía
   tapado por el contenido de secciones más adelante, aunque ya estaba
   bien pegado -- causa real encontrada: "opacity" en el CONTENEDOR de
   la fila (acá) crea su propio contexto de apilamiento y ATRAPA el
   z-index alto del espaciador adentro de él -- ese contexto completo
   (fila 1, con todo y espaciador) termina perdiendo contra la fila de
   CUALQUIER sección siguiente (más adelante en el HTML), sin importar
   qué z-index tenga el espaciador por dentro. Se saca el opacity de la
   fila y se pone en cada celda/badge por separado -- mismo look visual
   (regla más tenue), sin atrapar nada.  */
.s936-ch-cont-rulerrow{margin-bottom:5px}
.s936-ch-cont-rulercell{
  width:320px;max-width:320px;flex-shrink:0;box-sizing:border-box;
  font-size:.55rem;font-weight:700;color:#7fa8a0;text-align:center;
  letter-spacing:.3px;font-variant-numeric:tabular-nums;
  border-bottom:1px solid rgba(255,255,255,.08);padding-bottom:2px;
  opacity:.75;
}
/* Owner: marcas de tiempo (4 por compás) debajo del número de compás,
   como una regla de GarageBand — cada columna del grid ocupa un tiempo
   exacto (320px/4), así que la rayita queda alineada con el tiempo real
   sin ningún cálculo aparte. */
.s936-ch-cont-rulerbeats{display:grid;grid-template-columns:repeat(4,1fr);height:6px;margin-top:2px}
.s936-ch-cont-rulerbeat{border-left:1px solid rgba(255,255,255,.16);height:100%}
.s936-ch-cont-rulerbeat.is-downbeat{border-left-color:rgba(255,255,255,.42);border-left-width:2px}
.s936-ch-cont-tempo-badge{
  display:flex;align-items:center;justify-content:center;height:100%;
  font-size:.56rem;font-weight:800;color:#7fa8a0;letter-spacing:.4px;
  font-variant-numeric:tabular-nums;opacity:.75;
}
.s936-ch-cont-headerspacer.is-collapsed .s936-ch-cont-tempo-badge{font-size:.46rem}
.s936-ch-cont-headerspacer.is-collapsed .s936-ch-cont-home{display:none}
.s936-ch-cont-home{display:flex;align-items:center;justify-content:center;width:26px;height:20px;margin-right:8px;padding:0;border:1px solid rgba(255,255,255,.16);border-radius:6px;background:transparent;color:#bfe9df;font-size:11px;line-height:1;cursor:pointer}
.s936-ch-cont-home:hover{background:rgba(255,255,255,.1)}
.s936-ch-cont-rulerrow,.s936tr-lanetrack{cursor:pointer}
.s936-ch-cont-playhead-where{position:absolute;top:-2px;left:16px;padding:3px 7px;border-radius:6px;background:#fff;color:#0b0f10;font:700 11px/1.1 Inter,system-ui,sans-serif;white-space:nowrap;pointer-events:none}
.s936-ch-cont-cell{background:rgba(255,255,255,.05);border-radius:5px;
  padding:4px 6px;font-size:.62rem;text-align:center;
  /* Cambio 389: ancho FIJO (no solo mínimo) — antes con min-width:150px,
     una letra larga ("hola hola hala hola") empujaba la celda más ancha
     que el compás de acorde correspondiente, desalineando las dos filas.
     Ahora el compás de letra NUNCA puede ser más ancho que el de acorde
     de al lado — si el texto no entra, se parte en más de una línea
     (ver word-break en .s936-ch-lyric-beat), la celda no crece. */
  width:320px;max-width:320px;
  flex-shrink:0;box-sizing:border-box}
.s936-ch-cont-cell.chord{font-weight:700;color:#e8f4f2;cursor:pointer;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.s936-ch-cont-cell.chord:hover{background:rgba(0,255,204,.1)}
/* Owner: "en esta vista DAW debe verse la nota" -- ya no se esconde el
   acorde detrás de "%" en un compás repetido (ver JS) -- esto solo
   atenúa un poco el bloque completo para distinguir a simple vista
   "sigue el mismo acorde" de "acá cambia", sin ocultar la nota real. */
.s936-ch-cont-cell.chord.is-repeat{opacity:.62}
.s936-ch-cont-chordname{overflow:hidden;text-overflow:ellipsis;font-size:.6rem}
.s936-ch-cont-segwrap{
  display:grid;
  /* Cambio 387: MISMA grilla de 4 columnas iguales que ya usa la letra
     (.s936-ch-lyric-beats) — antes acá era flex con reparto equitativo
     entre "cuántos segmentos hay" (1 a 4), sin relación con EN QUÉ
     tiempo real empieza cada uno. Un acorde que dura 3 tiempos y otro
     que dura 1 quedaban 50/50 (mitad y mitad), en vez de 75%/25% — por
     eso no coincidía con la letra de abajo, que sí respeta los 4
     tiempos reales. Ahora cada segmento ocupa tantas columnas como
     tiempos dura de verdad (ver grid-column puesto en JS).
  */
  grid-template-columns:repeat(4,1fr);
  gap:2px;margin-top:2px;
}
/* Cambio 399: separador sutil ENTRE acordes agrupados en el mismo
   compás (solo aparece cuando hay más de 1 — un compás de 1 solo acorde
   no lleva nada). Es una línea fina a la izquierda de cada segmento,
   salvo el primero — no un cambio de fondo/color, tal como pidió Val. */
.s936-ch-cont-seg{min-width:0}
.s936-ch-cont-seg + .s936-ch-cont-seg{border-left:1px solid rgba(255,255,255,.14)}
.s936-ch-cont-minireal{
  /* Cambio 392: BUG real encontrado — este mini-mapa tenía un ancho FIJO
     de 129px pegado, sin importar el espacio real disponible. Con 1 solo
     acorde por compás (150px libres) casi entraba y no se notaba; con 2,
     3 o 4 acordes en el mismo compás (cada uno con una fracción chica de
     esos 150px), el mini-mapa de 129px se salía de su propio segmento y
     se montaba encima del vecino — eso era la "mezcla" que se veía. Con
     width:100% + overflow:hidden, cada mini-mapa ahora se ajusta SIEMPRE
     al espacio real de su propio segmento, sea 1, 2, 3 o 4 por compás —
     nunca invade al de al lado. */
  width:100%;margin-top:1px;pointer-events:none;overflow:hidden;
}
/* Cambio 394: Val pidió sacar la línea vertical (el borde del diagrama de
   guitarra/piano) que marca el inicio de cada compás — ya se distingue
   bien un compás de otro por el acorde y la letra, no hace falta el
   borde también. Se saca SOLO acá (dentro de Vista Continua); el
   editor principal, donde este mismo diagrama también se usa, no se
   toca — ahí el borde sigue como siempre. */
.s936-ch-cont-minireal .s936-ch-fret-mini,
.s936-ch-cont-minireal .s936-ch-piano-mini{
  border:none;
}
.s936-ch-cont-cell.lyric{color:#9fd8cc;white-space:normal;word-break:break-word;
  line-height:1.25;min-height:2.4em}
/* Owner: "péndulo blanco desde la reglera hasta el último canal...
   debe viajar con el play, se puede mover manualmente". El elemento
   de afuera (.s936-ch-cont-playhead) es el ÁREA DE AGARRE -- 14px
   invisibles, centrados sobre la línea real, para poder arrastrarlo
   cómodo con el mouse/dedo sin tener que acertarle a un pixel exacto.
   La línea visible en sí (.s936-ch-cont-playhead-line, 2px, blanca)
   vive centrada adentro. El playhead es hijo directo de
   .s936-ch-cont-scroller (position:relative, puesto por JS) -- no de
   un .s936-ch-cont-block en particular -- así que position:absolute;
   top:0;bottom:0 lo estira solo (sin JS) al alto real del scroller,
   que por el flex de sus bloques (align-items:stretch, default) ya
   iguala al bloque más alto: desde la fila de la reglera hasta la
   última fila (Chart/Lyric/pistas grabadas). */
.s936-ch-cont-playhead{position:absolute;top:0;bottom:0;left:0;width:14px;margin-left:-7px;
  cursor:ew-resize;
  /* Cambio 424 (antes) lo dejaba display:none hasta el primer Play --
     correcto cuando era solo decorativo. Ahora es un control real
     (arrastrable) desde el primer momento, así que tiene que estar
     visible YA, en su posición inicial (arranque de la melodía, ver
     el transform inicial puesto por JS al crearlo) -- si no, no hay
     nada que agarrar para arrastrar antes de darle Play. */
  /* Owner: "cuando esta play se mueve, vibra de miedo" -- causa real:
     esta transition SEGUÍA viva de cuando el péndulo saltaba de golpe
     compás por compás (sin interpolar). Desde que tick() ya interpola
     él mismo, pixel a pixel, con el tiempo real (ver Cambio 396 más
     abajo), esta transition queda compitiendo con esos ~60 cambios de
     transform por segundo -- cada frame nuevo le pisa la animación
     anterior a medio camino, y el resultado visual es un temblor
     constante en vez de un movimiento parejo. Se saca -- el
     movimiento ya es suave por sí solo (lo pone tick()), y arrastrarlo
     a mano responde al instante, sin el retraso de la transition. */
  pointer-events:auto;z-index:9}
.s936-ch-cont-playhead-line{position:absolute;top:0;bottom:0;left:50%;width:2px;margin-left:-1px;
  background:#fff;box-shadow:0 0 8px rgba(255,255,255,.75);pointer-events:none}
/* Owner: "el pendulo debe tener una cabeza como una mini flecha
   apuntando hacia donde va, parecido al de garageband" — triangulito
   sólido pegado arriba de la línea, apuntando a la derecha (el sentido
   en que translateX crece mientras avanza la canción). */
.s936-ch-cont-playhead-head{
  position:absolute;top:0;left:50%;width:0;height:0;
  border-top:5px solid transparent;border-bottom:5px solid transparent;
  border-left:8px solid #fff;
  filter:drop-shadow(0 0 3px rgba(255,255,255,.7));pointer-events:none}
.s936-ch-cont-cell.chord.is-playing{background:rgba(0,255,204,.22);outline:1px solid #00ffcc}
/* Cambio 388: mismo resaltado, pero a nivel de SEGMENTO (un tiempo
   puntual dentro de un compás con varios acordes) — antes solo existía
   para la celda completa del compás. */
.s936-ch-cont-seg.is-playing{background:rgba(0,255,204,.22);outline:1px solid #00ffcc;border-radius:4px}
.s936-ch-cont-cell.lyric.is-playing{background:rgba(0,255,204,.16);color:#e8fffb;font-weight:700}
#s936-chart-view-panel{font-family:system-ui,sans-serif;color:#fff;isolation:isolate}
.s936-ch-change-banner{
  position:sticky;top:0;z-index:12;
  display:inline-flex;align-items:center;gap:6px;
  margin:8px 10px 0;padding:4px 9px;text-align:left;
  background:rgba(0,255,204,.10);
  border:1px solid rgba(0,255,204,.26);
  border-radius:999px;
  color:#bfffee;font-size:.52rem;font-weight:900;text-transform:uppercase;
  letter-spacing:.6px
}
.s936-chart-main-panel{
  width:100%;
  min-height:calc(100vh - 128px);
  max-height:calc(100vh - 112px);
  overflow:auto;
  background:#090b11;
  border-top:1px solid rgba(0,255,204,.16);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.04);
}
/* Cambio 27: escenario compacto.
   En Chart activo conservamos los comandos Play/Groove del Main,
   pero ocultamos la banda grande de estado/step-grid para ganar hoja. */
body.s936-chart-stage .status-bar{
  display:flex!important;
  align-items:center!important;
  justify-content:center!important;
  min-height:0!important;
  height:auto!important;
  padding:6px 10px!important;
  margin:0!important;
  gap:0!important;
  background:rgba(10,12,16,.88)!important;
  border-bottom:1px solid rgba(0,255,204,.18)!important;
}
body.s936-chart-stage .status-bar .now-box{
  display:none!important;
}
body.s936-chart-stage .status-bar .transport{
  display:flex!important;
  align-items:center!important;
  justify-content:center!important;
  gap:8px!important;
  margin:0!important;
  width:auto!important;
}
body.s936-chart-stage main.main,
body.s936-chart-stage main{
  padding-top:0!important;
  margin-top:0!important;
}
body.s936-chart-stage #s936-chart-view-panel{
  border-top:1px solid rgba(0,255,204,.32);
  margin-top:0!important;
}

.status-bar .transport button.s936-chart-transport-on{
  outline:2px solid rgba(0,255,204,.55)!important;
  box-shadow:0 0 18px rgba(0,255,204,.18)!important;
}


/* Cambio 28 · escenario más alto y limpieza del main antiguo.
   Conserva el header superior y los comandos de transporte,
   pero el Chart ocupa el escenario sin la franja vieja de ayuda/saltar. */
body.s936-chart-stage .status-bar{
  min-height:38px!important;
  height:38px!important;
  padding:3px 8px!important;
  margin:0!important;
  display:flex!important;
  align-items:center!important;
  justify-content:center!important;
  background:rgba(10,12,16,.96)!important;
  border-bottom:1px solid rgba(0,255,204,.18)!important;
}
body.s936-chart-stage .status-bar .now-box{
  display:none!important;
}
body.s936-chart-stage .status-bar .transport{
  display:flex!important;
  align-items:center!important;
  justify-content:center!important;
  gap:7px!important;
  margin:0!important;
  width:auto!important;
  min-height:32px!important;
  height:32px!important;
}
body.s936-chart-stage .status-bar .transport .btn,
body.s936-chart-stage .status-bar .transport button{
  min-height:30px!important;
  padding-top:6px!important;
  padding-bottom:6px!important;
}
body.s936-chart-stage main.main,
body.s936-chart-stage main{
  margin-top:0!important;
  padding-top:0!important;
}
body.s936-chart-stage main.main > :not(#s936-chart-view-panel),
body.s936-chart-stage main > :not(#s936-chart-view-panel){
  display:none!important;
  visibility:hidden!important;
  height:0!important;
  min-height:0!important;
  max-height:0!important;
  overflow:hidden!important;
  opacity:0!important;
  pointer-events:none!important;
}
body.s936-chart-stage #s936-chart-view-panel,
body.s936-chart-stage .s936-chart-main-panel{
  margin-top:0!important;
  border-top:1px solid rgba(0,255,204,.30)!important;
  min-height:calc(100vh - 152px)!important;
}
body.s936-chart-stage #s936-chart-view-panel .s936-ch-body{
  padding-top:6px!important;
}


/* Cambio 39 · Escenario más alto: Chart pegado a los controles superiores. */
body.s936-chart-stage .status-bar{
  min-height:30px!important;
  height:30px!important;
  padding:1px 6px!important;
  margin:0!important;
  overflow:hidden!important;
  background:rgba(8,10,14,.98)!important;
}
body.s936-chart-stage .status-bar .now-box,
body.s936-chart-stage .status-bar .step-grid,
body.s936-chart-stage .status-bar .current-part-pill,
body.s936-chart-stage .status-bar .label-small,
body.s936-chart-stage .status-bar #sectionLabel,
body.s936-chart-stage .status-bar #measureLabel,
body.s936-chart-stage .status-bar #chordLabel{
  display:none!important;
}
body.s936-chart-stage .status-bar .transport{
  height:29px!important;
  min-height:29px!important;
}
body.s936-chart-stage .status-bar .transport button,
body.s936-chart-stage .status-bar .transport .btn{
  min-height:26px!important;
  height:26px!important;
  padding:4px 10px!important;
  font-size:.62rem!important;
}
body.s936-chart-stage main.main,
body.s936-chart-stage main{
  margin-top:0!important;
  padding-top:0!important;
}
body.s936-chart-stage main .jump,
body.s936-chart-stage main .jump-to-part,
body.s936-chart-stage main .jump-section,
body.s936-chart-stage main .section-jump,
body.s936-chart-stage main .part-jump,
body.s936-chart-stage main [class*="jump"],
body.s936-chart-stage main [id*="jump"],
body.s936-chart-stage main [class*="Jump"],
body.s936-chart-stage main [id*="Jump"]{
  display:none!important;
  height:0!important;
  min-height:0!important;
  margin:0!important;
  padding:0!important;
  overflow:hidden!important;
}
body.s936-chart-stage #s936-chart-view-panel,
body.s936-chart-stage .s936-chart-main-panel{
  margin-top:0!important;
  min-height:calc(100vh - 118px)!important;
  max-height:calc(100vh - 110px)!important;
  border-top:1px solid rgba(0,255,204,.26)!important;
}
body.s936-chart-stage #s936-chart-view-panel 
/* Cambio 40 · Chart respeta el dock flexible cuando el guard detecta invasión. */
/* Cambio 370/371/372: toda esta historia (margin-left/width dinámicos
   calculados con calc(), sincronizados con la geometría real del rail y
   el Docker) se REVIERTE en el Cambio 373. Val aclaró el diseño real:
   el Chart NUNCA debe moverse ni cambiar de ancho — ni en "Play"
   (pantalla completa siempre) ni en "Compose" (mismo estado de pantalla
   completa; la barra/Docker son overlays que flotan POR ENCIMA con
   z-index, sin reservarles espacio nunca). Todo el sistema de
   "complemento matemático" de los Cambios 371/372 estaba resolviendo
   bien un problema que no debía existir — por eso ningún ajuste de
   números se notaba: el margen de reposo nunca cambió de ~78px en
   ningún cambio anterior. Ahora el Chart es simplemente 100% de ancho,
   sin margen, siempre — el atributo data-s936-dock-flex ya no controla
   nada acá (puede seguir poniéndose/sacándose en suite-pro.js sin
   efecto, es inofensivo, no se tocó por separado). El rail
   (#s936HoverRail, z-index:10062) y el Docker (#s936SuitePro,
   z-index:10060) ya flotan muy por encima del Chart (z-index:4) — el
   solapamiento visual ya estaba resuelto por el z-index, nunca hizo
   falta correr el Chart. */
body.s936-chart-stage #s936-chart-view-panel,
body.s936-chart-stage .s936-chart-main-panel{
  margin-left:0!important;
  width:100%!important;
}
/* Cambio 374 (REVERTIDO en el Cambio 375, a pedido explícito de Val,
   confirmado): se había agregado acá un padding-left al contenido,
   solo cuando la barra de íconos está visible, para que el primer
   acorde no naciera tapado debajo de la barra (que flota encima por
   z-index). Val confirmó que prefiere que el contenido arranque
   siempre en 0, aunque eso implique que el primer acorde/compás quede
   tapado debajo de la barra mientras está colapsada. Se deja la regla
   comentada (no borrada) con el porqué, por si se decide revertir esta
   decisión más adelante. */
/*
body.s936-rail-visible.s936-chart-stage #s936-chart-view-panel{
  padding-left:calc(var(--s936-rail-left) + var(--s936-rail-w) + var(--s936-rail-gap))!important;
}
*/



/* Cambio 44 · escenario derecho estable: Chart siempre gana sobre piano/main, sin scroll horizontal global */
html, body{
  overflow-x:hidden!important;
}
body.s936-chart-stage main.main,
body.s936-chart-stage main{
  overflow-x:hidden!important;
  width:auto!important;
  max-width:100vw!important;
}
body.s936-chart-stage #s936-chart-view-panel,
body.s936-chart-stage .s936-chart-main-panel{
  display:block!important;
  visibility:visible!important;
  opacity:1!important;
  position:relative!important;
  z-index:4!important;
  /* Cambio 372: margin-left/width/max-width SACADOS de acá — esta regla
     (Cambio 27/28, vieja) venía DESPUÉS de la regla del Cambio 371 en
     este mismo archivo, así que le ganaba en la cascada y anulaba por
     completo el cálculo del complemento. Ahora margin-left Y width se
     definen juntos, una sola vez, en el bloque del Cambio 371/372 más
     arriba en este archivo — no toques margin-left/width acá de nuevo,
     o volvés a romper la alineación. */
  overflow-x:hidden!important;
  background:#090b11!important;
}
body.s936-chart-stage #pianoContainer,
body.s936-chart-stage #fretboardContainer,
body.s936-chart-stage #keyboardContainer,
body.s936-chart-stage #instrumentSurface,
body.s936-chart-stage .piano-container,
body.s936-chart-stage .fretboard-container,
body.s936-chart-stage .instrument-surface,
body.s936-chart-stage .s936-main-piano{
  display:none!important;
  visibility:hidden!important;
  height:0!important;
  max-height:0!important;
  overflow:hidden!important;
  opacity:0!important;
}

.s936-ch-head{
  padding:5px 10px 4px!important;
}
body.s936-chart-stage #s936-chart-view-panel .s936-ch-body{
  padding:4px 8px 32px!important;
}
body.s936-chart-stage #s936-chart-view-panel .s936-ch-sec{
  margin-bottom:12px!important;
}

.s936-ch-head{
  display:flex;align-items:center;justify-content:space-between;
  padding:8px 14px 7px;border-bottom:1px solid rgba(255,255,255,.08);
  background:#0d0f18;position:sticky;top:0;z-index:10;gap:10px
}
.s936-ch-title{font-size:.72rem;font-weight:900;color:#00ffcc;text-transform:uppercase;letter-spacing:.8px}
.s936-ch-meta{font-size:.5rem;color:rgba(255,255,255,.35);margin-top:1px}
/* Cambio 441: fila que envuelve metaEl + el ícono de "Editar secciones"
   (mudado acá desde la barra de Chart) — flex row simple, deja lugar
   para agregar más íconos a este sector más adelante. */
.s936-ch-meta-row{display:flex;align-items:center;gap:6px;margin-top:1px}
.s936-ch-meta-row .s936-ch-meta{margin-top:0}
.s936-ch-meta-icon-btn{
  width:18px;height:18px;padding:0;border-radius:4px;
  border:1px solid rgba(0,255,204,.25);background:rgba(0,255,204,.06);
  color:#7dffe0;font-size:.6rem;cursor:pointer;line-height:1;
  display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;
}
.s936-ch-meta-icon-btn:hover{background:rgba(0,255,204,.16)}
.s936-ch-meta.focus{color:#ffe066;font-weight:900;text-transform:uppercase;letter-spacing:.45px}

.s936-ch-inst-wrap{position:relative}
.s936-ch-inst-btn{
  font-size:.52rem;font-weight:700;text-transform:uppercase;letter-spacing:.5px;
  background:rgba(255,91,234,.14);border:1px solid rgba(255,91,234,.4);
  border-radius:10px;color:#ff5bea;padding:3px 12px;cursor:pointer;white-space:nowrap
}
.s936-ch-inst-btn:hover{background:rgba(255,91,234,.25)}
.s936-ch-inst-menu{
  position:absolute;top:calc(100% + 4px);right:0;
  background:#131726;border:1px solid rgba(0,255,204,.35);border-radius:8px;
  padding:4px;z-index:50;min-width:100px;box-shadow:0 8px 24px rgba(0,0,0,.8);
  display:none
}
.s936-ch-inst-menu.open{display:block}
.s936-ch-inst-opt{
  display:block;width:100%;text-align:left;background:none;border:none;
  color:rgba(255,255,255,.7);font-size:.54rem;font-weight:700;padding:5px 10px;
  cursor:pointer;border-radius:5px;text-transform:uppercase;letter-spacing:.4px
}
.s936-ch-inst-opt:hover{background:rgba(0,255,204,.1);color:#00ffcc}
.s936-ch-inst-opt.active{color:#00ffcc;background:rgba(0,255,204,.08)}

.s936-ch-body{padding:10px 10px 40px}

.s936-ch-sec{margin-bottom:18px}
.s936-ch-sec-hd{display:flex;align-items:center;gap:8px;margin-bottom:4px}
.s936-ch-sec-badge{
  background:rgba(255,224,102,.13);border:1px solid rgba(255,224,102,.4);
  border-radius:4px;color:#ffe066;font-size:.52rem;font-weight:900;
  padding:2px 8px;text-transform:uppercase;letter-spacing:.6px
}
.s936-ch-sec-info{color:rgba(255,255,255,.28);font-size:.46rem}

.s936-ch-line{
  display:grid;grid-template-columns:repeat(4,1fr);
  border-top:2px solid rgba(255,255,255,.25);margin-bottom:1px
}

.s936-ch-bar{
  border-right:1px solid rgba(255,255,255,.12);
  padding:2px 2px 4px 2px;position:relative;
  box-sizing:border-box;transition:background .1s;
  min-height:140px;
}
.s936-ch-bar:last-child{border-right:2px solid rgba(255,255,255,.3)}
.s936-ch-bar:hover{background:rgba(0,255,204,.03)}
.s936-ch-bar.s936-cb-active{background:rgba(0,255,204,.13)!important;outline:2px solid rgba(0,255,204,.45);outline-offset:-2px}
.s936-ch-bar.s936-cb-open::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:#ffe066;border-radius:0 2px 2px 0}

.s936-ch-num{font-size:.38rem;color:rgba(255,255,255,.22);font-weight:700;line-height:1;padding-left:4px;display:block}

.s936-ch-bar-head{
  padding:2px 4px 4px;
  min-height:20px;
  display:flex;
  align-items:center;
  justify-content:space-between;
}

.s936-ch-beats{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;padding:0 2px}
.s936-ch-beat{
  background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);
  border-radius:4px;display:flex;flex-direction:column;
  padding:4px 3px 3px;cursor:pointer;
  transition:background .1s,border-color .1s;position:relative;min-width:0;
  min-height:120px;
}
.s936-ch-beat:hover{background:rgba(0,255,204,.1);border-color:rgba(0,255,204,.35)}
.s936-ch-beat.has-chord{background:rgba(0,255,204,.08);border-color:rgba(0,255,204,.28)}
.s936-ch-beat.active-beat{
  background:rgba(0,255,204,.25)!important;
  border-color:rgba(0,255,204,.8)!important;
  box-shadow:0 0 20px rgba(0,255,204,.3);
}
.s936-ch-beat.chart-step-active,
.s936-ch-repeat-bar.chart-step-active{
  outline:2px solid rgba(255,224,102,.95)!important;
  outline-offset:-2px;
  box-shadow:0 0 24px rgba(255,224,102,.28), inset 0 0 28px rgba(0,255,204,.12)!important;
  transform:translateY(-1px);
}
.s936-ch-beat.chart-step-hit{
  background:rgba(0,255,204,.18)!important;
}
.s936-ch-beat.chart-step-hold{
  background:rgba(255,224,102,.13)!important;
}
.s936-ch-beat.chart-step-rest{
  background:rgba(255,255,255,.05)!important;
  opacity:.68;
}
.s936-ch-beat.chart-step-repeat,
.s936-ch-repeat-bar.chart-step-repeat{
  background:rgba(0,255,204,.11)!important;
}
.s936-ch-beat.chart-step-active .s936-ch-pw.hit-k,
.s936-ch-beat.chart-step-active .s936-ch-fd,
.s936-ch-beat.chart-step-active .s936-ch-rhythm-mark,
.s936-ch-repeat-bar.chart-step-active span{
  animation:s936-chart-note-glow .38s ease-in-out;
}
@keyframes s936-chart-note-glow{
  0%{filter:brightness(1);transform:scale(1)}
  50%{filter:brightness(1.8);transform:scale(1.08)}
  100%{filter:brightness(1);transform:scale(1)}
}

.s936-ch-console{
  margin:8px 10px 0;
  padding:8px 10px;
  border:1px solid rgba(0,255,204,.28);
  border-radius:12px;
  background:linear-gradient(135deg,rgba(0,255,204,.07),rgba(255,91,234,.05));
  display:flex;
  align-items:center;
  gap:8px;
  flex-wrap:wrap;
}
.s936-ch-console-title{
  color:#00ffcc;
  font-size:.56rem;
  font-weight:900;
  letter-spacing:.55px;
  text-transform:uppercase;
  margin-right:4px;
}
.s936-ch-console-btn{
  background:rgba(255,255,255,.065);
  border:1px solid rgba(255,255,255,.16);
  color:rgba(255,255,255,.86);
  border-radius:8px;
  padding:6px 10px;
  cursor:pointer;
  font-size:.56rem;
  font-weight:900;
  letter-spacing:.35px;
  text-transform:uppercase;
}
.s936-ch-console-btn:hover{
  border-color:rgba(0,255,204,.45);
  background:rgba(0,255,204,.12);
  color:#00ffcc;
}
.s936-ch-console-btn.playing,
.s936-ch-console-btn.active{
  border-color:rgba(0,255,204,.72);
  background:rgba(0,255,204,.18);
  color:#00ffcc;
  box-shadow:0 0 18px rgba(0,255,204,.14);
}
.s936-ch-console-btn.stop{
  border-color:rgba(255,80,80,.28);
  color:#ff9a9a;
}
.s936-ch-console-status{
  margin-left:auto;
  color:rgba(255,255,255,.42);
  font-size:.52rem;
  font-weight:800;
  letter-spacing:.25px;
}
.s936-ch-console-status.on{
  color:#ffe066;
}
.s936-ch-console-source{
  color:rgba(255,255,255,.38);
  font-size:.52rem;
  font-weight:800;
  letter-spacing:.35px;
  margin-left:0;
}
.s936-ch-console-source.main{
  color:#00ffcc;
}
.s936-ch-console-source.fallback{
  color:#ffe066;
}
.s936-ch-beat .voicing-editor-hint{
  font-size:.35rem;
  color:rgba(255,255,255,.2);
  text-align:center;
  margin-top:2px;
  opacity:0;
  transition:opacity .2s;
}
.s936-ch-beat:hover .voicing-editor-hint{
  opacity:1;
}

.s936-ch-beat-num{
  font-size:.34rem;
  color:rgba(255,255,255,.28);
  font-weight:700;
  line-height:1;
  margin-bottom:3px;
  text-align:center;
}

.s936-ch-beat-chord{
  display:flex;
  align-items:center;
  justify-content:center;
  gap:1px;
  min-height:24px;
  margin-bottom:3px;
  padding:0 2px;
}
.s936-ch-beat-root{
  font-size:.85rem;
  font-weight:900;
  color:#fff;
  line-height:1.2;
}
.s936-ch-beat-qual{
  font-size:.48rem;
  font-weight:700;
  color:rgba(255,255,255,.6);
  vertical-align:super;
  line-height:1;
}
.s936-ch-beat-bass{
  font-size:.4rem;
  color:#ff5bea;
  font-weight:700;
}
.s936-ch-beat-empty-label{
  font-size:.6rem;
  color:rgba(255,255,255,.15);
  font-weight:400;
  text-align:center;
}

.s936-ch-rhythm-mark{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  min-width:24px;
  min-height:24px;
  padding:2px 6px;
  border-radius:8px;
  border:1px solid rgba(255,224,102,.28);
  background:rgba(255,224,102,.08);
  color:#ffe066;
  font-size:.82rem;
  font-weight:900;
  line-height:1;
}
.s936-ch-rhythm-mark.rest{
  border-color:rgba(255,255,255,.18);
  background:rgba(255,255,255,.04);
  color:rgba(255,255,255,.45);
}
.s936-ch-rhythm-mark.repeat{
  border-color:rgba(0,255,204,.32);
  background:rgba(0,255,204,.08);
  color:#00ffcc;
  font-size:.72rem;
}
.s936-ch-beat.rhythm-hold,
.s936-ch-beat.rhythm-repeat{
  background:rgba(255,224,102,.045);
}
.s936-ch-beat.rhythm-rest{
  background:rgba(255,255,255,.025);
  opacity:.82;
}
.s936-ch-beat-rhythm-label{
  margin-top:2px;
  text-align:center;
  font-size:.38rem;
  font-weight:800;
  letter-spacing:.35px;
  text-transform:uppercase;
  color:rgba(255,224,102,.42);
}
.s936-ch-repeat-bar{
  min-height:128px;
  display:flex;
  align-items:center;
  justify-content:center;
  flex-direction:column;
  gap:6px;
  border:1px dashed rgba(0,255,204,.22);
  border-radius:8px;
  margin:2px;
  background:rgba(0,255,204,.035);
  cursor:pointer;
}
.s936-ch-repeat-bar span{
  font-size:2.4rem;
  color:#00ffcc;
  font-weight:900;
  line-height:1;
}
.s936-ch-repeat-bar small{
  font-size:.48rem;
  color:rgba(255,255,255,.34);
  text-transform:uppercase;
  letter-spacing:.6px;
}

.s936-ch-repeat-bar.repeat-practice-open{
  align-items:stretch;
  justify-content:center;
  padding:6px;
}
.s936-ch-repeat-bar.repeat-practice-open > span,
.s936-ch-repeat-bar.repeat-practice-open > small{
  display:none;
}
.s936-repeat-practice-grid{
  display:grid;
  grid-template-columns:repeat(4,1fr);
  gap:4px;
  width:100%;
  min-height:108px;
}
.s936-repeat-practice-cell{
  border:1px solid rgba(255,255,255,.12);
  border-radius:7px;
  background:rgba(255,255,255,.045);
  display:flex;
  align-items:center;
  justify-content:center;
  flex-direction:column;
  gap:2px;
  min-width:0;
  color:rgba(255,255,255,.42);
}
.s936-repeat-practice-cell strong{
  font-size:1.4rem;
  color:rgba(255,224,102,.62);
  line-height:1;
}
.s936-repeat-practice-cell span{
  font-size:.46rem;
  color:rgba(255,255,255,.34);
  font-weight:900;
}
.s936-repeat-practice-cell em{
  font-style:normal;
  font-size:.52rem;
  color:rgba(0,255,204,.72);
  max-width:100%;
  overflow:hidden;
  text-overflow:ellipsis;
  white-space:nowrap;
}
.s936-repeat-practice-cell.active{
  background:rgba(0,255,204,.18);
  border-color:rgba(0,255,204,.76);
  box-shadow:0 0 20px rgba(0,255,204,.24), inset 0 0 18px rgba(255,224,102,.08);
  transform:translateY(-1px);
}
.s936-repeat-practice-cell.active strong{
  color:#00ffcc;
  animation:s936-chart-note-glow .38s ease-in-out;
}

.s936-ch-beat-voicing{
  flex:1;
  display:flex;
  align-items:center;
  justify-content:center;
  min-height:40px;
  margin-top:2px;
  padding:2px 0;
  width:100%;
}

.s936-ch-piano-mini{
  height:40px;
  width:100%;
  position:relative;
  border:1px solid rgba(255,255,255,.2);
  border-radius:3px;
  overflow:hidden;
  background:#1e1e1e;
}
.s936-ch-pw{position:absolute;top:0;bottom:0;box-sizing:border-box}
.s936-ch-pw.white-k{
  background:#ccc;
  border-right:1px solid #666;
}
.s936-ch-pw.black-k{
  background:#1a1a1a;
  z-index:2;
  top:0;
  height:60%;
  border-radius:0 0 2px 2px;
  border:1px solid #555;
}
.s936-ch-pw.hit-k{
  background:#00ffcc!important;
  box-shadow:0 0 8px rgba(0,255,204,.9);
}

.s936-ch-fret-mini{
  height:40px;
  width:100%;
  position:relative;
  border:1.5px solid rgba(0,255,204,.4);
  border-radius:3px;
  overflow:hidden;
  background:linear-gradient(90deg,rgba(139,91,49,.4),rgba(70,45,26,.2));
}
.s936-ch-fs{position:absolute;left:2%;right:0;height:1px;background:rgba(200,180,140,.5)}
.s936-ch-headstock-zone{
  position:absolute;top:0;bottom:0;right:0;width:12%;
  background:rgba(20,20,25,.75);z-index:0;
}
/* Cambio 401: SOLO dentro de Vista Continua (no toca el editor principal
   ni Vista Bloques, que siguen con el rectángulo plano de siempre) — se
   le da una silueta que insinúa la forma real de un clavijero de
   guitarra (se ensancha desde el mástil hacia la punta), en vez de un
   rectángulo recto. No es un dibujo realista completo, es una insinuación
   de la forma, como pidió Val ("no necesariamente toda prolongada, pero
   sí que inicie"). */
/* Cambio 403: SOLO Vista Continua — se achica la franja del clavijero
   (de 12% a 8%) para liberar más espacio real para los trastes, a
   pedido de Val ("pierdo trastes" por el ancho del clavijero). El
   editor principal sigue con su 12% de siempre (ver regla base arriba,
   sin tocar). */
.s936-ch-cont-minireal .s936-ch-headstock-zone{
  width:14%;
  clip-path:polygon(0% 30%, 55% 0%, 100% 8%, 100% 92%, 55% 100%, 0% 70%);
  /* Cambio 406: borde propio en el contorno de la silueta — antes solo
     dependía del contraste de color contra la madera del diapasón, que a
     este tamaño chico no siempre alcanzaba para notarse. Con un borde
     definido, el contorno de la forma se ve aunque sea chica. */
  border:1px solid rgba(0,255,204,.35);
  background:rgba(15,15,20,.85);
}
.s936-ch-ff{position:absolute;top:0;bottom:0;width:1px;background:rgba(255,255,255,.35)}
.s936-ch-ff.nut{width:3px;background:#00ffcc;box-shadow:0 0 4px rgba(0,255,204,.6)}
.s936-ch-fd{
  position:absolute;
  width:8px;
  height:8px;
  border-radius:50%;
  background:#00ffcc;
  transform:translate(-50%,-50%);
  box-shadow:0 0 6px rgba(0,255,204,.7);
  z-index:3;
}
.s936-ch-fm{position:absolute;color:rgba(255,80,80,.8);font-size:.5rem;font-weight:900;transform:translate(-50%,-50%)}
.s936-ch-capo{position:absolute;left:0;top:0;bottom:0;width:3px;background:rgba(255,224,102,.6);border-radius:0 2px 2px 0}
.s936-ch-fret-outer{
  display:flex;
  flex-direction:column;
  gap:2px;
}
.s936-ch-string-label-mini{
  position:absolute;
  left:1px;
  transform:translateY(-50%);
  font-size:.36rem;
  font-weight:700;
  color:rgba(255,224,102,.75);
  white-space:nowrap;
  z-index:2;
  pointer-events:none;
  text-shadow:0 0 2px rgba(0,0,0,.9), 0 0 2px rgba(0,0,0,.9);
}
.s936-ch-fret-label-outer{
  text-align:right;
  color:#00ffcc;
  font-size:.55rem;
  font-weight:800;
  padding-right:2px;
}

/* ─── POPUP ─── */
.s936-ch-pop{
  position:fixed !important;
  background:#0e1320;
  border:1px solid rgba(0,255,204,.45);
  border-radius:10px;
  padding:10px;
  box-shadow:0 12px 40px rgba(0,0,0,.95);
  z-index:9999;
  width:220px;
  max-height:90vh;
  overflow-y:auto;
}
.s936-ch-pop label{font-size:.42rem;color:rgba(0,255,204,.6);text-transform:uppercase;letter-spacing:.6px;font-weight:700;display:block;margin-bottom:3px}
.s936-picker-preview{
  font-family:'Fraunces',serif;
  font-weight:650;
  font-size:1.9rem;
  color:#eaf5f2;
  text-align:center;
  padding:14px 10px 12px;
  background:linear-gradient(180deg, rgba(0,255,204,.08), transparent 75%);
  border-bottom:1px solid rgba(0,255,204,.16);
  border-radius:10px 10px 0 0;
  margin-bottom:8px;
  min-height:44px;
  display:flex;
  text-shadow:0 0 30px rgba(0,255,204,.35);
  letter-spacing:-.01em;
  align-items:center;
  justify-content:center;
  border:1px solid rgba(0,255,204,.28);
}
.s936-picker-preview.empty{
  color:rgba(255,255,255,.25);
  border-color:rgba(255,255,255,.1);
  background:rgba(255,255,255,.03);
  text-shadow:none;
}
.s936-picker-roots{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-bottom:4px}
.s936-picker-btn{
  background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);
  border-radius:4px;color:rgba(255,255,255,.75);font-size:.58rem;font-weight:700;
  padding:4px 2px;cursor:pointer;text-align:center;transition:all .1s
}
.s936-picker-btn:hover{background:rgba(0,255,204,.14);border-color:rgba(0,255,204,.4);color:#00ffcc}
.s936-picker-btn.sel{background:rgba(0,255,204,.22);border-color:#00ffcc;color:#00ffcc}
.s936-picker-btn:disabled{opacity:.28;cursor:not-allowed;pointer-events:none}
.s936-picker-acc{display:flex;gap:3px;margin-bottom:5px}
.s936-picker-acc .s936-picker-btn{flex:1;font-size:.52rem}
.s936-picker-quals{display:grid;grid-template-columns:repeat(4,1fr);gap:2px;margin-bottom:5px}
.s936-picker-quals .s936-picker-btn{font-size:.48rem;padding:4px 2px}
.s936-picker-acts{display:flex;gap:4px}
.s936-picker-ok{
  flex:1;background:rgba(0,255,204,.18);border:1px solid rgba(0,255,204,.4);
  border-radius:5px;color:#bfffee;font-size:.55rem;font-weight:700;padding:6px;cursor:pointer
}
.s936-picker-del{
  background:rgba(255,80,80,.12);border:1px solid rgba(255,80,80,.35);
  border-radius:5px;color:#ff8080;font-size:.55rem;font-weight:700;padding:6px 10px;cursor:pointer
}

#s936-ch-pop-overlay{
  position:fixed;
  inset:0;
  z-index:9998;
}

/* ─── CAMBIO 6: popup movible con mapa previo ─── */
.s936-ch-pop-v6{
  resize:both;
  min-width:300px;
  min-height:430px;
  max-width:min(560px,calc(100vw - 16px));
  max-height:calc(100vh - 16px);
}
.s936-ch-pop-drag{
  cursor:move;
  user-select:none;
  display:flex;
  align-items:flex-start;
  justify-content:space-between;
  gap:10px;
  padding:8px 9px;
  margin:-2px -2px 8px;
  border-radius:8px;
  border:1px solid rgba(0,255,204,.28);
  background:linear-gradient(135deg,rgba(0,255,204,.13),rgba(255,91,234,.08));
  color:#bfffee;
  font-size:.58rem;
  font-weight:900;
  letter-spacing:.4px;
  text-transform:uppercase;
}
.s936-ch-pop-drag small{
  color:rgba(255,255,255,.36);
  font-size:.42rem;
  font-weight:800;
  white-space:nowrap;
  text-transform:none;
}
.s936-picker-notes-line{
  min-height:18px;
  margin:-3px 0 8px;
  padding:4px 6px;
  border-radius:6px;
  background:rgba(255,255,255,.035);
  color:rgba(255,255,255,.55);
  font-size:.5rem;
  text-align:center;
  letter-spacing:.25px;
}
.s936-picker-map-label{
  color:rgba(0,255,204,.68);
  font-size:.44rem;
  text-transform:uppercase;
  letter-spacing:.7px;
  font-weight:900;
  margin:6px 0 4px;
}
.s936-picker-map-box{
  min-height:84px;
  padding:8px;
  border-radius:9px;
  border:1px solid rgba(0,255,204,.22);
  background:rgba(0,255,204,.045);
  display:flex;
  align-items:center;
  justify-content:center;
}
.s936-picker-map-box .s936-ch-piano-mini{
  height:58px;
  min-width:210px;
}
.s936-picker-map-box .s936-ch-fret-mini{
  height:88px;
  min-width:220px;
}
.s936-picker-map-empty{
  color:rgba(255,255,255,.32);
  font-size:.54rem;
  text-align:center;
}
.s936-picker-map-hint{
  color:rgba(255,255,255,.36);
  font-size:.48rem;
  line-height:1.25;
  margin:5px 0 8px;
  text-align:center;
}
.s936-picker-voicing-btn{
  width:100%;
  margin:7px 0 6px;
  background:rgba(255,224,102,.12);
  border:1px solid rgba(255,224,102,.4);
  border-radius:7px;
  color:#ffe066;
  font-size:.55rem;
  font-weight:900;
  padding:7px;
  cursor:pointer;
  text-transform:uppercase;
  letter-spacing:.45px;
}
.s936-picker-voicing-btn:hover{
  background:rgba(255,224,102,.2);
  box-shadow:0 0 18px rgba(255,224,102,.12);
}


/* ─── CAMBIO 8: popup centrado, audio y mapa editable directo ─── */
.s936-ch-pop-v7{
  resize:both;
  min-width:520px;
  min-height:380px;
  max-width:calc(100vw - 16px);
  max-height:calc(100vh - 16px);
  overflow:auto;
  padding:10px;
}
.s936-picker-main-v7{
  display:grid;
  grid-template-columns:minmax(310px,1.25fr) minmax(220px,.75fr);
  gap:10px;
  align-items:start;
}
.s936-picker-pane-v7{
  min-width:0;
}
.s936-picker-pane-preview-v7{
  display:flex;
  flex-direction:column;
  gap:5px;
}
.s936-picker-pane-controls-v7{
  display:flex;
  flex-direction:column;
  gap:5px;
}
.s936-ch-pop-v7 .s936-picker-preview{
  font-size:1.65rem;
  min-height:58px;
  margin-bottom:2px;
}
.s936-ch-pop-v7 .s936-picker-quals{
  grid-template-columns:repeat(3,1fr);
  gap:4px;
}
.s936-ch-pop-v7 .s936-picker-btn{
  padding:6px 4px;
  font-size:.56rem;
}
.s936-ch-pop-v7 .s936-picker-map-box-live{
  min-height:190px;
  align-items:stretch;
  justify-content:stretch;
  overflow:auto;
}
.s936-picker-fret-controls{
  display:flex;
  align-items:center;
  gap:6px;
  min-height:28px;
  flex-wrap:wrap;
}
.s936-picker-family-row{
  display:flex;
  align-items:center;
  gap:6px;
  flex-basis:100%;
  margin-top:4px;
}
.s936-picker-family-hint{
  color:rgba(255,255,255,.4);
  font-size:.48rem;
  font-style:italic;
}
/* Cambio 306: selector de familia reubicado debajo del mapa, agrupado
   en 2 categorías (Natural / Jazz-Bossa) en vez de 6 botones sueltos. */
.s936-picker-family-box{
  display:flex;
  flex-direction:column;
  gap:6px;
  margin-bottom:8px;
  padding-bottom:8px;
  border-bottom:1px solid rgba(0,255,204,.14);
}
.s936-picker-cat-row{
  display:flex;
  gap:4px;
  background:rgba(255,255,255,.03);
  border:1px solid rgba(0,255,204,.16);
  border-radius:999px;
  padding:4px;
}
.s936-picker-cat-btn{
  flex:1;
  border:none;
  background:transparent;
  color:rgba(255,255,255,.6);
  border-radius:999px;
  padding:9px 10px;
  font-size:.6rem;
  font-weight:900;
  cursor:pointer;
  text-transform:uppercase;
  letter-spacing:.5px;
}
.s936-picker-cat-btn:hover{
  background:rgba(0,255,204,.1);
  color:#00ffcc;
}
.s936-picker-cat-btn.sel{
  background:#00ffcc;
  color:#00201c;
  box-shadow:0 4px 16px rgba(0,255,204,.35);
}
.s936-picker-fret-label{
  color:rgba(0,255,204,.72);
  font-size:.52rem;
  font-weight:900;
  text-transform:uppercase;
  letter-spacing:.45px;
  white-space:nowrap;
}
.s936-picker-fret-value{
  min-width:28px;
  text-align:center;
  padding:4px 8px;
  border-radius:7px;
  border:1px solid rgba(0,255,204,.35);
  background:rgba(0,255,204,.1);
  color:#00ffcc;
  font-size:.72rem;
  font-weight:900;
}
.s936-picker-fret-step{
  border:1px solid rgba(255,255,255,.15);
  background:rgba(255,255,255,.06);
  color:#fff;
  border-radius:7px;
  min-width:30px;
  padding:5px 7px;
  cursor:pointer;
}
.s936-picker-fret-step:hover{
  border-color:rgba(0,255,204,.4);
  color:#00ffcc;
}
.s936-picker-fret-range{
  flex:1;
  min-width:90px;
  accent-color:#00ffcc;
}
.s936-picker-fret-live{
  display:grid;
  grid-template-columns:64px repeat(6,minmax(34px,1fr)) 34px 34px;
  gap:3px;
  width:100%;
  min-width:420px;
  align-self:center;
}
.s936-picker-fret-cell{
  min-height:24px;
  border-radius:5px;
  display:flex;
  align-items:center;
  justify-content:center;
  font-size:.56rem;
  font-weight:800;
  color:rgba(255,255,255,.55);
}
.s936-picker-fret-cell.head{
  min-height:18px;
  font-size:.45rem;
  color:rgba(0,255,204,.65);
  text-transform:uppercase;
  letter-spacing:.4px;
}
.s936-picker-fret-cell.string-label{
  justify-content:flex-start;
  padding-left:7px;
  color:#ffe066;
  background:rgba(255,224,102,.08);
  border:1px solid rgba(255,224,102,.15);
}
.s936-picker-fret-cell.headstock{
  border-left:3px solid rgba(0,255,204,.4) !important;
  background:rgba(255,255,255,.02);
}
.s936-picker-fret-cell.head.headstock{
  border-left:3px solid rgba(0,255,204,.4);
  color:#00ffcc;
}
.s936-picker-fret-cell.fret-btn{
  border:1px solid rgba(255,255,255,.1);
  background:rgba(255,255,255,.045);
  cursor:pointer;
  color:rgba(255,255,255,.65);
}
.s936-picker-fret-cell.fret-btn:hover{
  border-color:rgba(0,255,204,.35);
  background:rgba(0,255,204,.09);
}
.s936-picker-fret-cell.fret-btn.active{
  background:#00ffcc;
  color:#04110e;
  border-color:#00ffcc;
  box-shadow:0 0 10px rgba(0,255,204,.35);
  font-size:.52rem;
  letter-spacing:-.02em;
}
.s936-picker-fret-cell.fret-btn.muted{
  background:rgba(255,80,80,.18);
  color:#ff9a9a;
  border-color:rgba(255,80,80,.35);
  box-shadow:none;
}
.s936-picker-piano-live{
  position:relative;
  width:100%;
  min-width:280px;
  height:150px;
  border-radius:10px;
  border:1px solid rgba(255,255,255,.14);
  background:#111;
  overflow:hidden;
  align-self:center;
}
.s936-picker-piano-key{
  position:absolute;
  top:0;
  bottom:0;
  border:none;
  cursor:pointer;
  transition:filter .12s, background .12s, box-shadow .12s;
}
.s936-picker-piano-key.white{
  background:linear-gradient(#f6f6f6,#cacaca);
  border-right:1px solid #777;
  z-index:1;
}
.s936-picker-piano-key.black{
  background:linear-gradient(#2a2a2a,#080808);
  height:62%;
  z-index:3;
  border:1px solid #444;
  border-top:none;
  border-radius:0 0 5px 5px;
}
.s936-picker-piano-key.active{
  background:#00ffcc!important;
  box-shadow:0 0 18px rgba(0,255,204,.5);
}
.s936-picker-piano-key:hover{
  filter:brightness(1.12);
}
.s936-picker-acts-v7{
  margin-top:6px;
}
.s936-picker-acts-v7 .s936-picker-ok,
.s936-picker-acts-v7 .s936-picker-del{
  font-size:.62rem;
  padding:9px;
}


.s936-picker-rhythm-title{
  margin-top:8px;
  font-size:.46rem;
  color:#ffe066;
  font-weight:900;
  text-transform:uppercase;
  letter-spacing:.7px;
}
.s936-picker-rhythm-row{
  display:grid;
  grid-template-columns:repeat(4,minmax(90px,1fr));
  gap:7px;
  margin:5px 0 8px;
}
.s936-picker-rhythm-btn{
  border:1px solid rgba(0,255,204,.16);
  background:rgba(255,255,255,.02);
  color:rgba(255,255,255,.72);
  border-radius:12px;
  padding:10px 8px;
  font-size:.56rem;
  font-weight:700;
  cursor:pointer;
  text-transform:uppercase;
  letter-spacing:.35px;
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  gap:6px;
  transition:.15s ease;
}
.s936-picker-rhythm-btn:hover{
  border-color:rgba(0,255,204,.4);
  background:rgba(0,255,204,.06);
}
.s936-picker-rhythm-btn.sel{
  border-color:#00ffcc;
  background:rgba(0,255,204,.1);
  color:#00ffcc;
  box-shadow:0 0 16px rgba(0,255,204,.14);
}
.s936-picker-family-icon{
  flex-shrink:0;
  display:block;
}
.s936-picker-audio-row{
  display:grid;
  grid-template-columns:repeat(5,minmax(84px,1fr));
  gap:7px;
  margin:8px 0 4px;
}
.s936-picker-audio-btn{
  border:1px solid rgba(0,255,204,.28);
  background:rgba(0,255,204,.08);
  color:#bfffee;
  border-radius:9px;
  padding:8px 7px;
  font-size:.58rem;
  font-weight:900;
  cursor:pointer;
  text-transform:uppercase;
  letter-spacing:.42px;
}
.s936-picker-audio-btn:hover{
  background:rgba(0,255,204,.17);
  border-color:rgba(0,255,204,.55);
  box-shadow:0 0 16px rgba(0,255,204,.13);
}
.s936-picker-audio-btn.stop{
  border-color:rgba(255,80,80,.35);
  background:rgba(255,80,80,.10);
  color:#ffaaaa;
}
.s936-picker-audio-btn.stop:hover{
  background:rgba(255,80,80,.18);
  border-color:rgba(255,80,80,.55);
}
.s936-picker-audio-btn.active{
  background:rgba(255,224,102,.20);
  border-color:rgba(255,224,102,.55);
  color:#ffe066;
  box-shadow:0 0 16px rgba(255,224,102,.16);
}
.s936-picker-audio-btn.pulse{
  border-color:rgba(255,224,102,.35);
  background:rgba(255,224,102,.08);
  color:#ffeeb0;
}
.s936-picker-audio-mini{
  color:rgba(255,255,255,.36);
  font-size:.48rem;
  text-align:center;
  margin-top:1px;
}
@media (max-width:960px){
  .s936-picker-audio-row{
    grid-template-columns:repeat(2,1fr);
  }
}
@media (max-width:820px){
  .s936-ch-pop-v7{
    width:calc(100vw - 18px)!important;
    left:8px!important;
  }
  .s936-picker-main-v7{
    grid-template-columns:1fr;
  }
}

/* ─── EDITOR DE VOICING ─── */
.s936-voicing-editor{
  position:fixed;
  top:50%;
  left:50%;
  transform:translate(-50%,-50%);
  background:#0a0e18;
  border:2px solid rgba(0,255,204,.5);
  border-radius:16px;
  padding:20px;
  z-index:10000;
  min-width:340px;
  max-width:500px;
  width:90%;
  box-shadow:0 20px 60px rgba(0,0,0,.95);
}
.s936-voicing-editor-title{
  color:#00ffcc;
  font-weight:900;
  font-size:.9rem;
  margin-bottom:12px;
  text-align:center;
  letter-spacing:.5px;
}
.s936-voicing-editor-subtitle{
  color:rgba(255,255,255,.3);
  font-size:.5rem;
  text-align:center;
  margin-bottom:12px;
}
.s936-voicing-editor-container{
  width:100%;
  min-height:160px;
  background:rgba(255,255,255,.03);
  border-radius:8px;
  padding:8px;
  border:1px solid rgba(255,255,255,.06);
}
.s936-voicing-editor-actions{
  display:flex;
  gap:8px;
  margin-top:14px;
}
.s936-voicing-editor-apply{
  flex:1;
  background:rgba(0,255,204,.18);
  border:1px solid rgba(0,255,204,.4);
  border-radius:8px;
  color:#bfffee;
  padding:10px;
  cursor:pointer;
  font-weight:700;
  font-size:.7rem;
  transition:all .2s;
}
.s936-voicing-editor-apply:hover{
  background:rgba(0,255,204,.3);
  box-shadow:0 0 20px rgba(0,255,204,.2);
}
.s936-voicing-editor-cancel{
  background:rgba(255,80,80,.1);
  border:1px solid rgba(255,80,80,.3);
  border-radius:8px;
  color:#ff8080;
  padding:10px 18px;
  cursor:pointer;
  font-weight:700;
  font-size:.7rem;
  transition:all .2s;
}
.s936-voicing-editor-cancel:hover{
  background:rgba(255,80,80,.2);
}
.s936-voicing-editor-detected{
  text-align:center;
  padding:6px;
  margin-top:8px;
  border-radius:4px;
  background:rgba(0,255,204,.06);
  color:rgba(255,255,255,.4);
  font-size:.6rem;
}

.s936-fretboard-svg{
  width:100%;
  height:auto;
  cursor:pointer;
  border-radius:4px;
}
.s936-fretboard-svg .fret-dot{
  transition:all .15s;
}
.s936-fretboard-svg .fret-dot:hover{
  r:8;
  filter:brightness(1.3);
}

.s936-piano-interactive{
  display:flex;
  height:60px;
  position:relative;
  background:#111;
  border-radius:6px;
  overflow:hidden;
  width:100%;
  border:1px solid rgba(255,255,255,.1);
}
.s936-piano-interactive .piano-key{
  position:absolute;
  top:0;
  bottom:0;
  cursor:pointer;
  transition:all .1s;
  border-radius:0 0 3px 3px;
}
.s936-piano-interactive .piano-key.white{
  background:linear-gradient(180deg,#f0f0f0,#d0d0d0);
  border-right:1px solid #999;
}
.s936-piano-interactive .piano-key.white.active{
  background:linear-gradient(180deg,#00ffcc,#00ccaa);
  box-shadow:0 0 20px rgba(0,255,204,.4);
}
.s936-piano-interactive .piano-key.black{
  background:linear-gradient(180deg,#333,#111);
  border:1px solid #444;
  border-top:none;
  z-index:2;
}
.s936-piano-interactive .piano-key.black.active{
  background:linear-gradient(180deg,#00ffcc,#009988);
  box-shadow:0 0 20px rgba(0,255,204,.4);
}
.s936-piano-interactive .piano-key:hover{
  filter:brightness(1.15);
}

.s936-ch-dblbar{height:3px;margin-top:2px;background:linear-gradient(to right,rgba(255,255,255,.15) 0,rgba(255,255,255,.15) calc(100% - 4px),rgba(255,255,255,.5) calc(100% - 4px),rgba(255,255,255,.5) 100%)}

/* Cambio 17 · Marcaciones profesionales de navegación musical */
.s936-ch-bar-nav{
  display:flex;
  flex-wrap:wrap;
  gap:3px;
  align-items:center;
  justify-content:flex-end;
  max-width:76%;
}
.s936-ch-nav-badge{
  display:inline-flex;
  align-items:center;
  gap:3px;
  border:1px solid rgba(255,224,102,.50);
  background:linear-gradient(135deg,rgba(255,224,102,.16),rgba(0,255,204,.07));
  color:#ffe066;
  border-radius:999px;
  padding:2px 6px;
  font-size:.42rem;
  font-weight:950;
  line-height:1;
  letter-spacing:.35px;
  white-space:nowrap;
  box-shadow:0 0 12px rgba(255,224,102,.10);
}
.s936-ch-nav-badge.strong{
  border-color:rgba(0,255,204,.58);
  color:#bfffee;
  background:linear-gradient(135deg,rgba(0,255,204,.17),rgba(255,91,234,.08));
}
.s936-ch-nav-badge.stop{
  border-color:rgba(255,91,234,.62);
  color:#ffbaf3;
  background:linear-gradient(135deg,rgba(255,91,234,.18),rgba(255,255,255,.04));
}
.s936-ch-bar.has-nav{
  outline:1px solid rgba(255,224,102,.20);
  outline-offset:-2px;
}
.s936-ch-section-navline{
  display:flex;
  flex-wrap:wrap;
  gap:5px;
  margin:4px 0 8px;
}
.s936-ch-section-navline .s936-ch-nav-badge{
  font-size:.46rem;
  padding:3px 7px;
}


/* Cambio 23 · escenario Chart sin borrar los comandos Groove del Main */
body.s936-chart-stage > section.status-bar,
body.s936-chart-stage section.status-bar{
  display:block!important;
  visibility:visible!important;
  opacity:1!important;
  height:auto!important;
  min-height:unset!important;
  max-height:none!important;
  pointer-events:auto!important;
}
body.s936-chart-stage main.main,
body.s936-chart-stage main{
  margin-top:0!important;
  padding-top:0!important;
}
.s936-chart-main-panel{
  min-height:calc(100vh - 210px)!important;
  max-height:none!important;
  margin-top:8px!important;
}
.s936-chart-hidden-surface{
  display:none!important;
  visibility:hidden!important;
  height:0!important;
  min-height:0!important;
  max-height:0!important;
  overflow:hidden!important;
  opacity:0!important;
  pointer-events:none!important;
}
.status-bar .transport button.s936-chart-transport-on{
  outline:2px solid rgba(0,255,204,.55)!important;
  box-shadow:0 0 18px rgba(0,255,204,.18)!important;
}

.s936-ch-head{
  padding:5px 12px!important;
}
.s936-ch-inst-wrap.main-controlled{
  display:flex;
  flex-direction:column;
  align-items:flex-end;
  gap:2px;
}
.s936-ch-inst-btn.main-controlled{
  cursor:default;
  pointer-events:none;
  background:rgba(0,255,204,.12)!important;
  border-color:rgba(0,255,204,.38)!important;
  color:#bfffee!important;
}
.s936-ch-inst-main-hint{
  color:rgba(255,255,255,.34);
  font-size:.44rem;
  font-weight:800;
  text-transform:uppercase;
  letter-spacing:.5px;
}
.s936-ch-console{
  position:sticky;
  top:0;
  z-index:30;
  backdrop-filter:blur(10px);
}
.s936-ch-bar-nav{
  justify-content:flex-start!important;
  max-width:calc(100% - 22px)!important;
  flex:1;
}
.s936-ch-nav-badge{
  font-size:.68rem!important;
  padding:5px 10px!important;
  border-radius:10px!important;
  box-shadow:0 0 16px rgba(255,224,102,.18);
}
.s936-ch-nav-badge[data-nav-type="fine"],
.s936-ch-nav-badge[data-nav-type="dcFine"],
.s936-ch-nav-badge[data-nav-type="dsCoda"]{
  border-color:rgba(255,91,234,.62)!important;
  color:#ffb8f4!important;
  background:rgba(255,91,234,.16)!important;
}
.s936-ch-nav-badge[data-nav-type="coda"],
.s936-ch-nav-badge[data-nav-type="segno"]{
  border-color:rgba(0,255,204,.62)!important;
  color:#bfffee!important;
  background:rgba(0,255,204,.13)!important;
}
.s936-ch-nav-badge[data-nav-type="ending1"],
.s936-ch-nav-badge[data-nav-type="ending2"]{
  border-color:rgba(120,170,255,.65)!important;
  color:#cfe0ff!important;
  background:rgba(120,170,255,.14)!important;
}
.s936-ch-bar.has-nav .s936-ch-bar-head{
  min-height:30px;
  align-items:center;
  background:linear-gradient(90deg,rgba(255,224,102,.08),rgba(0,255,204,.04));
  border-radius:5px;
}
.s936-ch-bar-fig{
  transform:scale(1.18);
  transform-origin:center;
  opacity:.95;
}
.s936-repeat-practice-grid{
  display:grid;
  grid-template-columns:repeat(4,1fr);
  gap:8px;
  width:100%;
  margin-top:8px;
}
.s936-repeat-practice-cell{
  min-height:72px;
  border:1px solid rgba(255,224,102,.34);
  border-radius:10px;
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  gap:4px;
  background:rgba(255,224,102,.06);
  color:#ffe066;
  font-weight:900;
}
.s936-repeat-practice-cell strong{
  font-size:1.25rem;
}
.s936-repeat-practice-cell span{
  font-size:.52rem;
  color:rgba(255,255,255,.55);
}
.s936-repeat-practice-cell em{
  font-style:normal;
  color:#bfffee;
  font-size:.62rem;
}
.s936-repeat-practice-cell.active{
  background:rgba(0,255,204,.22);
  border-color:#00ffcc;
  box-shadow:0 0 24px rgba(0,255,204,.28);
  color:#00ffcc;
}


/* Cambio 23 · menú contextual profesional por compás */
.s936-ch-bar-head{
  cursor:pointer;
  user-select:none;
}
.s936-ch-bar-head:hover{
  background:linear-gradient(90deg,rgba(0,255,204,.08),rgba(255,224,102,.04));
  border-radius:5px;
}
.s936-ch-bar-head::after{
  content:"";
  display:none;
}
.s936-ch-bar-note-trigger{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  min-width:20px;
  min-height:20px;
  margin-left:auto;
  border:1px solid rgba(255,224,102,.40);
  background:rgba(255,224,102,.10);
  color:#ffe066;
  border-radius:999px;
  font-size:.92rem;
  line-height:1;
  box-shadow:0 0 10px rgba(255,224,102,.10);
}
.s936-ch-bar-note-trigger svg{
  transform:scale(1.05);
}
.s936-ch-bar-head:hover .s936-ch-bar-note-trigger{
  border-color:rgba(0,255,204,.62);
  background:rgba(0,255,204,.15);
  color:#00ffcc;
  box-shadow:0 0 16px rgba(0,255,204,.18);
}

.s936-bar-menu-simple{
  min-width:290px;
}
.s936-bar-menu-hint{
  color:rgba(255,255,255,.45);
  font-size:.54rem;
  line-height:1.25;
  margin:4px 0 8px;
}

.s936-bar-menu-overlay{
  position:fixed;
  inset:0;
  z-index:10020;
  background:transparent;
}
.s936-bar-menu{
  position:fixed;
  z-index:10021;
  min-width:250px;
  max-width:min(360px,calc(100vw - 20px));
  background:linear-gradient(145deg,#0a0f18,#121827);
  border:1px solid rgba(0,255,204,.42);
  border-radius:14px;
  box-shadow:0 18px 55px rgba(0,0,0,.92),0 0 24px rgba(0,255,204,.08);
  padding:10px;
  color:#fff;
  font-family:system-ui,sans-serif;
}
.s936-bar-menu-title{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  color:#00ffcc;
  font-size:.62rem;
  font-weight:950;
  letter-spacing:.55px;
  text-transform:uppercase;
  padding:4px 4px 8px;
  border-bottom:1px solid rgba(255,255,255,.08);
  margin-bottom:7px;
}
.s936-bar-menu-title small{
  color:rgba(255,255,255,.36);
  font-size:.48rem;
  font-weight:800;
  text-transform:none;
  letter-spacing:.2px;
}
.s936-bar-menu-group{
  margin:7px 0 9px;
}
.s936-bar-menu-group-label{
  color:#ffe066;
  font-size:.48rem;
  font-weight:950;
  text-transform:uppercase;
  letter-spacing:.55px;
  margin:0 0 5px 2px;
}
.s936-bar-menu-grid{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:5px;
}
.s936-bar-menu button{
  border:1px solid rgba(255,255,255,.14);
  background:rgba(255,255,255,.055);
  color:rgba(255,255,255,.78);
  border-radius:8px;
  padding:7px 8px;
  font-size:.56rem;
  font-weight:850;
  cursor:pointer;
  text-align:left;
}
.s936-bar-menu button:hover{
  border-color:rgba(0,255,204,.45);
  color:#00ffcc;
  background:rgba(0,255,204,.12);
}
.s936-bar-menu button.warn{
  border-color:rgba(255,224,102,.42);
  color:#ffe066;
}
.s936-bar-menu button.stop{
  border-color:rgba(255,91,234,.42);
  color:#ffbaf3;
}
.s936-bar-menu button.danger{
  border-color:rgba(255,85,85,.40);
  color:#ff8c8c;
}
.s936-ch-nav-badge[data-nav-type="loopStart"],
.s936-ch-nav-badge[data-nav-type="loopEnd"]{
  border-color:rgba(0,255,204,.62)!important;
  color:#bfffee!important;
  background:rgba(0,255,204,.14)!important;
}

/* Cambio 23 · Chart visual pro, sin saturar el panel */
.s936-ch-section-navline{
  display:none!important;
}
.s936-ch-bar{
  overflow:visible;
}
.s936-ch-bar.nav-repeatStart{
  box-shadow:inset 3px 0 0 rgba(255,224,102,.95), inset 9px 0 20px rgba(255,224,102,.08);
}
.s936-ch-bar.nav-repeatEnd{
  box-shadow:inset -3px 0 0 rgba(255,224,102,.95), inset -9px 0 20px rgba(255,224,102,.08);
}
.s936-ch-bar.nav-loopStart{
  box-shadow:inset 3px 0 0 rgba(0,255,204,.95), inset 9px 0 20px rgba(0,255,204,.09);
}
.s936-ch-bar.nav-loopEnd{
  box-shadow:inset -3px 0 0 rgba(0,255,204,.95), inset -9px 0 20px rgba(0,255,204,.09);
}
.s936-ch-bar.nav-fine{
  outline:1px solid rgba(255,91,234,.36);
}
.s936-ch-bar-fig{
  min-width:24px!important;
  min-height:24px!important;
  border-width:1.5px!important;
  background:radial-gradient(circle at 40% 35%,rgba(255,224,102,.24),rgba(255,224,102,.08))!important;
}
.s936-ch-bar-head:hover .s936-ch-bar-fig{
  transform:scale(1.08);
}
.s936-ch-beat.rhythm-hold{
  background:linear-gradient(180deg,rgba(255,224,102,.075),rgba(255,255,255,.035));
  border-color:rgba(255,224,102,.24);
}
.s936-ch-beat.rhythm-hold:hover{
  background:linear-gradient(180deg,rgba(255,224,102,.13),rgba(0,255,204,.06));
  border-color:rgba(255,224,102,.42);
}
.s936-ch-hold-wrap{
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  gap:2px;
  width:100%;
}
.s936-ch-hold-wrap .s936-ch-rhythm-mark{
  font-size:1.18rem;
  line-height:.9;
  color:#ffe066;
  text-shadow:0 0 14px rgba(255,224,102,.22);
}
.s936-ch-hold-chord{
  font-size:.52rem;
  color:#bfffee;
  font-weight:950;
  line-height:1;
  letter-spacing:.2px;
  opacity:.86;
}
.s936-ch-voicing-held{
  opacity:.62;
  filter:saturate(.82);
}
.s936-ch-beat.chart-step-active{
  box-shadow:0 0 28px rgba(255,224,102,.34), inset 0 0 34px rgba(0,255,204,.13)!important;
}
.s936-ch-bar:has(.chart-step-active){
  background:linear-gradient(90deg,rgba(255,224,102,.08),rgba(0,255,204,.045))!important;
  outline:1px solid rgba(255,224,102,.28);
  outline-offset:-2px;
}
.s936-ch-bar:has(.chart-step-active) .s936-ch-bar-fig{
  border-color:#ffe066!important;
  background:rgba(255,224,102,.18)!important;
  box-shadow:0 0 16px rgba(255,224,102,.26);
}
.s936-bar-menu-pro{
  min-width:320px;
  background:linear-gradient(155deg,#070b12 0%,#101724 70%,#0a1018 100%)!important;
  border:1.5px solid rgba(0,255,204,.58)!important;
  box-shadow:0 24px 70px rgba(0,0,0,.96),0 0 0 1px rgba(255,255,255,.045) inset,0 0 28px rgba(0,255,204,.12)!important;
  backdrop-filter:blur(18px);
}
.s936-bar-menu-pro .s936-bar-menu-title{
  background:rgba(0,255,204,.08);
  border:1px solid rgba(0,255,204,.20);
  border-radius:10px;
  padding:8px 10px;
}
.s936-bar-menu-pro .s936-bar-menu-hint{
  color:rgba(255,255,255,.58);
  margin:8px 2px 10px;
}
.s936-bar-menu-pro .s936-bar-menu-group{
  padding:7px;
  border:1px solid rgba(255,255,255,.07);
  border-radius:12px;
  background:rgba(255,255,255,.028);
}
.s936-bar-menu-pro .s936-bar-menu-group.practice{
  border-color:rgba(0,255,204,.20);
  background:rgba(0,255,204,.045);
}
.s936-bar-menu-pro .s936-bar-menu-group.score{
  border-color:rgba(255,224,102,.18);
  background:rgba(255,224,102,.035);
}
.s936-bar-menu-pro .s936-bar-menu-grid{
  grid-template-columns:repeat(2,minmax(0,1fr));
}
.s936-bar-menu-pro button{
  text-align:center;
  min-height:31px;
  border-radius:10px;
  font-size:.58rem;
  background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.035));
}
.s936-ch-nav-badge{
  max-width:92px;
  overflow:hidden;
  text-overflow:ellipsis;
}
.s936-ch-bar-nav{
  gap:4px!important;
}
.s936-ch-nav-badge[data-nav-type="loopStart"],
.s936-ch-nav-badge[data-nav-type="loopEnd"]{
  border-style:dashed!important;
}



/* Cambio 24 · menú mini y compás sostenido limpio */
.s936-bar-menu-practice-mini{
  min-width:220px!important;
  max-width:248px!important;
  padding:8px!important;
  border-radius:13px!important;
  background:linear-gradient(145deg,rgba(6,10,15,.86),rgba(14,21,31,.78))!important;
  border:1px solid rgba(0,255,204,.36)!important;
  box-shadow:0 14px 42px rgba(0,0,0,.78),0 0 20px rgba(0,255,204,.10)!important;
  backdrop-filter:blur(18px)!important;
}
.s936-bar-menu-practice-mini .s936-bar-menu-title{
  margin:0 0 7px!important;
  padding:5px 7px!important;
  border:1px solid rgba(0,255,204,.16)!important;
  border-radius:9px!important;
  background:rgba(0,255,204,.065)!important;
  font-size:.52rem!important;
}
.s936-bar-menu-practice-mini .s936-bar-menu-title small{
  font-size:.42rem!important;
  opacity:.62;
}
.s936-bar-menu-practice-mini .s936-bar-menu-grid{
  display:grid!important;
  grid-template-columns:repeat(2,minmax(0,1fr))!important;
  gap:5px!important;
}
.s936-bar-menu-practice-mini button{
  min-height:28px!important;
  padding:6px 7px!important;
  border-radius:9px!important;
  text-align:center!important;
  font-size:.53rem!important;
  font-weight:950!important;
  background:rgba(255,255,255,.055)!important;
}
.s936-bar-menu-practice-mini button:hover{
  background:rgba(0,255,204,.13)!important;
}
.s936-bar-menu-practice-mini button.danger{
  color:#ff9b9b!important;
  border-color:rgba(255,90,90,.42)!important;
}
.s936-ch-beat.compact-hold{
  justify-content:center;
}
.s936-ch-beat.compact-hold .s936-ch-beat-chord{
  flex:1;
  min-height:86px;
  margin:0;
  display:flex;
  align-items:center;
  justify-content:center;
}
.s936-ch-beat.compact-hold .s936-ch-hold-wrap{
  min-height:76px;
  border-radius:10px;
  border:1px solid rgba(255,224,102,.22);
  background:linear-gradient(180deg,rgba(255,224,102,.10),rgba(255,255,255,.025));
  box-shadow:inset 0 0 18px rgba(255,224,102,.045);
}
.s936-ch-beat.compact-hold .s936-ch-hold-wrap .s936-ch-rhythm-mark{
  width:30px;
  height:30px;
  min-width:30px;
  min-height:30px;
  padding:0;
  font-size:1.18rem;
  border-radius:999px;
  background:rgba(255,224,102,.115);
}
.s936-ch-beat.compact-hold .s936-ch-hold-chord{
  margin-top:3px;
  font-size:.56rem;
  color:#bfffee;
}
.s936-ch-beat.compact-hold .s936-ch-beat-voicing,
.s936-ch-beat.compact-hold .s936-ch-voicing-held-empty{
  display:none!important;
}
.s936-ch-beat.compact-hold.active-beat .s936-ch-hold-wrap,
.s936-ch-beat.compact-hold.chart-step-active .s936-ch-hold-wrap{
  border-color:rgba(0,255,204,.68);
  background:linear-gradient(180deg,rgba(0,255,204,.18),rgba(255,224,102,.08));
  box-shadow:0 0 24px rgba(0,255,204,.20), inset 0 0 18px rgba(255,224,102,.08);
}
.s936-ch-sec-repeat-badge,
.s936-ch-sec-navmark-badge{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  min-height:18px;
  border-radius:999px;
  padding:2px 8px;
  font-size:.50rem;
  font-weight:950;
  letter-spacing:.45px;
  text-transform:uppercase;
}
.s936-ch-sec-repeat-badge{
  color:#ffe066;
  border:1px solid rgba(255,224,102,.45);
  background:rgba(255,224,102,.10);
}
.s936-ch-sec-navmark-badge{
  color:#ffbaf3;
  border:1px solid rgba(255,91,234,.40);
  background:rgba(255,91,234,.10);
}

/* Cambio 26 · menú de práctica extra compacto y menos invasivo */
.s936-bar-menu-practice-mini{
  min-width:174px!important;
  max-width:190px!important;
  padding:6px!important;
  border-radius:12px!important;
  background:linear-gradient(145deg,rgba(7,11,16,.74),rgba(16,22,30,.66))!important;
  border:1px solid rgba(0,255,204,.30)!important;
  box-shadow:0 10px 30px rgba(0,0,0,.70),0 0 14px rgba(0,255,204,.08)!important;
  backdrop-filter:blur(16px)!important;
}
.s936-bar-menu-practice-mini .s936-bar-menu-title{
  display:none!important;
}
.s936-bar-menu-practice-mini .s936-bar-menu-grid{
  grid-template-columns:1fr!important;
  gap:4px!important;
}
.s936-bar-menu-practice-mini button{
  min-height:25px!important;
  padding:5px 7px!important;
  border-radius:8px!important;
  font-size:.50rem!important;
  letter-spacing:.12px!important;
  background:rgba(255,255,255,.05)!important;
}
.s936-bar-menu-practice-mini button.danger{
  margin-top:2px!important;
}

/* Cambio 26 · sostenidos más limpios: sin mapa, solo símbolo + acorde */
.s936-ch-beat.compact-hold .s936-ch-beat-chord{
  min-height:74px!important;
}
.s936-ch-beat.compact-hold .s936-ch-hold-wrap{
  min-height:64px!important;
  background:linear-gradient(180deg,rgba(255,224,102,.085),rgba(255,255,255,.018))!important;
}
.s936-ch-beat.compact-hold .s936-ch-hold-wrap .s936-ch-rhythm-mark{
  width:25px!important;
  height:25px!important;
  min-width:25px!important;
  min-height:25px!important;
  font-size:1.02rem!important;
}
.s936-ch-beat.compact-hold .s936-ch-hold-chord{
  font-size:.50rem!important;
}

/* Cambio 26 · holds invisibles en reposo; aparecen solo durante práctica/play */
.s936-ch-beat.compact-hold:not(.chart-step-active):not(.active-beat){
  background:rgba(255,255,255,.028)!important;
  border-color:rgba(255,255,255,.09)!important;
  box-shadow:none!important;
}
.s936-ch-beat.compact-hold:not(.chart-step-active):not(.active-beat) .s936-ch-beat-chord{
  opacity:0!important;
  pointer-events:none;
}
.s936-ch-beat.compact-hold:not(.chart-step-active):not(.active-beat) .s936-ch-hold-wrap{
  opacity:0!important;
  transform:scale(.94);
}
.s936-ch-beat.compact-hold:not(.chart-step-active):not(.active-beat) .s936-ch-beat-num{
  opacity:.18!important;
}
.s936-ch-beat.compact-hold.chart-step-active .s936-ch-beat-chord,
.s936-ch-beat.compact-hold.active-beat .s936-ch-beat-chord{
  opacity:1!important;
}
.s936-ch-beat.compact-hold.chart-step-active .s936-ch-hold-wrap,
.s936-ch-beat.compact-hold.active-beat .s936-ch-hold-wrap{
  opacity:1!important;
  transform:scale(1);
}
.s936-ch-beat.compact-hold.chart-step-active .s936-ch-hold-chord,
.s936-ch-beat.compact-hold.active-beat .s936-ch-hold-chord{
  opacity:.98!important;
}
.s936-ch-beat.compact-hold.chart-step-active .s936-ch-rhythm-mark,
.s936-ch-beat.compact-hold.active-beat .s936-ch-rhythm-mark{
  color:#00ffcc!important;
  background:rgba(0,255,204,.16)!important;
  border-color:rgba(0,255,204,.48)!important;
  text-shadow:0 0 16px rgba(0,255,204,.35)!important;
}

    
/* Cambio 32 · sin tracker temporal en la hoja */
.s936-ch-change-banner{display:none!important}
`;
    s.textContent += `
/* Cambio 51 · letra tipo cinta karaoke fluida (sin cuadrícula), resaltado por palabra
   sincronizado con el beat real del Chart. Consolida y reemplaza los estilos de
   Cambio 45 / 48 / 50 para esta misma zona. */
.s936-ch-lyric-line{
  margin:14px 4px 6px;
  padding:4px 6px;
  border:none;
  border-radius:0;
  background:none;
  box-shadow:none;
  color:rgba(255,255,255,.55);
  font-size:1.6rem;
  line-height:1.4;
  font-weight:850;
  letter-spacing:.01em;
  white-space:normal;
  overflow:visible;
  text-align:center;
}
/* Cambio 77: la palabra queda alineada EXACTAMENTE debajo de su tiempo real
   (mismo grid de 4 columnas que la fila de acordes .s936-ch-beats), pero sin
   ningún borde, fondo ni número visible — sigue viéndose como texto fluido,
   no como cuadrícula. Esto es lo que hace que, al reproducir, la iluminación
   karaoke caiga justo en el lugar correcto debajo del tiempo que suena. */
.s936-ch-lyric-beats{
  display:grid;
  grid-template-columns:repeat(4,1fr);
  column-gap:4px;
}
.s936-ch-lyric-beat{
  display:block;
  text-align:center;
  padding:0 .05em;
  border:none;
  background:none;
  color:rgba(255,255,255,.40);
  font-size:1.6rem;
  font-weight:850;
  transition:color .2s ease, transform .2s ease, text-shadow .2s ease;
  /* Cambio 84: si una palabra no cabe en su tiempo (ej. una palabra de 4
     sílabas), hace wrap dentro de su PROPIA columna en vez de invadir la
     celda vecina. min-width:0 es necesario porque los ítems de grid, por
     defecto, no se achican más que su contenido sin partir — sin esto, la
     palabra empujaría la columna o se saldría hacia el lado. */
  min-width:0;
  overflow-wrap:break-word;
  word-break:break-word;
  hyphens:auto;
}
/* Cambio 391: SOLO dentro de Vista Continua (compás fijo de 150px, cada
   tiempo ~37px) — ahí partir la palabra en varias líneas la volvía
   ilegible (letra por letra, salteada). Acá se fuerza una sola línea,
   truncada con "..." si no entra, y letra más chica para que entren más
   caracteres. Vista Bloques (celda mucho más ancha) sigue con el
   comportamiento de siempre, sin tocar — no hace falta ahí.  */
.s936-ch-cont-cell .s936-ch-lyric-beat{
  font-size:.85rem;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.s936-ch-lyric-beat.has-text{
  color:rgba(234,255,251,.82);
}
.s936-ch-lyric-beat::before{
  content:none;
}
.s936-ch-lyric-beat.is-long{
  text-decoration:underline;
  text-decoration-color:rgba(255,224,102,.45);
  text-underline-offset:4px;
}
.s936-ch-lyric-beat.is-long::after{
  content:none;
}
/* Palabra activa: resaltado tipo karaoke, avanza sola con el tempo del Chart. */
.s936-ch-lyric-beat.active-word{
  color:#ffe066;
  text-shadow:0 0 10px rgba(255,224,102,.55),0 0 22px rgba(0,255,204,.25);
  transform:scale(1.16);
}
/* Cambio 52: ya no se anida la letra dentro de la caja %, así que no hace falta
   una regla especial de ancho/centrado para ese caso; usa la misma cinta normal. */
.s936-ch-lyric-empty{
  display:none;
}
/* ── Vista por secciones: hoja para leer, tocar y practicar ── */
.is-sheet{display:flex;flex-direction:column;gap:26px;padding:6px 14px 80px}
.is-sheet .s936-ch-sec{display:flex;flex-direction:column;margin:0}
.s936-ch-sheet-tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;padding:6px 0 10px;border-bottom:1px solid rgba(255,255,255,.08)}
.s936-ch-sheet-tools .s936-ch-mini-sesion-bar{position:static;width:auto;min-width:0;flex:0 1 auto;height:auto;background:none;border:0;padding:0}
.s936-ch-sheet-group{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.s936-ch-sheet-tools>.s936-ch-sheet-btn{margin-left:auto}
.s936-ch-sheet-btn{display:flex;align-items:center;justify-content:center;min-width:34px;height:34px;padding:0 12px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:#e8f4f2;font:700 13px/1 Inter,system-ui,sans-serif;cursor:pointer}
.s936-ch-sheet-btn:hover{background:rgba(255,255,255,.12)}
.s936-ch-sheet-btn.is-on{border-color:rgba(0,255,204,.6);background:rgba(0,255,204,.14);color:#7dffe0}
.s936-ch-sheet-btn.is-main{border-color:#00ffcc;background:#00ffcc;color:#00201a}
.s936-ch-sheet-btn:focus-visible{outline:2px solid #00ffcc;outline-offset:2px}
.is-sheet .s936-ch-sec-hd{gap:10px;margin-bottom:8px;flex-wrap:wrap}
.is-sheet .s936-ch-sec-badge{font-size:14px;padding:6px 12px;border-radius:8px;letter-spacing:.02em;text-transform:none;color:#071312;background:var(--sec,#ffe066);border:0}
.is-sheet .s936-ch-sec-info{font-size:12px;color:rgba(255,255,255,.55)}
.s936-ch-sec-play{display:flex;gap:6px;margin-left:auto}
.s936-ch-row{display:flex;flex-direction:column;border-top:1px solid rgba(255,255,255,.2);scroll-margin:90px}
.is-sheet .s936-ch-line{display:flex;border:0;margin:0}
.is-sheet .s936-ch-bar,.s936-ch-bar-none{flex:1 1 0;min-width:0;display:flex;flex-direction:column;min-height:0;padding:2px 6px 8px}
.is-sheet .s936-ch-num{font-size:11px;color:rgba(255,255,255,.5)}
.is-sheet .s936-ch-beats{display:flex;gap:4px;padding:0;min-height:130px}
.is-sheet .s936-ch-beat{min-height:0;padding:6px 8px}
.is-sheet .s936-ch-beat.has-chord{flex:1 1 0}
.is-sheet .s936-ch-beat.compact-hold{flex:0 0 14px;padding:0;align-items:center;justify-content:center;border-radius:7px;overflow:hidden}
.is-sheet .s936-ch-beat.compact-hold>*{display:none!important}
.is-sheet .s936-ch-beat.compact-hold::after{content:"";width:4px;height:4px;border-radius:50%;background:rgba(255,255,255,.28)}
.is-sheet .s936-ch-beat.compact-hold:hover::after{content:"+";width:auto;height:auto;background:none;color:#7dffe0;font:800 14px/1 system-ui}
.is-sheet .s936-ch-beat.compact-hold.chart-step-active::after{width:6px;height:46px;border-radius:3px;background:#ffe066}
.is-sheet .s936-ch-beat.rhythm-rest,.is-sheet .s936-ch-beat:not(.has-chord):not(.compact-hold){flex:1 1 0}
.is-sheet .s936-ch-beat.has-chord .s936-ch-beat-num{display:none}
.is-sheet .s936-ch-beat-root{font-size:22px}
.is-sheet .s936-ch-beat-qual,.is-sheet .s936-ch-beat-bass{font-size:14px}
.is-sheet .s936-ch-beat-voicing{display:flex;flex:1;align-items:stretch;justify-content:center;width:100%}
.is-sheet .s936-ch-beat-voicing>*{width:100%;max-width:260px}
.is-sheet .s936-ch-beat-voicing .s936-ch-fret-mini,.is-sheet .s936-ch-beat-voicing .s936-ch-piano-mini{height:62px}
.is-sheet .s936-ch-repeat-bar{min-height:112px}
.is-sheet .s936-ch-lyric-line{margin:6px 0 0;font-size:16px}
.is-sheet .s936-ch-lyric-beat{font-size:16px}
.is-sheet .s936-ch-beats.has-ghost{align-items:center;justify-content:center}
.is-sheet .s936ag-ghost.choca{margin:0 0 4px;align-self:center;height:auto}
.is-sheet .s936ag-ghostmap{max-width:260px;margin:4px auto 0}
.s936-ch-sheetline{display:flex}
.is-sheet .s936-ch-dblbar{margin:0}
@media (max-width:620px){.is-sheet{padding-inline:8px}.s936-ch-sheet-tools>.s936-ch-sheet-btn{margin-left:0}}
@media (prefers-reduced-motion:reduce){.is-sheet *{transition:none!important;animation:none!important}}
`;
    document.head.appendChild(s);
  }

  // ─── RENDER FRETBOARD INTERACTIVO ──────────────────────────────────────
  function renderInteractiveFretboard(container, inst, currentFrets, onFretChange) {
    const config = FRETBOARD_CONFIG[inst];
    if (!config) return null;
    
    const strings = config.strings.length;
    const maxFrets = config.frets;
    
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${maxFrets * 22 + 50} ${strings * 28 + 20}`);
    svg.setAttribute('class', 's936-fretboard-svg');
    svg.style.width = '100%';
    svg.style.height = 'auto';
    svg.style.cursor = 'pointer';
    
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('width', maxFrets * 22 + 50);
    bg.setAttribute('height', strings * 28 + 20);
    bg.setAttribute('fill', 'rgba(60,40,20,0.15)');
    bg.setAttribute('rx', '4');
    svg.appendChild(bg);
    
    for (let s = 0; s < strings; s++) {
      const y = s * 28 + 18;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', '35');
      line.setAttribute('y1', y);
      line.setAttribute('x2', maxFrets * 22 + 35);
      line.setAttribute('y2', y);
      const width = s === 0 ? '2.5' : (s === strings - 1 ? '1.5' : '2');
      line.setAttribute('stroke', `rgba(200,180,150,${s === 0 ? '0.5' : '0.3'})`);
      line.setAttribute('stroke-width', width);
      line.setAttribute('class', 'fret-string');
      svg.appendChild(line);
    }
    
    for (let f = 0; f <= maxFrets; f++) {
      const x = f * 22 + 35;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', x);
      line.setAttribute('y1', '8');
      line.setAttribute('x2', x);
      line.setAttribute('y2', strings * 28 + 12);
      line.setAttribute('stroke', f === 0 ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.08)');
      line.setAttribute('stroke-width', f === 0 ? '2' : '0.8');
      line.setAttribute('class', 'fret-line');
      svg.appendChild(line);
      
      if (f > 0 && f % 2 === 0) {
        const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        label.setAttribute('x', x);
        label.setAttribute('y', strings * 28 + 16);
        label.setAttribute('fill', 'rgba(255,255,255,0.12)');
        label.setAttribute('font-size', '6');
        label.setAttribute('text-anchor', 'middle');
        label.textContent = f;
        svg.appendChild(label);
      }
    }
    
    const dotGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    dotGroup.setAttribute('class', 'dot-group');
    
    currentFrets.forEach((fret, s) => {
      if (fret === null || fret === 'X' || fret === undefined) return;
      const x = fret * 22 + 35;
      const y = s * 28 + 18;
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', y);
      dot.setAttribute('r', '7');
      dot.setAttribute('fill', '#00ffcc');
      dot.setAttribute('opacity', '0.9');
      dot.setAttribute('class', 'fret-dot');
      dot.dataset.string = s;
      dot.dataset.fret = fret;
      dotGroup.appendChild(dot);
      
      const glow = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      glow.setAttribute('cx', x);
      glow.setAttribute('cy', y);
      glow.setAttribute('r', '12');
      glow.setAttribute('fill', 'rgba(0,255,204,0.15)');
      glow.setAttribute('class', 'fret-glow');
      dotGroup.appendChild(glow);
    });
    svg.appendChild(dotGroup);
    
    svg.addEventListener('click', (e) => {
      const rect = svg.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width * (maxFrets * 22 + 50);
      const y = (e.clientY - rect.top) / rect.height * (strings * 28 + 20);
      
      const stringIndex = Math.round((y - 18) / 28);
      const fretIndex = Math.round((x - 35) / 22);
      
      if (stringIndex >= 0 && stringIndex < strings && fretIndex >= 0 && fretIndex <= maxFrets) {
        const newFrets = [...currentFrets];
        if (newFrets[stringIndex] === fretIndex) {
          newFrets[stringIndex] = null;
        } else {
          newFrets[stringIndex] = fretIndex;
        }
        onFretChange(newFrets);
      }
    });
    
    container.appendChild(svg);
    return svg;
  }

  // ─── RENDER PIANO INTERACTIVO ──────────────────────────────────────────
  function renderInteractivePiano(container, currentNotes, onNoteToggle) {
    const piano = document.createElement('div');
    piano.className = 's936-piano-interactive';
    
    const WHITE_KEYS = [0, 2, 4, 5, 7, 9, 11];
    const BLACK_KEYS = [1, 3, 6, 8, 10];
    const startMidi = 48;
    const endMidi = 72;
    
    let whiteIndex = 0;
    for (let midi = startMidi; midi < endMidi; midi++) {
      const pc = midi % 12;
      if (WHITE_KEYS.includes(pc)) {
        const key = document.createElement('div');
        key.className = 'piano-key white';
        const left = (whiteIndex / 7) * 100;
        key.style.cssText = `left:${left}%;width:${100/7}%;`;
        key.dataset.midi = midi;
        if (currentNotes.includes(midi)) {
          key.classList.add('active');
        }
        key.addEventListener('click', (e) => {
          e.stopPropagation();
          const midiVal = parseInt(key.dataset.midi);
          onNoteToggle(midiVal);
        });
        piano.appendChild(key);
        whiteIndex++;
      }
    }
    
    let blackIndex = 0;
    for (let midi = startMidi; midi < endMidi; midi++) {
      const pc = midi % 12;
      if (BLACK_KEYS.includes(pc)) {
        const key = document.createElement('div');
        key.className = 'piano-key black';
        const position = (blackIndex + 1) / 7 * 100;
        key.style.cssText = `left:${position - 6}%;width:12%;height:55%;top:0;`;
        key.dataset.midi = midi;
        if (currentNotes.includes(midi)) {
          key.classList.add('active');
        }
        key.addEventListener('click', (e) => {
          e.stopPropagation();
          const midiVal = parseInt(key.dataset.midi);
          onNoteToggle(midiVal);
        });
        piano.appendChild(key);
        blackIndex++;
      }
    }
    
    container.appendChild(piano);
    return piano;
  }

  // ─── ABRIR EDITOR DE VOICING ────────────────────────────────────────────
  function openVoicingEditor(cell, sectionKey, barIndex, beatIndex, beatVal, inst, onRerender) {
    document.querySelectorAll('.s936-voicing-editor').forEach(el => el.remove());
    document.querySelectorAll('#s936-voicing-overlay').forEach(el => el.remove());
    
    const overlay = document.createElement('div');
    overlay.id = 's936-voicing-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.7);backdrop-filter:blur(4px);';
    overlay.onclick = () => { overlay.remove(); editor.remove(); };
    
    const editor = document.createElement('div');
    editor.className = 's936-voicing-editor';
    
    const title = document.createElement('div');
    title.className = 's936-voicing-editor-title';
    title.textContent = `🎸 Editar voicing · ${inst.toUpperCase()}`;
    editor.appendChild(title);
    
    const subtitle = document.createElement('div');
    subtitle.className = 's936-voicing-editor-subtitle';
    subtitle.textContent = 'Click en el mástil para poner/quitar dedos';
    editor.appendChild(subtitle);
    
    const editorContainer = document.createElement('div');
    editorContainer.className = 's936-voicing-editor-container';
    editor.appendChild(editorContainer);
    
    const detectedDisplay = document.createElement('div');
    detectedDisplay.className = 's936-voicing-editor-detected';
    detectedDisplay.textContent = '🎵 Acorde detectado: —';
    editor.appendChild(detectedDisplay);
    
    let currentFrets = [];
    let currentNotes = [];
    let isPiano = inst === 'piano';
    
    if (isPiano) {
      currentNotes = [];
      const renderPiano = () => {
        editorContainer.innerHTML = '';
        renderInteractivePiano(editorContainer, currentNotes, (midi) => {
          const index = currentNotes.indexOf(midi);
          if (index > -1) {
            currentNotes.splice(index, 1);
          } else {
            currentNotes.push(midi);
          }
          renderPiano();
          const chord = detectChordFromNotes(currentNotes);
          if (chord) {
            detectedDisplay.textContent = `🎵 Acorde detectado: ${chord}`;
            detectedDisplay.style.color = '#00ffcc';
          } else {
            detectedDisplay.textContent = `🎵 Acorde detectado: — (${currentNotes.length} notas)`;
            detectedDisplay.style.color = 'rgba(255,255,255,.4)';
          }
        });
      };
      renderPiano();
    } else {
      const stringCount = inst === 'guitar' ? 6 : 4;
      currentFrets = new Array(stringCount).fill(null);
      
      if (beatVal) {
        const parsed = parseChord(beatVal);
        if (parsed) {
          const shape = calcFretVoicing(parsed.root + parsed.qual, inst);
          if (shape && shape.frets) {
            currentFrets = shape.frets.slice(0, stringCount);
            while (currentFrets.length < stringCount) currentFrets.push(null);
          }
        }
      }
      
      const renderFret = () => {
        editorContainer.innerHTML = '';
        renderInteractiveFretboard(editorContainer, inst, currentFrets, (newFrets) => {
          currentFrets = newFrets;
          renderFret();
          const chord = detectChordFromFrets(currentFrets, inst);
          if (chord) {
            detectedDisplay.textContent = `🎵 Acorde detectado: ${chord}`;
            detectedDisplay.style.color = '#00ffcc';
          } else {
            const validNotes = currentFrets.filter(f => f !== null && f !== 'X').length;
            detectedDisplay.textContent = `🎵 Acorde detectado: — (${validNotes} notas)`;
            detectedDisplay.style.color = 'rgba(255,255,255,.4)';
          }
        });
      };
      renderFret();
    }
    
    const actions = document.createElement('div');
    actions.className = 's936-voicing-editor-actions';
    
    const applyBtn = document.createElement('button');
    applyBtn.className = 's936-voicing-editor-apply';
    applyBtn.textContent = '✓ Aplicar acorde al beat';
    applyBtn.onclick = () => {
      let chordName = '';
      if (isPiano) {
        chordName = detectChordFromNotes(currentNotes);
      } else {
        chordName = detectChordFromFrets(currentFrets, inst);
      }
      if (chordName) {
        saveBeat(sectionKey, barIndex, beatIndex, chordName);
        overlay.remove();
        editor.remove();
        onRerender();
      } else {
        detectedDisplay.textContent = '⚠️ No se pudo detectar un acorde válido';
        detectedDisplay.style.color = '#ff8080';
      }
    };
    
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 's936-voicing-editor-cancel';
    cancelBtn.textContent = '✕ Cancelar';
    cancelBtn.onclick = () => { overlay.remove(); editor.remove(); };
    
    actions.append(applyBtn, cancelBtn);
    editor.appendChild(actions);
    
    document.body.appendChild(overlay);
    document.body.appendChild(editor);
  }

  // ─── DATOS ────────────────────────────────────────────────────────────────
  function getSectionBars() {
    try {
      const d = JSON.parse(localStorage.getItem("s936_suitepro_structure_v4") || "{}");
      return (d?.draft?.parts || []).reduce((m, p) => {
        if (p.section) m[p.section] = Number(p.bars) || 4;
        return m;
      }, {});
    } catch(_) { return {}; }
  }

  function getBeatsData(sectionKey) {
    try {
      return JSON.parse(localStorage.getItem("s936_chart_beats_v1") || "{}")[sectionKey] || {};
    } catch(_) { return {}; }
  }

  function saveBeat(sectionKey, barIndex, beatIndex, val) {
    try {
      const d = JSON.parse(localStorage.getItem("s936_chart_beats_v1") || "{}");
      if (!d[sectionKey]) d[sectionKey] = {};
      const key = barIndex + "_" + beatIndex;
      if (val) d[sectionKey][key] = val;
      else delete d[sectionKey][key];
      localStorage.setItem("s936_chart_beats_v1", JSON.stringify(d));
    } catch(_) {}
  }


  const RHYTHM_MODES = {
    hit:    { symbol: "♩", label: "Tocar",    className: "hit" },
    hold:   { symbol: "♩", label: "Sostener", className: "hold" },
    rest:   { symbol: "𝄽", label: "Silencio", className: "rest" },
    repeat: { symbol: "♩",  label: "Tocar",  className: "repeat" },
    empty:  { symbol: "",   label: "",         className: "empty" }
  };

  function normalizeRhythmMode(mode) {
    const value = String(mode || "").toLowerCase().trim();
    return RHYTHM_MODES[value] ? value : "hit";
  }

  function getRhythmData(sectionKey) {
    try {
      return JSON.parse(localStorage.getItem("s936_chart_rhythm_v1") || "{}")[sectionKey] || {};
    } catch(_) { return {}; }
  }

  function saveBeatRhythm(sectionKey, barIndex, beatIndex, mode) {
    try {
      const d = JSON.parse(localStorage.getItem("s936_chart_rhythm_v1") || "{}");
      if (!d[sectionKey]) d[sectionKey] = {};
      const key = barIndex + "_" + beatIndex;
      const normalized = normalizeRhythmMode(mode);
      if (normalized && normalized !== "empty") d[sectionKey][key] = normalized;
      else delete d[sectionKey][key];
      if (Object.keys(d[sectionKey]).length === 0) delete d[sectionKey];
      localStorage.setItem("s936_chart_rhythm_v1", JSON.stringify(d));
    } catch(_) {}
  }

  // Cambio 11: cuando un compás que era "%" recibe un acorde nuevo en el tiempo 1,
  // el compás deja de ser repetición y se completa musicalmente:
  // tiempo 1 = tocar, tiempos 2-4 = sostener, salvo que ya tengan datos propios.
  function repairBarRhythmAfterChordSave(sectionKey, barIndex, beatIndex, chordValue, requestedRhythm) {
    try {
      if (!chordValue || beatIndex !== 0) return;

      const beatsAll = JSON.parse(localStorage.getItem("s936_chart_beats_v1") || "{}");
      const rhythmAll = JSON.parse(localStorage.getItem("s936_chart_rhythm_v1") || "{}");
      const beats = beatsAll[sectionKey] || {};
      if (!rhythmAll[sectionKey]) rhythmAll[sectionKey] = {};
      const rhythms = rhythmAll[sectionKey];

      const firstKey = barIndex + "_0";
      const wantedFirst = normalizeRhythmMode(requestedRhythm);
      rhythms[firstKey] = (!wantedFirst || wantedFirst === "empty" || wantedFirst === "repeat") ? "hit" : wantedFirst;

      [1, 2, 3].forEach((b) => {
        const key = barIndex + "_" + b;
        if (!beats[key] && !rhythms[key]) {
          rhythms[key] = "hold";
        }
      });

      localStorage.setItem("s936_chart_rhythm_v1", JSON.stringify(rhythmAll));
    } catch(_) {}
  }

  function rhythmInfo(mode) {
    return RHYTHM_MODES[normalizeRhythmMode(mode)] || RHYTHM_MODES.hit;
  }

  function defaultRhythmForBeat({ beatVal, beatIndex, barInfo }) {
    if (beatVal) return "hit";
    if (barInfo?.chord && beatIndex > 0 && barInfo?.isFirst) return "hold";
    return "empty";
  }


  function getBeatVoicing(sectionKey, barIndex, beatIndex, inst) {
    try {
      const d = JSON.parse(localStorage.getItem("s936_chart_voicings_v1") || "{}");
      return d?.[sectionKey]?.[barIndex + "_" + beatIndex]?.[inst] || heldVoicing(d, sectionKey, barIndex, beatIndex, inst);
    } catch(_) {
      return null;
    }
  }
  // Un acorde de varios compases: los que siguen llevan la misma digitación del primero.
  let _heldFrom = {};
  function heldVoicing(all, sectionKey, barIndex, beatIndex, inst) {
    const held = Number(beatIndex) === 0 && _heldFrom[sectionKey]?.[barIndex]; if (!held) return null;
    const beats = getBeatsData(sectionKey); if (beats[barIndex + "_0"] || (beats[held.bar + "_0"] && beats[held.bar + "_0"] !== held.name)) return null;
    return all?.[sectionKey]?.[held.bar + "_0"]?.[inst] || null;
  }
  function noteHeldBars(sections) {
    _heldFrom = {};
    Object.keys(sections || {}).forEach((key) => { let at = 0; (Array.isArray(sections[key]) ? sections[key] : []).forEach((c) => { const n = Math.max(1, Number(c.bars) || 1); for (let k = 1; k < n; k++) (_heldFrom[key] = _heldFrom[key] || {})[at + k] = { bar: at, name: c.name || "" }; at += n; }); });
  }

  function saveBeatVoicing(sectionKey, barIndex, beatIndex, inst, voicing) {
    try {
      const d = JSON.parse(localStorage.getItem("s936_chart_voicings_v1") || "{}");
      if (!d[sectionKey]) d[sectionKey] = {};
      const key = barIndex + "_" + beatIndex;
      if (!d[sectionKey][key]) d[sectionKey][key] = {};
      if (voicing) d[sectionKey][key][inst] = voicing;
      else delete d[sectionKey][key][inst];
      if (Object.keys(d[sectionKey][key]).length === 0) delete d[sectionKey][key];
      if (Object.keys(d[sectionKey]).length === 0) delete d[sectionKey];
      localStorage.setItem("s936_chart_voicings_v1", JSON.stringify(d));
    } catch(_) {}
  }

  function prepopulate(sectionKey, chords) {
    try {
      const d = JSON.parse(localStorage.getItem("s936_chart_beats_v1") || "{}");
      if (d[sectionKey] && Object.keys(d[sectionKey]).length > 0) return;
      if (!Array.isArray(chords) || !chords.length) return;
      d[sectionKey] = {};
      let bi = 0;
      chords.forEach(c => {
        const bars = Math.max(1, Number(c.bars) || 1);
        d[sectionKey][bi + "_0"] = c.name || "";
        bi += bars;
      });
      localStorage.setItem("s936_chart_beats_v1", JSON.stringify(d));
    } catch(_) {}
  }

  // ─── PARSING ──────────────────────────────────────────────────────────────
  function parseChord(name) {
    if (!name || !String(name).trim()) return null;
    const m = String(name).match(/^([A-G][b#]?)(.*)$/);
    if (!m) return { root: name, qual: "", bass: "" };
    const bassM = (m[2] || "").match(/^(.*)\/(([A-G][b#]?))$/);
    return bassM
      ? { root: m[1], qual: bassM[1], bass: bassM[2] }
      : { root: m[1], qual: m[2] || "", bass: "" };
  }

  const PC = {C:0,"C#":1,DB:1,D:2,"D#":3,EB:3,E:4,FB:4,"E#":5,F:5,"F#":6,GB:6,G:7,"G#":8,AB:8,A:9,"A#":10,BB:10,B:11,CB:11,"B#":0};
  function chordPitchClasses(chordName) {
    if (!chordName) return new Set();
    const MT = window.Studio936MusicTheory;
    if (MT?.chordVoicing) {
      try {
        const notes = MT.chordVoicing(chordName);
        const pcs = new Set(
          notes.split(" ").map(n => {
            const m2 = n.match(/^([A-G][b#]?)/i);
            if (!m2) return -1;
            return PC[m2[1].toUpperCase().replace("b","B")] ?? -1;
          }).filter(p => p >= 0)
        );
        return pcs;
      } catch(_) {}
    }
    const m = String(chordName).match(/^([A-G][b#]?)(.*)/);
    if (!m) return new Set();
    const rootPc = PC[m[1].toUpperCase().replace("b","B")] ?? 0;
    const qual = m[2].toLowerCase();

    // Cambio 288: Dim7 y m7b5 (semidisminuido) necesitan resolverse ANTES
    // de la lógica genérica de abajo. Val detectó que la línea "Notas:"
    // mostraba un Em7b5 con Si natural (5ª sin bajar) en vez de Si
    // bemol — la causa: "m7b5" contiene la letra "m" (cae en la rama de
    // Menor, 5ª natural) pero no contiene "dim", así que nunca entraba a
    // la rama que sí baja la 5ª; luego la regla genérica de "7" le suma
    // una 7ª normal encima, dando una m7 corriente en vez de un
    // semidisminuido. Dim7 tenía el mismo problema del otro lado: la
    // rama "dim" sí arma bien la triada (1-b3-b5), pero la regla
    // genérica de "7" le suma una 7ª normal (10) en vez de la doble
    // bemol real (9) que lleva un Dim7 de verdad.
    if (qual.includes("dim7")) {
      return new Set([0, 3, 6, 9].map(i => ((rootPc + i) % 12 + 12) % 12));
    }
    if (qual.includes("m7b5") || qual.includes("ø")) {
      return new Set([0, 3, 6, 10].map(i => ((rootPc + i) % 12 + 12) % 12));
    }

    let ints = [0, 4, 7];
    if (qual.includes("m") && !qual.includes("maj")) ints = [0, 3, 7];
    if (qual.includes("dim")) ints = [0, 3, 6];
    if (qual.includes("aug")) ints = [0, 4, 8];
    if (qual.includes("sus4")) ints = [0, 5, 7];
    if (qual.includes("sus2")) ints = [0, 2, 7];
    if (qual.includes("7")) ints.push(qual.includes("maj") ? 11 : 10);
    if (qual.includes("9")) ints.push(2);
    if (qual.includes("11")) ints.push(5);
    if (qual.includes("13")) ints.push(9);
    if (qual.includes("6") && !qual.includes("13")) ints.push(9);
    return new Set(ints.map(i => ((rootPc + i) % 12 + 12) % 12));
  }

  // ─── VOICINGS ─────────────────────────────────────────────────────────────
  const GUITAR_SHAPES = {
    "C": [null,3,2,0,1,0], "C#": [null,4,3,1,2,1], "Db": [null,4,3,1,2,1],
    "D": [null,null,0,2,3,2], "D#": [null,null,1,3,4,3], "Eb": [null,null,1,3,4,3],
    "E": [0,2,2,1,0,0], "F": [1,3,3,2,1,1], "F#": [2,4,4,3,2,2], "Gb": [2,4,4,3,2,2],
    "G": [3,2,0,0,0,3], "G#": [4,3,1,1,1,4], "Ab": [4,3,1,1,1,4],
    "A": [null,0,2,2,2,0], "A#": [null,1,3,3,3,1], "Bb": [null,1,3,3,3,1],
    "B": [null,2,4,4,4,2],
    "Cm": [null,3,2,0,1,0], "C#m": [null,4,2,1,2,0], "Dbm": [null,4,2,1,2,0],
    "Dm": [null,null,0,2,3,1], "D#m": [null,null,1,3,4,2], "Ebm": [null,null,1,3,4,2],
    "Em": [0,2,2,0,0,0], "Fm": [1,3,3,1,1,1], "F#m": [2,4,4,2,2,2], "Gbm": [2,4,4,2,2,2],
    "Gm": [3,5,5,3,3,3], "G#m": [4,3,1,1,0,4], "Abm": [4,3,1,1,0,4],
    "Am": [null,0,2,2,1,0], "A#m": [null,1,3,3,2,1], "Bbm": [null,1,3,3,2,1],
    "Bm": [null,2,4,4,3,2],
    "C7": [null,3,2,3,1,0], "D7": [null,null,0,2,1,2], "E7": [0,2,0,1,0,0],
    "F7": [1,3,1,2,1,1], "G7": [3,2,0,0,0,1], "A7": [null,0,2,0,2,0],
    "B7": [null,2,1,2,0,2],
    "Cm7": [null,3,2,3,1,3], "Dm7": [null,null,0,2,1,1], "Em7": [0,2,0,0,0,0],
    "Fm7": [1,3,1,1,1,1], "Gm7": [3,2,0,0,3,1], "Am7": [null,0,2,0,1,0],
    "Bm7": [null,2,4,2,3,2],
    "Cmaj7": [null,3,2,0,0,0], "Dmaj7": [null,null,0,2,2,2], "Emaj7": [0,2,1,1,0,0],
    "Fmaj7": [null,null,3,2,1,0], "Gmaj7": [3,2,0,0,0,2], "Amaj7": [null,0,2,1,2,0],
    "Bmaj7": [null,2,4,3,4,2],
    "Csus2": [null,3,0,0,1,3], "Dsus2": [null,null,0,2,3,0], "Esus2": [0,2,2,0,0,0],
    "Gsus2": [3,0,0,2,3,3], "Asus2": [null,0,2,2,0,0],
    "Csus4": [null,3,3,0,1,1], "Dsus4": [null,null,0,2,3,3], "Esus4": [0,2,2,2,0,0],
    "Gsus4": [3,3,0,0,1,3], "Asus4": [null,0,2,2,3,0],
    "D6": [null,null,0,2,0,2], "E6": [0,2,2,1,2,0],
    "G6": [3,2,0,0,0,0], "A6": [null,0,2,2,2,2],
    "C9": [null,3,2,3,3,0], "D9": [null,null,0,2,1,2], "E9": [0,2,0,1,0,2],
    "G9": [3,2,0,0,0,1], "A9": [null,0,2,0,2,0],
    "Cm9": [null,3,2,3,3,3], "Dm9": [null,null,0,2,1,1], "Em9": [0,2,0,0,0,0],
    "Gm9": [3,2,0,0,3,1], "Am9": [null,0,2,0,1,0],
    "C13": [null,3,2,3,1,0], "D13": [null,null,0,2,1,2], "E13": [0,2,0,1,0,0],
    "G13": [3,2,0,0,0,1], "A13": [null,0,2,0,2,0],
    "Cadd9": [null,3,2,0,3,0], "Dadd9": [null,null,0,4,3,0], "Gadd9": [3,0,0,0,3,3],
    "Eadd9": [0,2,2,1,0,0], "Aadd9": [null,0,2,4,2,0],
    "Cdim": [null,3,2,3,1,3], "Gdim": [3,2,3,0,3,1],
    "Caug": [null,3,2,1,1,0], "Eaug": [0,3,2,1,0,0], "Gaug": [3,2,1,0,3,0],
  };

  const UKU_SHAPES = {
    "C":[0,0,0,3],"D":[2,2,2,0],"E":[4,4,4,2],"F":[2,0,1,0],"G":[0,2,3,2],
    "A":[2,1,0,0],"B":[4,3,2,2],
    "Cm":[0,3,3,3],"Dm":[2,2,1,0],"Em":[0,4,3,2],"Fm":[1,0,1,3],"Gm":[0,2,3,1],
    "Am":[2,0,0,0],"Bm":[4,2,2,2],
    "C7":[0,0,0,1],"D7":[2,2,2,3],"E7":[1,2,0,2],"F7":[2,3,1,3],"G7":[0,2,1,2],
    "A7":[0,1,0,0],"B7":[2,3,2,2],
    "Cmaj7":[0,0,0,2],"Fmaj7":[2,4,1,3],"Gmaj7":[0,2,2,2],"Amaj7":[1,1,0,0],
    "Cm7":[0,3,3,3],"Dm7":[2,2,1,3],"Em7":[0,2,0,2],"Fm7":[1,0,1,1],"Am7":[0,0,0,0],
  };

  function bassShape(chordName) {
    const PC2 = {C:0,"C#":1,DB:1,D:2,"D#":3,EB:3,E:4,F:5,"F#":6,GB:6,G:7,"G#":8,AB:8,A:9,"A#":10,BB:10,B:11};
    const m = String(chordName).match(/^([A-G][b#]?)/i);
    if (!m) return null;
    const rootPc = PC2[m[1].toUpperCase().replace("b","B")] ?? 0;
    const openMidis = [28, 33, 38, 43];
    const frets = openMidis.map(open => {
      let f = ((rootPc - (open % 12) + 12) % 12);
      if (f > 7) f -= 12;
      return f < 0 ? f + 12 : f;
    });
    const best = frets.reduce((bi, f, i) => f <= 4 && (bi === -1 || f < frets[bi]) ? i : bi, -1);
    return frets.map((f, i) => i === best ? f : (f <= 4 ? f : null));
  }

  // ─── CEJILLAS MOVIBLES (Cambio 279) ────────────────────────────────────────
  // Origen: sesión con Val (guitarrista) — ver PROYECTO_Cejillas_Movibles.md.
  // Idea central: en vez de memorizar un acorde por nota, se usa UNA sola
  // plantilla de dedos por CALIDAD, anclada en Mi (E) al aire, y se desliza
  // tantos trastes como semitonos hay entre Mi y la nota raíz pedida
  // (Mi→Fa→Fa#→Sol→Sol#→La→Sib→Si→Do→Do#→Re→Re#→Mi). Por ahora cubre solo
  // las 4 calidades que Val ya confirmó en su propio editor (familia de 6
  // cuerdas con cejilla completa, ancla en Mi). m7b5, dim7 y las otras 2
  // familias (5 cuerdas/La, 4 cuerdas shell tipo bossa/jazz) quedan
  // pendientes de captura — no se inventan aquí.
  //
  // Orden de cada plantilla: E2-A2-D3-G3-B3-E4 (grave→agudo) — el mismo
  // orden "de tablatura" en el que ya está escrito GUITAR_SHAPES antes de
  // su .reverse() final (ver comentario del Cambio 271, más abajo). Por
  // eso generarDigitacion() NO hace su propio reverse: se apoya en el
  // mismo .reverse() único que ya aplica calcFretVoicing() al final, para
  // no romper el orden que espera el resto del sistema (cfg.strings,
  // miniFret, editor grande).
  // Cambio 281: se agrega Maj7, quinta calidad confirmada por Val (dato
  // cruzado y verificado contra "Notas: D · F# · G · B" que la app mostró
  // para Gmaj7 — no leído a ojo desde la captura). Respecto al Mayor, solo
  // cambia la cuerda D3: baja un semitono (de octava de la raíz a 7ª
  // mayor). Coincide además con el Emaj7 abierto real y conocido
  // (0-2-1-1-0-0). Pendientes: m7b5 y Dim7 (Val los va a confirmar en una
  // nota distinta de Mi, para evitar el problema de la cuerda al aire que
  // no se puede "bajar más").
  // Cambio 286: se agregan Dim7 y m7b5. Estas dos, a diferencia de las
  // demás, quedan IGUALES en las dos familias (Val: "los disminuidos
  // convergen") — el mismo dato entra en BARRE_TEMPLATES_MI y en
  // SHELL_TEMPLATES_MI, así que el toggle no cambia nada visualmente para
  // estas dos calidades, y eso es lo esperado. Dato verificado con dos
  // capturas de Val (Gm7b5 y G Dim7), cruzando cuerda+traste contra el
  // NOMBRE AUTODETECTADO en rojo (no contra el panel de Nota/Calidad de
  // la derecha ni la línea "Notas:", que en esas capturas quedaron
  // desactualizados por no sincronizarse con el mapa dibujado a mano —
  // bug de sincronización aparte, ya anotado). Ambas confirman lo que Val
  // ya había anticipado: en la nota Mi exacta, alguna cuerda pide un
  // traste negativo ("no hay dónde bajar más") — por eso se agrega abajo
  // un chequeo de traste mínimo en generarDigitacion(), además del
  // máximo que ya existía.
  const BARRE_TEMPLATES_MI = {
    "":      [0, 2, 2, 1, 0, 0],       // Mayor      (verificado: Sol+3 = [3,5,5,4,3,3])
    "m":     [0, 2, 2, 0, 0, 0],       // Menor
    "7":     [0, 2, 0, 1, 0, 0],       // Dominante 7 (Dom7)
    "m7":    [0, 2, 0, 0, 0, 0],       // m7
    "maj7":  [0, 2, 1, 1, 0, 0],       // Maj7 (verificado: Sol+3 = [3,5,4,4,3,3])
    "m7b5":  [0, "X", 0, 0, -1, "X"],  // semidisminuido (verificado: Sol+3 = [3,X,3,3,2,X])
    "dim7":  [0, "X", -1, 0, -1, "X"], // Dim7 (verificado: Sol+3 = [3,X,2,3,2,X])
    // Cambio 287: primer "color" derivado matemáticamente (no capturado a
    // mano) — Sus4 = Mayor con la 3ª subida medio tono más a la 4ª. En la
    // plantilla de Mayor esa nota vive en G3 (fret 1); subirla a fret 2
    // da la 4ª. Confianza alta: en Mi (offset 0) esto da exactamente el
    // Esus4 abierto real y conocido (0,2,2,2,0,0) — no es una forma
    // inventada. PENDIENTE que Val confirme que así es como él la toca
    // en otras notas antes de darla por cerrada del todo.
    "sus4":  [0, 2, 2, 2, 0, 0],       // Sus4 (derivado: Mayor con 3ª→4ª en G3)
    // Cambio 296: "9" (Dom9), derivado con la regla que explicó Val — se
    // toma la cuerda que duplica la tónica en la octava (aquí, E4) y se
    // sube 2 trastes (un tono) para convertirla en la 9ª. Confianza alta:
    // en Mi (offset 0) da exactamente el E9 abierto real y muy conocido
    // (0,2,0,1,0,2) — no es una forma inventada.
    "9":     [0, 2, 0, 1, 0, 2],       // Dom9 (derivado: Dom7 con octava→9ª en E4)
    // Cambio 297: 11 y 13, misma regla (subir la cuerda de la octava),
    // verificada con fuentes reales de teoría de guitarra antes de
    // meterla (Val pidió no confiar solo en su memoria). Confirmado con
    // guitar-chord.org / fachords.com: E11 real = E-G#-B-D-F#-A, E13
    // real = E-G#-B-D-F#-A-C#. Nuestra versión omite la 9ª (F#) en
    // ambos casos, quedándose con la 3ª-5ª-b7ª-color — las mismas
    // fuentes confirman que omitir la 9ª/11ª en posición abierta es
    // una simplificación común y válida, no un invento.
    "11":    [0, 2, 0, 1, 0, 5],       // Dom11 (derivado: Dom7 con octava→11ª en E4)
    "13":    [0, 2, 0, 1, 0, 9],       // Dom13 (derivado: Dom7 con octava→13ª en E4)
  };

  // Cambio 282: segunda familia — "shell" de 4 cuerdas (bossa/jazz), la
  // misma que ya estaba anotada como pendiente en el documento original.
  // Mismo ancla en Mi, misma lógica de desplazamiento, pero solo suenan
  // 4 cuerdas (6ta y 1ra mudas). Por ahora solo Maj7 está confirmado
  // (verificado: Sol+3 = [3,X,4,4,3,X], cruzado contra "Notas: D·F#·G·B").
  // Val decidió que ambas familias convivan (no que una reemplace a la
  // otra) y que se pueda elegir cuál usar desde el editor.
  // Cambio 283: se agrega m7 a la familia shell (dato confirmado por Val
  // con Gm7 — verificado cruzando cuerda+traste contra "Notas: D·F·G·A#").
  // Curiosamente sale una mini-cejilla recta: mismo traste en las 4
  // cuerdas que suenan (6ª-4ª-3ª-2ª), mutando 5ª y 1ª.
  // Cambio 285: se agrega Dom7 (G7) a la familia shell. Este no vino de
  // una captura nueva (las últimas 3 que mandó Val eran, sin darse
  // cuenta, la misma captura repetida de Maj7) — se derivó aplicando la
  // misma fórmula ya confirmada en la familia completa (Dom7 = Mayor con
  // la 7ª bajada un semitono), sobre el Maj7 shell ya confirmado, y Val
  // lo validó ("Si"). Verificado: Sol+3 = [3,X,3,4,3,X] = G-F-B-D (G7).
  // Cambio 286: Dim7 y m7b5 también entran aquí, IDÉNTICOS a los de
  // arriba (ver nota de Cambio 286 más arriba).
  const SHELL_TEMPLATES_MI = {
    "maj7": [0, "X", 1, 1, 0, "X"],   // Maj7 shell (bossa/jazz)
    "m7":   [0, "X", 0, 0, 0, "X"],   // m7 shell (bossa/jazz)
    "7":    [0, "X", 0, 1, 0, "X"],   // Dom7 shell (bossa/jazz)
    "m7b5": [0, "X", 0, 0, -1, "X"],  // semidisminuido (igual que en completa)
    "dim7": [0, "X", -1, 0, -1, "X"], // Dim7 (igual que en completa)
  };
  // Cambio 291: FAMILIA 2 — ancla en La (5ta cuerda), 4 cuerdas centrales
  // (5ª-4ª-3ª-2ª, mudando 6ª y 1ª). Primera plantilla confirmada por Val:
  // Re Maj7 (traste inicial 4) → A2=5,D3=7,G3=6,B3=7 — verificado
  // cruzando contra "Notas: C#·D·F#·A". Restando 5 semitonos (distancia
  // La→Re) da la plantilla ancla en La: A2=0,D3=2,G3=1,B3=2, que en La
  // mismo (offset 0) coincide con el Amaj7 real y muy conocido en jazz
  // (x,0,2,1,2,x). A diferencia de la familia de Mi, aquí el semitono de
  // desplazamiento se cuenta desde La, no desde Mi — por eso
  // generarDigitacion() ahora recibe también el "ancla" de cada familia.
  const LA_TEMPLATES = {
    // Cambio 295: Mayor y Menor (triadas simples), últimas dos de esta
    // familia. Verificadas con dos capturas de Re (títulos autodetectados
    // mal, corregidos a mano por Val — mismo bug de detección de siempre,
    // pero el MAPA cruzado no deja dudas):
    // D Mayor: A2=5,D3=7,G3=7,B3=7 (E2/E4 mudos) = D-F#-A exacto, cabe en
    // las 4 cuerdas centrales solamente.
    // D Menor: A2=5,D3=7,G3=7,B3=6,E4=5 (E2 mudo) = D-F-A exacto — esta
    // SÍ necesita la 5ta cuerda (E4) sonando, no cabe en solo 4 como el
    // Mayor. Se guardan tal cual, sin forzarlas a tener la misma cantidad
    // de cuerdas.
    "":  ["X", 0, 2, 2, 2, "X"], // Mayor (verificado: Re+5 = [X,5,7,7,7,X])
    "m": ["X", 0, 2, 2, 1, 0],   // Menor (verificado: Re+5 = [X,5,7,7,6,5])
    "maj7": ["X", 0, 2, 1, 2, "X"], // Maj7 (verificado: Re+5 = [X,5,7,6,7,X])
    "7": ["X", 0, 2, 0, 2, "X"],    // Dom7 (verificado: Re+5 = [X,5,7,5,7,X])
    "m7": ["X", 0, 2, 0, 1, "X"],   // m7 (verificado: Re+5 = [X,5,7,5,6,X])
    "m7b5": ["X", 0, 1, 0, 1, "X"],   // m7b5 (verificado: Re+5 = [X,5,6,5,6,X])
    "dim7": ["X", 0, 1, -1, 1, "X"],  // Dim7 (verificado: Re+5 = [X,5,6,4,6,X])
    // Cambio 312: colores derivados matemáticamente con la técnica
    // "sacrificar la 5ª" (Val confirmó: esta familia no tiene cuerda de
    // repuesto como Cejilla completa, así que se sustituye la 5ª — la
    // nota menos esencial — por el color, técnica estándar en jazz real
    // confirmada con fuentes externas antes de meterla). Solo cambia D3
    // (la que hoy toca la 5ª); A2=raíz, G3=b7ª, B3=3ª quedan intactas.
    // Verificado: A9 → A-B-G-C# (root-9ª-b7-3ª, sin 5ª, patrón real
    // documentado). A11 → A-D-G-C# (root-11ª-b7-3ª, coincide EXACTO con
    // la forma real de 11 documentada: "root, 3rd, 7th, 11th, 5th y 9ª
    // omitidas"). A13 → A-F#-G-C# (root-13ª-b7-3ª, igual que el A13/D13
    // reales que también excluyen la 5ª).
    "9":  ["X", 0, 9, 0, 2, "X"],
    "11": ["X", 0, 0, 0, 2, "X"],
    "13": ["X", 0, 4, 0, 2, "X"],
  };

  // Cambio 301 (RECUPERADO — se había construido y verificado en una
  // sesión anterior pero nunca llegó a quedar guardado en el repo; Val lo
  // detectó porque ya la había dado y el editor no la mostraba):
  // FAMILIA 4 — "Base Re", ancla en la 4ta cuerda (Re) al aire, usando
  // las 4 cuerdas más agudas (Re-Sol-Si-Mi), mudando las dos graves (Mi
  // grave y La). Es el MISMO dato que la tabla de Re de la familia
  // Natural (Cambio 298) — no es una captura nueva, es ese mismo mapa
  // usado como plantilla que se desliza. Verificado que desliza bien:
  // Re Mayor +2 semitonos (Re→Mi) da E-B-E-G# = Mi Mayor real.
  const RE_TEMPLATES = {
    "":     ["X", "X", 0, 2, 3, 2],
    "maj7": ["X", "X", 0, 2, 2, 2],
    "7":    ["X", "X", 0, 2, 1, 2],
    "m":    ["X", "X", 0, 2, 3, 1],
    "m7":   ["X", "X", 0, 2, 1, 1],
    "m7b5": ["X", "X", 0, 1, 1, 1],
    "dim7": ["X", "X", 0, 1, 0, 1],
    // Cambio 312: mismo criterio que Base La — se sustituye la 5ª (aquí
    // vive en G3) por el color, dejando D3=raíz, B3=b7ª, E4=3ª intactas.
    // Verificado: D9 → D-E-C-F# (root-9ª-b7-3ª). D11 → D-G-C-F#
    // (root-11ª-b7-3ª, mismo patrón real documentado sin 5ª ni 9ª).
    // D13 → D-B-C-F# (root-13ª-b7-3ª, igual que el D13 real que también
    // excluye la 5ª).
    "9":  ["X", "X", 0, 9, 1, 2],
    "11": ["X", "X", 0, 0, 1, 2],
    "13": ["X", "X", 0, 4, 1, 2],
  };

  const FAMILIAS_CEJILLA = {
    completa: { templates: BARRE_TEMPLATES_MI, ancla: "E" },
    shell:    { templates: SHELL_TEMPLATES_MI, ancla: "E" },
    la:       { templates: LA_TEMPLATES,       ancla: "A" },
    re:       { templates: RE_TEMPLATES,       ancla: "D" },
  };
  const MAX_TRASTE_CEJILLA_RAZONABLE = 23; // guitarra eléctrica real (Cambio 321, antes 15)

  // ============================================================
  // CAMBIO 302 — MOTOR "ENTRADA + DROP" (módulo Jazz y Bossa).
  //
  // Teoría fuente: "Teoría de Inversiones" de Rafael Ipuz (libro de
  // Val, fotografiado y transcrito en la sesión de este Cambio — ver
  // HANDOFF_Cejillas_Movibles_Cambio301.md para el detalle completo).
  //
  // Concepto en una frase: la "entrada" fija qué grado del acorde
  // queda como la voz más aguda (la que lleva la melodía); el "drop"
  // decide qué voz(es) intermedias bajan una octava para que cierre
  // en la guitarra. No se captura nada a mano — se deriva todo de la
  // tabla de grados de la página 2 del libro, igual que ya hicimos
  // con los "colores" (9/11/13) en BARRE_TEMPLATES_MI.
  //
  // Este bloque es ADITIVO: no toca FAMILIAS_CEJILLA, NATURAL_SHAPES,
  // generarDigitacion, ni calcFretVoicingConFamilia. Vive aparte y se
  // usa solo desde la Librería Jazz y Bossa (abrirLibreriaJazzBossa,
  // más abajo). Verificado contra 44 acordes reales (fotos + ZIP de
  // Val) antes de escribir esta versión — ver autotestEntradaDrop().
  // ============================================================

  // Tabla de grados (página 2 del libro): semitonos desde la raíz.
  // "" = Mayor, "m" = menor (mismas claves de qualRaw que ya usa el
  // resto del archivo). El grado "7" de Mayor/menor no es una séptima
  // real — el libro usa ahí la OCTAVA (8), aquí representada como 12
  // semitonos, porque una tríada necesita una 4ª voz para completar
  // la posición cerrada.
  const GRADOS_ENTRADA_DROP = {
    "":     { 1: 0, 3: 4, 5: 7, 7: 12 },
    "m":    { 1: 0, 3: 3, 5: 7, 7: 12 },
    "maj7": { 1: 0, 3: 4, 5: 7, 7: 11 },
    "7":    { 1: 0, 3: 4, 5: 7, 7: 10 },
    "m7":   { 1: 0, 3: 3, 5: 7, 7: 10 },
    "m7b5": { 1: 0, 3: 3, 5: 6, 7: 10 },
    "dim7": { 1: 0, 3: 3, 5: 6, 7: 9  },
  };

  // Ciclo fijo de la posición cerrada (páginas 4-5 del libro): 1-7-5-3,
  // rotado según la entrada. Ej. entrada III → [3,1,7,5]. Devuelve las
  // 4 voces de arriba (melodía) hacia abajo.
  const CICLO_ENTRADA_DROP = [1, 7, 5, 3];

  function gradosPorEntrada(entrada) {
    const idx = CICLO_ENTRADA_DROP.indexOf(Number(entrada));
    if (idx === -1) return null;
    return [0, 1, 2, 3].map(i => CICLO_ENTRADA_DROP[(idx + i) % 4]);
  }

  // Construye la posición CERRADA: apila las 4 voces en terceras,
  // ascendiendo desde la más grave. Devuelve offsets en semitonos ya
  // en orden arriba→abajo (voz1..voz4), listos para aplicarles un drop.
  function posicionCerradaEntradaDrop(entrada, qualRaw) {
    const gradosArriba = gradosPorEntrada(entrada);
    const tabla = GRADOS_ENTRADA_DROP[qualRaw];
    if (!gradosArriba || !tabla) return null;
    const gradosAbajo = [...gradosArriba].reverse();
    let prev = tabla[gradosAbajo[0]] % 12;
    const absolutos = [prev];
    for (let i = 1; i < gradosAbajo.length; i++) {
      const pc = tabla[gradosAbajo[i]] % 12;
      let cand = pc;
      while (cand <= prev) cand += 12;
      absolutos.push(cand);
      prev = cand;
    }
    return { gradosArriba, offsetsArriba: [...absolutos].reverse() };
  }

  // drop: null/"" (cerrada), 2, 3, o "2y4" — qué voz(es) bajan 1 octava.
  function aplicarDropEntradaDrop(offsetsArriba, drop) {
    const o = [...offsetsArriba];
    if (drop === 2 || drop === "2") o[1] -= 12;
    else if (drop === 3 || drop === "3") o[2] -= 12;
    else if (drop === "2y4") { o[1] -= 12; o[3] -= 12; }
    return o;
  }

  // Punto de entrada puramente musical: calidad + entrada + drop →
  // 4 semitonos relativos (voz1 arriba .. voz4 abajo). Todavía sin
  // raíz ni cuerdas — eso lo hace asignarPrimerOrdenEntradaDrop.
  function generarEntradaDrop(qualRaw, entrada, drop) {
    const pos = posicionCerradaEntradaDrop(entrada, qualRaw);
    if (!pos) return null;
    const offsets = aplicarDropEntradaDrop(pos.offsetsArriba, drop);
    return { gradosArriba: pos.gradosArriba, offsets };
  }

  // Notas reales (nombres) para una raíz dada, arriba→abajo. Se usa
  // tanto en la librería como en el autotest.
  function notasEntradaDrop(root, qualRaw, entrada, drop) {
    const gen = generarEntradaDrop(qualRaw, entrada, drop);
    if (!gen) return null;
    const rootPc = PC[String(root || "").toUpperCase()];
    if (rootPc === undefined) return null;
    const notas = gen.offsets.map(o => NOTE_NAMES[((rootPc + o) % 12 + 12) % 12]);
    return { ...gen, notas, root, qualRaw, entrada, drop };
  }

  // ─── ÚNICA FUENTE DE VERDAD: notas reales desde cualquier patrón de
  // trastes. Misma matemática que ya usa detectChordFromFrets (más
  // abajo en este archivo) para el camino "clic manual en el
  // diapasón" — se replica aquí como función aparte, chiquita y sin
  // dependencias, para poder usarla también en la verificación del
  // camino "generado desde la librería" sin tocar detectChordFromFrets.
  function notasDesdeFrets(frets, inst) {
    const config = FRETBOARD_CONFIG[inst];
    if (!config || !Array.isArray(frets)) return [];
    return frets.map((fret, i) => {
      if (fret === null || fret === undefined || String(fret).toUpperCase() === "X") return null;
      const midi = config.open[i] + Number(fret);
      return midiToNote(midi);
    }).filter(n => n !== null);
  }

  // Asigna las 4 voces a "Primer orden" (cuerdas E2-A2-D3-G3, las 4
  // graves — E4 y B3 mudas). Ordena las voces por altura real (después
  // del drop) y las reparte de grave a aguda en esas 4 cuerdas. Frets
  // en el mismo orden que FRETBOARD_CONFIG.guitar (E4,B3,G3,D3,A2,E2).
  // Cambio 320: Val confirmó con las páginas de su libro (fotos nuevas)
  // que "Primer/Segundo/Tercer Orden" es literalmente sobre CUÁLES 4
  // cuerdas físicas se usan — no una familia nueva de acordes, solo un
  // set de cuerdas distinto para las mismas fórmulas de Entrada+Drop:
  //   Primer Orden  = cuerdas 1 a 4  → E4, B3, G3, D3 (índices 0,1,2,3)
  //   Segundo Orden = cuerdas 2 a 5  → B3, G3, D3, A2 (índices 1,2,3,4)
  //   Tercer Orden  = cuerdas 2,3,4,6 → B3, G3, D3, E2 (índices 1,2,3,5)
  // (índices según FRETBOARD_CONFIG.guitar: 0=E4,1=B3,2=G3,3=D3,4=A2,5=E2)
  // Lo que antes vivía aquí como "asignarPrimerOrdenEntradaDrop" en
  // realidad usaba cuerdas E2-A2-D3-G3 (índices 5,4,3,2) — que no es
  // ninguno de los 3 órdenes reales del libro. Se reemplaza por esta
  // versión parametrizada; cada arreglo ya viene ordenado grave→agudo
  // dentro de las 4 cuerdas de ese orden.
  const CUERDAS_POR_ORDEN = {
    1: [3, 2, 1, 0], // Primer Orden: D3,G3,B3,E4 (grave→agudo, verificado — Drop 2)
    2: [4, 3, 2, 1], // Segundo Orden: A2,D3,G3,B3 (grave→agudo, verificado)
    // Cambio 324: CORRECCIÓN — el libro (páginas 6-7) decía "cuerdas
    // 2,3,4,6" para Tercer Orden, pero Val armó C7 en su propio editor
    // HOY (dato fresco y confiable, no una foto vieja ni dictado) y usa
    // cuerdas 3,4,5,6 (Sol-Re-La-Mi grave) — SIN la cuerda Si. Verificado
    // nota por nota: E2=A#(b7), A2=E(3ª), D3=G(5ª), G3=C(raíz), coincide
    // exacto. Con este set de cuerdas SÍ son 4 consecutivas (3 a 6), así
    // que la asignación es grave→agudo simple — igual que Primer y
    // Segundo Orden —, sin el intercambio que se había inventado en el
    // Cambio 323 para el set de cuerdas equivocado.
    3: [5, 4, 3, 2], // Tercer Orden: E2,A2,D3,G3 (grave→agudo, verificado)
  };

  // Cambio 328: DESCUBRIMIENTO IMPORTANTE — el set de 4 cuerdas de un
  // orden NO es fijo sin importar el Drop. Val confirmó con 5 fotos
  // reales (AM/A7/Am7/Adim7/Am7b5, Entrada I + Drop 3) que en ese caso
  // las cuerdas mudas son la 6 y la 3 (Mi grave y Sol) — cuerdas 1,2,4,5
  // (Mi agudo-Si-Re-La), NO las 1-4 normales de Primer Orden. Notas
  // verificadas 5/5 contra las fotos.
  //
  // Además, como estas 4 cuerdas NO son consecutivas (saltan la 3ra,
  // Sol), la asignación "grave a agudo por tono" que sí funciona en
  // Primer/Segundo/Tercer con Drop 2 aquí daba una forma con 6 trastes
  // de separación (intocable). La forma real (probada con las 5 fotos,
  // espacio de 1 traste) es una asignación DIRECTA por rol de grado, no
  // por orden de tono: Mi agudo=raíz, Re=7ª, Si=5ª, La=3ª — sin importar
  // la calidad. Se guarda aparte de CUERDAS_EXCEPCION_POR_DROP porque
  // usa una lógica de asignación distinta (directa, no ordenada).
  // Pendiente confirmar si esto aplica igual a Entrada III/V/VII.
  // Cambio 334: BUG ENCONTRADO — la clave de esta tabla era solo
  // "orden_drop" (sin la Entrada), así que la excepción de cuerdas de
  // Entrada I + Drop 3 + Primer Orden se estaba aplicando también a
  // Entrada III (y a cualquier otra Entrada) con esa misma combinación
  // orden+drop, sin haber sido verificada ahí. Val trajo hoy fotos
  // reales de "Entrada III + Drop 3 + Primer Orden" (carpeta del ZIP
  // "e3 3voz" = Entrada 3, voz 3 abajo) y el patrón de cuerdas mudas es
  // DISTINTO al de Entrada I: usa el set normal del Primer Orden
  // (D3-G3-B3-E4, mudas A2 y E2), no la excepción de Entrada I (que
  // muta G3 y E2). Esto confirma lo que quedó pendiente en el Cambio
  // 328/329 ("¿aplica igual a Entrada III/V/VII?") — la respuesta es
  // NO. Se corrige agregando la Entrada a la clave: ahora es
  // "entrada_orden_drop" en vez de "orden_drop", así cada Entrada tiene
  // su propia excepción y ninguna otra Entrada la hereda por accidente.
  // Entrada I sigue funcionando exactamente igual que antes (mismos
  // datos, solo con la clave renombrada); Entrada III con esta
  // combinación ahora cae correctamente al buscador general (Cambio
  // 332), que ya da las notas correctas verificadas contra las fotos
  // de hoy (Fm7b5/Fdim7/C7/Cmaj7/Fm7/Cm7, raíces F y C).
  const ASIGNACION_DIRECTA_POR_DROP = {
    // "1_1_3": [ [stringIdx, gradoArribaIndex], ... ] — gradoArribaIndex
    // es la posición en gradosArriba ([1,7,5,3] para toda entrada, por
    // construcción del ciclo): 0=raíz,1=7ª,2=5ª,3=3ª. Clave:
    // entrada_orden_drop.
    "1_1_3": [[0, 0], [3, 1], [1, 2], [4, 3]], // E4=raíz, D3=7ª, B3=5ª, A2=3ª
    // Cambio 329: SEGUNDA asignación directa verificada para la misma
    // Entrada I + Drop 3 — Val confirmó con 8 fotos reales (D7/Dm7/
    // Ddim7/Dm7b5/G7/Gdim7/Gm7/Gm7b5) que existe otra variante con
    // cuerdas mudas distintas: A2 y E4 (en vez de G3 y E2 de la de
    // arriba). Sonando: E2-D3-G3-B3. Asignación directa (no por tono):
    // E2=raíz, D3=7ª, G3=3ª, B3=5ª. 8/8 coincide, espacio de 1-2 trastes
    // en todos los casos probados. Se guarda con clave distinta porque
    // usa un set de cuerdas diferente para la MISMA entrada+drop — según
    // cuál se pida en la Librería (variante identificada por sufijo "b").
    "1_1_3b": [[5, 0], [3, 1], [2, 3], [1, 2]], // E2=raíz, D3=7ª, G3=3ª, B3=5ª

    // Cambio 335: Entrada III + Drop "2y4" — Val trajo 8 fotos reales
    // (Gmaj7/G7/Gm7/Gm7b5/Gdim7 y D7/Dm7/Dm7b5) y describió el patrón de
    // mudas de memoria (no midiéndolo cuerda por cuerda): "los Sol
    // omiten E2 y G, los Re omiten D y E4". Verificado nota por nota
    // contra las 8 fotos, con el mismo formato de rol fijo (no por
    // tono) que ya se usaba en "1_1_3"/"1_1_3b" — y resulta ser
    // EXACTAMENTE el mismo layout de cuerdas E4-D3-B3-A2 que la
    // Variante A de Entrada I + Drop 3 (misma forma física, roles
    // distintos porque cambia la Entrada). Probado también con raíces
    // fuera de las fotos (C, A) para confirmar que la fórmula es
    // universal, no exclusiva de Sol/Re — 44/44 autotest intacto.
    "3_1_2y4": [[0, 0], [3, 1], [1, 2], [4, 3]], // E4=3ª, D3=raíz, B3=7ª, A2=5ª ("patrón Sol")
    "3_1_2y4b": [[1, 0], [4, 1], [2, 2], [5, 3]], // B3=3ª, A2=raíz, G3=7ª, E2=5ª ("patrón Re")
  };

  function calcularConAsignacionDirecta(gen, rootPc, cfg, directa) {
    const frets = new Array(6).fill("X");
    for (const [stringIdx, voiceIdx] of directa) {
      const openPc = cfg.open[stringIdx] % 12;
      const targetPc = ((rootPc + gen.offsets[voiceIdx]) % 12 + 12) % 12;
      frets[stringIdx] = ((targetPc - openPc) % 12 + 12) % 12;
    }
    const numericosD = frets.filter(f => f !== "X");
    if (numericosD.some(f => f > MAX_TRASTE_CEJILLA_RAZONABLE || f < 0)) return null;
    const notasRealesD = new Set(notasDesdeFrets(frets, "guitar").map(n => n.replace(/-?\d+$/, "")));
    const notasEsperadasD = new Set(gen.notas);
    const coincideD = notasRealesD.size === notasEsperadasD.size &&
      [...notasRealesD].every(n => notasEsperadasD.has(n));
    if (!coincideD) return null;
    return { frets, notas: gen.notas, gradosArriba: gen.gradosArriba, verificado: true };
  }

  // Cambio 333: Val eligió Opción B — las digitaciones que YA verificó
  // exactas (tocándolas en su propio editor, no solo el contenido de
  // notas) quedan FIJAS, sin importar qué encuentre el buscador general
  // de la mejor posición (Cambio 332). El buscador general solo entra a
  // resolver los casos que todavía no tienen un dato exacto verificado
  // (como FM, que sí necesitaba el buscador para no quedar disperso).
  // Formato igual al de ASIGNACION_DIRECTA_POR_DROP: [stringIdx,
  // gradoArribaIndex]. Clave: orden_entrada_drop (sin el root — la
  // fórmula se desliza igual a cualquier nota).
  const DIGITACION_FIJADA = {
    // Tercer Orden + Entrada I + Drop 2: Val armó C7 en su propio editor
    // (Cambio 324) — E2=b7(6), A2=3ª(7), D3=5ª(5), G3=raíz(5). Se guarda
    // así en vez de dejar que el buscador general elija otra posición
    // igual de compacta mate distinta a la que él realmente toca.
    "3_1_2": [[5, 1], [4, 3], [3, 2], [2, 0]],
  };

  function asignarOrdenEntradaDrop(root, qualRaw, entrada, drop, orden) {
    const gen = notasEntradaDrop(root, qualRaw, entrada, drop);
    if (!gen) return null;
    const rootPc = PC[String(root || "").toUpperCase()];
    const cfg = FRETBOARD_CONFIG.guitar;
    // Cambio 334: la clave ahora incluye la Entrada (antes era solo
    // orden+drop) — ver comentario junto a ASIGNACION_DIRECTA_POR_DROP.
    const claveExcepcion = entrada + "_" + orden + "_" + drop;

    // Cambio 333: digitación FIJADA (verificada exacta) tiene prioridad
    // sobre todo lo demás.
    const fijada = DIGITACION_FIJADA[orden + "_" + entrada + "_" + drop];
    if (fijada) {
      const r = calcularConAsignacionDirecta(gen, rootPc, cfg, fijada);
      if (r) return r;
      // si por algún motivo no pasa la verificación (no debería pasar
      // nunca, ya está probada), cae al camino normal en vez de fallar.
    }

    // Camino de asignación DIRECTA (verificada con fotos reales) cuando
    // existe para esta combinación orden+drop.
    const directa = ASIGNACION_DIRECTA_POR_DROP[claveExcepcion];
    if (directa) {
      const r = calcularConAsignacionDirecta(gen, rootPc, cfg, directa);
      if (!r) console.error("[EntradaDrop] verificación cruzada (directa) FALLÓ", { root, qualRaw, entrada, drop, orden });
      return r;
    }

    const cuerdasUsadas = CUERDAS_POR_ORDEN[orden] || CUERDAS_POR_ORDEN[1];
    const voces = gen.offsets.map((offset, voiceIdx) => ({ voiceIdx, offset }));
    if (voces.length !== cuerdasUsadas.length) return null;

    // Cambio 332: BUSCAR LA MEJOR ASIGNACIÓN REAL, no solo aproximarla.
    // El método anterior (Cambio 319) ordenaba las voces por tono y las
    // encadenaba cuerda por cuerda, eligiendo en cada paso la octava más
    // cercana SOLO a la cuerda inmediatamente anterior — un método
    // voraz que puede quedarse atascado en una solución mediocre sin
    // explorar el resto. Ejemplo real encontrado: FM (Entrada III, Drop
    // 2, Primer Orden) daba espacio de 5 trastes con el método viejo,
    // cuando probando TODAS las combinaciones (qué voz va en qué cuerda,
    // y en qué octava) existía una de solo 2 trastes. Ahora se prueban
    // las 24 formas de repartir las 4 voces entre las 4 cuerdas, cada
    // una con sus 2 octavas posibles (base y base+12), y se toma la que
    // dé el menor espacio total — 384 combinaciones como máximo, cálculo
    // instantáneo. No cambia ninguna nota, solo busca mejor la posición.
    function permutaciones(arr) {
      if (arr.length <= 1) return [arr];
      const result = [];
      for (let i = 0; i < arr.length; i++) {
        const resto = [...arr.slice(0, i), ...arr.slice(i + 1)];
        for (const p of permutaciones(resto)) result.push([arr[i], ...p]);
      }
      return result;
    }
    let mejor = null;
    for (const perm of permutaciones(voces)) {
      (function buscar(idx, actuales) {
        if (idx === cuerdasUsadas.length) {
          const min = Math.min(...actuales), max = Math.max(...actuales);
          const espacio = max - min;
          if (!mejor || espacio < mejor.espacio) {
            mejor = { espacio, frets: [...actuales], perm };
          }
          return;
        }
        const stringIdx = cuerdasUsadas[idx];
        const openPc = cfg.open[stringIdx] % 12;
        const targetPc = ((rootPc + perm[idx].offset) % 12 + 12) % 12;
        const base = ((targetPc - openPc) % 12 + 12) % 12;
        [base, base + 12].filter(f => f <= MAX_TRASTE_CEJILLA_RAZONABLE)
          .forEach(f => buscar(idx + 1, [...actuales, f]));
      })(0, []);
    }
    if (!mejor) return null;

    const frets = new Array(6).fill("X");
    cuerdasUsadas.forEach((stringIdx, i) => { frets[stringIdx] = mejor.frets[i]; });

    const numericos = frets.filter(f => f !== "X");
    if (numericos.some(f => f > MAX_TRASTE_CEJILLA_RAZONABLE || f < 0)) return null;

    // Cambio 318: Val detectó que algunos resultados quedaban "como para
    // piano" — notas correctas mates, pero repartidas en trastes muy
    // separados, imposibles de tocar con una sola mano. Se rechaza
    // (igual que ya se hace con MAX_TRASTE_CEJILLA_RAZONABLE) cualquier
    // resultado donde el rango entre el traste más bajo y el más alto
    // pase de 4 — el máximo realista de una mano en una posición, sin
    // cejilla adicional. Con la elección de octava más cercana (arriba)
    // muchos casos que antes caían aquí ahora sí caben; los que siguen
    // sin caber es porque de verdad no existe una forma compacta para
    // esa combinación concreta de entrada/drop/calidad/orden.
    const MAX_ESPACIO_JUGABLE = 4;
    if (numericos.length) {
      const espacio = Math.max(...numericos) - Math.min(...numericos);
      if (espacio > MAX_ESPACIO_JUGABLE) return null;
    }

    // ── verificación cruzada obligatoria antes de devolver nada ──
    // Cambio 316: BUG ENCONTRADO — notasDesdeFrets() devuelve notas CON
    // octava (via midiToNote, ej. "C4"), pero gen.notas (notasEsperadas)
    // son nombres de nota SIN octava (ej. "C"). Se le quita la octava a
    // notasReales antes de comparar.
    const notasReales = new Set(notasDesdeFrets(frets, "guitar").map(n => n.replace(/-?\d+$/, "")));
    const notasEsperadas = new Set(gen.notas);
    const coincide = notasReales.size === notasEsperadas.size &&
      [...notasReales].every(n => notasEsperadas.has(n));
    if (!coincide) {
      console.error("[EntradaDrop] verificación cruzada FALLÓ", { root, qualRaw, entrada, drop, orden, notasReales: [...notasReales], notasEsperadas: [...notasEsperadas] });
      return null; // nunca se muestra un voicing que no pasó la verificación
    }

    return { frets, notas: gen.notas, gradosArriba: gen.gradosArriba, verificado: true };
  }

  // Cambio 330: Val pidió que cuando exista más de una digitación real
  // verificada para la misma combinación Entrada+Drop+Orden (como pasa
  // con Entrada I + Drop 3 + Primer, que tiene 2 variantes reales
  // distintas — Cambios 328 y 329), la Librería las muestre AMBAS para
  // elegir, en vez de forzar una sola. Esta función arma la lista
  // completa: primero intenta la asignación normal del orden pedido, y
  // si además hay una variante "b" guardada para esa misma clave
  // orden+drop, la agrega como segunda opción. Devuelve un array de
  // { resultado, etiqueta } — nunca vacío si al menos una funciona,
  // vacío si ninguna es válida.
  function obtenerVariantesEntradaDrop(root, qualRaw, entrada, drop, orden) {
    const variantes = [];
    const principal = asignarOrdenEntradaDrop(root, qualRaw, entrada, drop, orden);
    if (principal) variantes.push({ resultado: principal, etiqueta: "Variante A" });

    const gen = notasEntradaDrop(root, qualRaw, entrada, drop);
    // Cambio 334: clave con Entrada incluida (ver ASIGNACION_DIRECTA_POR_DROP).
    const claveB = entrada + "_" + orden + "_" + drop + "b";
    const directaB = gen && ASIGNACION_DIRECTA_POR_DROP[claveB];
    if (directaB) {
      const rootPc = PC[String(root || "").toUpperCase()];
      const cfg = FRETBOARD_CONFIG.guitar;
      const b = calcularConAsignacionDirecta(gen, rootPc, cfg, directaB);
      if (b) variantes.push({ resultado: b, etiqueta: "Variante B" });
    }
    return variantes;
  }
  // Alias retrocompatible: Primer Orden es el default (orden=1, el que
  // corresponde a las fotos ya verificadas contra el ZIP).
  function asignarPrimerOrdenEntradaDrop(root, qualRaw, entrada, drop) {
    return asignarOrdenEntradaDrop(root, qualRaw, entrada, drop, 1);
  }

  // ─── AUTOTEST — los 44 acordes verificados a mano contra el ZIP y
  // las fotos en la sesión del Cambio 301/302. Correr desde la consola
  // del navegador: Studio936EntradaDrop.autotest()
  const AUTOTEST_ENTRADA_DROP = [
    ["A","7",1,3,["A","C#","E","G"],"A"], ["A","",1,3,["A","C#","E"],"A"],
    ["A","dim7",1,3,["A","C","D#","F#"],"A"], ["A","m7",1,3,["A","C","E","G"],"A"],
    ["A","m7b5",1,3,["A","C","D#","G"],"A"], ["D","7",1,3,["D","F#","A","C"],"D"],
    ["D","dim7",1,3,["D","F","G#","B"],"D"], ["D","m7",1,3,["D","F","A","C"],"D"],
    ["D","m7b5",1,3,["D","F","G#","C"],"D"], ["E","",1,3,["E","G#","B"],"E"],
    ["E","dim7",1,3,["E","G","A#","C#"],"E"], ["E","m7b5",1,3,["E","G","A#","D"],"E"],
    ["G","7",1,3,["G","B","D","F"],"G"], ["G","",1,3,["G","B","D"],"G"],
    ["G","dim7",1,3,["G","A#","C#","E"],"G"], ["G","m7",1,3,["G","A#","D","F"],"G"],
    ["G","m7b5",1,3,["G","A#","C#","F"],"G"], ["A","7",1,2,["A","C#","E","G"],"A"],
    ["A","",1,2,["A","C#","E"],"A"], ["A","dim7",1,2,["A","C","D#","F#"],"A"],
    ["A","m7",1,2,["A","C","E","G"],"A"], ["C","7",1,2,["C","E","G","A#"],"C"],
    ["E","7",1,2,["E","G#","B","D"],"E"], ["E","",1,2,["E","G#","B"],"E"],
    ["E","dim7",1,2,["E","G","A#","C#"],"E"], ["C","7",3,3,["C","E","G","A#"],"E"],
    ["C","m7",3,3,["C","D#","G","A#"],"D#"], ["C","maj7",3,3,["C","E","G","B"],"E"],
    ["F","dim7",3,3,["F","G#","B","D"],"G#"], ["F","m7",3,3,["F","G#","C","D#"],"G#"],
    ["F","m7b5",3,3,["F","G#","B","D#"],"G#"], ["F","7",3,2,["F","A","C","D#"],null],
    ["F","",3,2,["F","A","C"],null], ["F","dim7",3,2,["F","G#","B","D"],null],
    ["F","m7",3,2,["F","G#","C","D#"],null], ["F","m7b5",3,2,["F","G#","B","D#"],null],
    ["D","7",3,"2y4",["D","F#","A","C"],"F#"], ["D","m7",3,"2y4",["D","F","A","C"],"F"],
    ["D","m7b5",3,"2y4",["D","F","G#","C"],"F"], ["G","7",3,"2y4",["G","B","D","F"],"B"],
    ["G","dim7",3,"2y4",["G","A#","C#","E"],"A#"], ["G","m7",3,"2y4",["G","A#","D","F"],"A#"],
    ["G","m7b5",3,"2y4",["G","A#","C#","F"],"A#"], ["G","maj7",3,"2y4",["G","B","D","F#"],"B"],
  ];

  function autotestEntradaDrop() {
    let ok = 0, fail = 0;
    AUTOTEST_ENTRADA_DROP.forEach(([root, qualRaw, entrada, drop, esperado, vozArriba]) => {
      const gen = notasEntradaDrop(root, qualRaw, entrada, drop);
      const notas = gen ? gen.notas : [];
      // Comparación por CONJUNTO, no por longitud: Mayor/menor duplican
      // la raíz (usan la octava como 4ª voz) y eso es correcto, no un
      // error — el conjunto de notas distintas sigue siendo el mismo.
      const notasSet = new Set(notas);
      const esperadoSet = new Set(esperado);
      const setOk = gen && notasSet.size === esperadoSet.size &&
        [...esperadoSet].every(n => notasSet.has(n));
      const topOk = !vozArriba || (notas[0] === vozArriba);
      if (setOk && topOk) ok++; else {
        fail++;
        console.warn("[EntradaDrop autotest] FALLA", { root, qualRaw, entrada, drop, notas, esperado, vozArriba });
      }
    });
    console.log(`[EntradaDrop autotest] ${ok} OK / ${fail} FALLA de ${AUTOTEST_ENTRADA_DROP.length}`);
    return { ok, fail, total: AUTOTEST_ENTRADA_DROP.length };
  }

  window.Studio936EntradaDrop = {
    generarEntradaDrop, notasEntradaDrop, asignarPrimerOrdenEntradaDrop, asignarOrdenEntradaDrop,
    notasDesdeFrets, autotest: autotestEntradaDrop,
  };

  // ─── LIBRERÍA JAZZ Y BOSSA — panel aparte, no modifica el editor
  // principal. Genera cualquier raíz/calidad/entrada/drop, la dibuja
  // con miniFret() (el mismo dibujo que ya usa el resto de la app) y
  // muestra las notas reales debajo de cada cuerda — nunca solo
  // números. Por ahora solo ofrece "Primer orden" (cuerdas E-A-D-G);
  // segundo y tercer orden quedan para un Cambio siguiente.
  const ROOTS_LIBRERIA = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
  const CALIDADES_LIBRERIA = [
    { qualRaw: "",     label: "Mayor" },
    { qualRaw: "m",    label: "menor" },
    { qualRaw: "maj7", label: "Mayor 7" },
    { qualRaw: "7",    label: "Dominante 7" },
    { qualRaw: "m7",   label: "menor 7" },
    { qualRaw: "m7b5", label: "m7(b5)" },
    { qualRaw: "dim7", label: "Disminuido 7" },
  ];
  const ENTRADAS_LIBRERIA = [
    { valor: 1, label: "Por I" }, { valor: 3, label: "Por III" },
    { valor: 5, label: "Por V" }, { valor: 7, label: "Por VII" },
  ];
  const DROPS_LIBRERIA = [
    { valor: null, label: "Cerrada" }, { valor: 2, label: "Drop 2" },
    { valor: 3, label: "Drop 3" }, { valor: "2y4", label: "Drop 2 y 4" },
  ];
  const ORDENES_LIBRERIA = [
    { valor: 1, label: "Primer (1-4)" }, { valor: 2, label: "Segundo (2-5)" },
    { valor: 3, label: "Tercer (3-6)" },
  ];
  const TODAS_CALIDAD = "__TODAS__"; // centinela: "" ya significa Mayor

  // Cambio 337: la Librería pasa de "una combinación a la vez" a una
  // LISTA tipo Excel — Val pidió esto explícitamente: "que las liste
  // todas, como en filas, con el nombre, la inversión, las cuerdas
  // usadas en ícono, y el mapa". Entrada/Drop/Orden dejan de ser un
  // único valor obligatorio y pasan a ser filtros de selección múltiple
  // igual que Calidad: vacío = se muestran TODAS las combinaciones
  // posibles; si eliges una o varias, la lista se reduce a esas. Val
  // confirmó que está bien que salgan "repetidas" del mismo acorde en
  // distinto Orden/Entrada/Drop — cada fila ya se distingue por su
  // propia etiqueta de Inversión, así que no hay ambigüedad real.
  function abrirLibreriaJazzBossa(rootInicial, qualRawInicial, onUsarVoicing) {
    const existente = document.querySelector(".s936-libreria-jazz-overlay");
    if (existente) existente.remove();

    let root = ROOTS_LIBRERIA.includes(rootInicial) ? rootInicial : "A";
    let qualFiltro = CALIDADES_LIBRERIA.some(c => c.qualRaw === qualRawInicial) ? qualRawInicial : TODAS_CALIDAD;
    const entradaSel = new Set();
    const dropSel = new Set();
    const ordenSel = new Set();

    // Cambio 338: estilos propios inyectados una sola vez (scrollbar
    // personalizado + transición suave de los pills + cursor de arrastre
    // en el header). Se inyecta una sola vez por sesión de página, no en
    // cada apertura, para no acumular <style> repetidos.
    if (!document.getElementById("s936-libreria-style")) {
      const style = document.createElement("style");
      style.id = "s936-libreria-style";
      style.textContent = `
        .s936-libreria-panel::-webkit-scrollbar{width:9px;}
        .s936-libreria-panel::-webkit-scrollbar-track{background:transparent;}
        .s936-libreria-panel::-webkit-scrollbar-thumb{background:#2a3844;border-radius:6px;}
        .s936-libreria-panel::-webkit-scrollbar-thumb:hover{background:#3a4d5c;}
        .s936-libreria-panel{scrollbar-width:thin;scrollbar-color:#2a3844 transparent;}
        .s936-libreria-pill{transition:background .12s ease,color .12s ease,border-color .12s ease,transform .08s ease;}
        .s936-libreria-pill:hover{border-color:#2dd4bf !important;transform:translateY(-1px);}
        .s936-libreria-header{cursor:move;user-select:none;}
        .s936-libreria-fila:hover{background:#0f151b;}
        .s936-libreria-chip{transition:border-color .12s ease;}
        .s936-libreria-fila:hover .s936-libreria-chip{border-color:#2dd4bf;}
      `;
      document.head.appendChild(style);
    }

    const overlay = document.createElement("div");
    overlay.className = "s936-libreria-jazz-overlay";
    overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;";

    const panel = document.createElement("div");
    panel.className = "s936-libreria-panel";
    panel.style.cssText = "position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#141b22;border:1px solid #22303c;border-radius:12px;padding:20px 14px 20px 20px;width:min(760px,95vw);max-height:88vh;overflow:auto;color:#e6edf3;font-family:inherit;box-shadow:0 20px 60px rgba(0,0,0,.5);";
    overlay.appendChild(panel);

    // Cambio 338: ventana flexible — se puede arrastrar desde el header
    // y soltar en cualquier parte de la pantalla, en vez de quedar fija
    // en el centro. Funciona con mouse y con dedo (pointer events cubre
    // ambos). Se deja un margen de 20px para no perderla fuera de la
    // pantalla.
    const header = document.createElement("div");
    header.className = "s936-libreria-header";
    header.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;padding-bottom:2px;";
    header.innerHTML = '<strong style="color:#2dd4bf;display:flex;align-items:center;gap:8px;"><span style="opacity:.5;font-size:13px;">⠿</span> Librería de acordes — Jazz y Bossa</strong>';
    const btnCerrar = document.createElement("button");
    btnCerrar.textContent = "✕";
    btnCerrar.style.cssText = "background:none;border:none;color:#8b98a5;font-size:16px;cursor:pointer;";
    btnCerrar.onclick = () => overlay.remove();
    header.appendChild(btnCerrar);
    panel.appendChild(header);

    let arrastrando = false, offX = 0, offY = 0;
    header.addEventListener("pointerdown", (e) => {
      if (e.target === btnCerrar) return;
      arrastrando = true;
      const r = panel.getBoundingClientRect();
      offX = e.clientX - r.left;
      offY = e.clientY - r.top;
      panel.style.transform = "none";
      panel.style.left = r.left + "px";
      panel.style.top = r.top + "px";
      header.setPointerCapture(e.pointerId);
    });
    header.addEventListener("pointermove", (e) => {
      if (!arrastrando) return;
      const margen = 20;
      const maxX = window.innerWidth - margen;
      const maxY = window.innerHeight - margen;
      let x = e.clientX - offX;
      let y = e.clientY - offY;
      x = Math.min(Math.max(x, -panel.offsetWidth + margen), maxX);
      y = Math.min(Math.max(y, 0), maxY);
      panel.style.left = x + "px";
      panel.style.top = y + "px";
    });
    header.addEventListener("pointerup", () => { arrastrando = false; });
    header.addEventListener("pointercancel", () => { arrastrando = false; });

    const fila = (label) => {
      const row = document.createElement("div");
      row.style.cssText = "margin-bottom:10px;";
      const lab = document.createElement("div");
      lab.textContent = label;
      lab.style.cssText = "font-size:11px;color:#8b98a5;text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px;";
      row.appendChild(lab);
      panel.appendChild(row);
      return row;
    };

    const rowRootQual = fila("Raíz y calidad");
    const selRoot = document.createElement("select");
    ROOTS_LIBRERIA.forEach(r => selRoot.add(new Option(r, r)));
    selRoot.value = root;
    const selQual = document.createElement("select");
    selQual.add(new Option("Todas las calidades", TODAS_CALIDAD));
    CALIDADES_LIBRERIA.forEach(c => selQual.add(new Option(c.label, c.qualRaw)));
    selQual.value = qualFiltro;
    selRoot.style.marginRight = "8px";
    rowRootQual.append(selRoot, selQual);

    // Cambio 338: cada grupo de filtro (Entrada/Drop/Orden) ahora vive
    // dentro de su propia tarjeta con fondo y borde suave, en vez de
    // texto+pills sueltos directamente sobre el fondo del panel — más
    // fácil de escanear como grupos separados.
    const grupoFiltros = document.createElement("div");
    grupoFiltros.style.cssText = "display:flex;flex-direction:column;gap:10px;background:#0f151b;border:1px solid #1c2731;border-radius:10px;padding:12px 14px;margin-bottom:14px;";
    panel.appendChild(grupoFiltros);
    const filaEnGrupo = (label) => {
      const row = document.createElement("div");
      const lab = document.createElement("div");
      lab.textContent = label;
      lab.style.cssText = "font-size:11px;color:#8b98a5;text-transform:uppercase;letter-spacing:.04em;margin-bottom:5px;";
      row.appendChild(lab);
      grupoFiltros.appendChild(row);
      return row;
    };
    const rowEntrada = filaEnGrupo("Entrada (voz arriba) — sin elegir = todas");
    const rowDrop = filaEnGrupo("Drop (voz(es) abajo) — sin elegir = todas");
    const rowOrden = filaEnGrupo("Orden (qué 4 cuerdas) — sin elegir = todas");

    // Cambio 338: la columna del mini-mapa pasa de "auto" (que dejaba
    // que el diapasón se apretujara casi a cero de ancho, cortándolo) a
    // un ancho fijo de 120px — ahora el mapa se ve completo en vez de
    // solo un borde. Se guarda como constante para usarla igual en la
    // cabecera y en cada fila.
    const GRID_COLS = "1fr 2fr 120px";

    const cabecera = document.createElement("div");
    cabecera.style.cssText = `display:grid;grid-template-columns:${GRID_COLS};gap:8px;font-size:11px;color:#8b98a5;padding:10px 8px 6px;border-bottom:1px solid #22303c;text-transform:uppercase;letter-spacing:.04em;`;
    cabecera.innerHTML = "<span>Acorde</span><span>Inversión (cuerdas usadas)</span><span>Mapa</span>";
    panel.appendChild(cabecera);

    const filas = document.createElement("div");
    panel.appendChild(filas);

    const vacio = document.createElement("div");
    vacio.style.cssText = "display:none;text-align:center;color:#8b98a5;font-size:13px;padding:24px 0;";
    vacio.textContent = "Ninguna digitación posible con esta combinación todavía.";
    panel.appendChild(vacio);

    const footer = document.createElement("div");
    footer.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-top:14px;";
    const btnAutotest = document.createElement("button");
    btnAutotest.textContent = "Correr autotest (44 acordes)";
    btnAutotest.style.cssText = "background:#1c2731;color:#e0b84a;border:1px solid #e0b84a;border-radius:8px;padding:6px 10px;font-size:12px;cursor:pointer;";
    const autotestOut = document.createElement("span");
    autotestOut.style.cssText = "font-size:12px;color:#8b98a5;margin-left:10px;";
    btnAutotest.onclick = () => {
      const r = autotestEntradaDrop();
      autotestOut.textContent = `${r.ok} OK / ${r.fail} FALLA de ${r.total}`;
      autotestOut.style.color = r.fail === 0 ? "#2dd4bf" : "#e05a5a";
    };
    footer.append(btnAutotest, autotestOut);
    panel.appendChild(footer);

    function pillRowMulti(container, opciones, seleccionados) {
      container.querySelectorAll(".s936-libreria-pill").forEach(el => el.remove());
      opciones.forEach(op => {
        const b = document.createElement("button");
        b.className = "s936-libreria-pill";
        b.textContent = op.label;
        const sel = seleccionados.has(op.valor);
        b.style.cssText = "margin:0 6px 6px 0;padding:5px 11px;border-radius:14px;font-size:12px;cursor:pointer;" +
          (sel ? "background:#2dd4bf;color:#00201c;border:1px solid #2dd4bf;font-weight:600;" : "background:#141b22;color:#8b98a5;border:1px solid #22303c;");
        b.onclick = () => {
          seleccionados.has(op.valor) ? seleccionados.delete(op.valor) : seleccionados.add(op.valor);
          actualizar();
        };
        container.appendChild(b);
      });
    }

    function actualizar() {
      pillRowMulti(rowEntrada, ENTRADAS_LIBRERIA, entradaSel);
      pillRowMulti(rowDrop, DROPS_LIBRERIA, dropSel);
      pillRowMulti(rowOrden, ORDENES_LIBRERIA, ordenSel);

      const calidades = qualFiltro === TODAS_CALIDAD ? CALIDADES_LIBRERIA : CALIDADES_LIBRERIA.filter(c => c.qualRaw === qualFiltro);
      const entradas = entradaSel.size ? ENTRADAS_LIBRERIA.filter(e => entradaSel.has(e.valor)) : ENTRADAS_LIBRERIA;
      const drops = dropSel.size ? DROPS_LIBRERIA.filter(d => dropSel.has(d.valor)) : DROPS_LIBRERIA;
      const ordenes = ordenSel.size ? ORDENES_LIBRERIA.filter(o => ordenSel.has(o.valor)) : ORDENES_LIBRERIA;

      filas.innerHTML = "";
      let total = 0;

      calidades.forEach(cal => {
        entradas.forEach(ent => {
          drops.forEach(dr => {
            ordenes.forEach(ord => {
              // Cambio 330: puede haber más de una variante real verificada
              // para la misma combinación (ej. Entrada I+Drop3 tiene A y B) —
              // se listan todas, cada una como su propia fila.
              const variantes = obtenerVariantesEntradaDrop(root, cal.qualRaw, ent.valor, dr.valor, ord.valor);
              variantes.forEach(({ resultado, etiqueta }) => {
                total++;
                const fila2 = document.createElement("div");
                fila2.className = "s936-libreria-fila";
                fila2.style.cssText = `display:grid;grid-template-columns:${GRID_COLS};gap:8px;align-items:center;padding:8px;border-bottom:1px solid #1c2731;cursor:pointer;`;

                // Cambio 338: la celda de acorde pasa de texto suelto a una
                // "chip" con borde — raíz+calidad grande arriba, y si la
                // combinación tiene más de una variante real, la etiqueta
                // (Variante A/B) chiquita debajo, en vez de todo en una
                // sola línea plana.
                const nombreCol = document.createElement("div");
                nombreCol.className = "s936-libreria-chip";
                // Cambio 339: caja del nombre con más presencia — fondo
                // con tinte teal (en vez de gris casi invisible), borde
                // más marcado y el nombre del acorde bien grande. Se usa
                // background con !important como blindaje: si algo más en
                // la hoja de estilos llegara a chocar con esta clase, el
                // fondo oscuro con acento no se pierde.
                nombreCol.style.cssText = "display:inline-flex;flex-direction:column;align-items:flex-start;gap:2px;background:linear-gradient(135deg,rgba(45,212,191,.16),rgba(15,21,27,.9))!important;border:1px solid rgba(45,212,191,.45)!important;border-radius:9px;padding:6px 12px;";
                const nombreTxt = document.createElement("span");
                nombreTxt.style.cssText = "font-weight:800;font-size:16px;letter-spacing:.01em;color:#eafff9!important;";
                nombreTxt.textContent = root + cal.qualRaw; // qualRaw ya es el sufijo correcto (ej. "m7", "maj7", "")
                nombreCol.appendChild(nombreTxt);
                if (etiqueta && etiqueta !== "Variante A") {
                  const varTxt = document.createElement("span");
                  varTxt.style.cssText = "font-size:10px;color:#2dd4bf;letter-spacing:.03em;font-weight:600;";
                  varTxt.textContent = etiqueta;
                  nombreCol.appendChild(varTxt);
                }

                const invCol = document.createElement("span");
                invCol.style.cssText = "font-size:12px;color:#8b98a5;display:flex;align-items:center;gap:8px;";
                const iconoWrap = document.createElement("span");
                iconoWrap.style.cssText = "color:#8b98a5;flex-shrink:0;display:flex;";
                // resultado.frets viene en orden E4→E2 (igual que
                // FRETBOARD_CONFIG.guitar / CUERDAS_POR_ORDEN), pero
                // iconoCuerdasFamilia espera grave→agudo (E2→E4), el mismo
                // orden que ya usan los botones Jazz (Mi)/(La)/(Re) — hay
                // que voltear el arreglo, si no las cuerdas salen al revés.
                iconoWrap.innerHTML = iconoCuerdasFamilia([...resultado.frets].reverse().map(f => f !== "X"));
                const textoSpan = document.createElement("span");
                textoSpan.textContent = `${ent.label} · ${dr.label} · ${ord.label}`;
                invCol.append(iconoWrap, textoSpan);

                // Cambio 339: la causa REAL de que el mini-mapa se viera
                // cortado no era (solo) el ancho de la columna del grid
                // (eso ya se arregló en el Cambio 338) — era que el nodo
                // que devuelve miniFret() (clase .s936-ch-fret-outer, un
                // flex en columna) no tiene ancho propio definido en su
                // CSS. Dentro de un contenedor flex (mapaCol), un hijo sin
                // ancho ni flex-grow se encoge a su contenido mínimo, así
                // que aunque mapaCol SÍ tuviera 120px reales, el diapasón
                // de adentro (que es width:100% DE SU PROPIO PADRE, no de
                // mapaCol) igual se comprimía. Ahora se fuerza el ancho
                // del nodo devuelto directamente, apenas se crea.
                const mapaCol = document.createElement("div");
                mapaCol.style.cssText = "width:100%;display:flex;align-items:center;";
                const mapaEl = miniFret({ frets: resultado.frets });
                mapaEl.style.width = "100%";
                mapaCol.appendChild(mapaEl);

                fila2.append(nombreCol, invCol, mapaCol);

                // Cambio 317 (conservado): aplicar la digitación directo al
                // editor principal con un clic, sin copiar nada a mano.
                if (typeof onUsarVoicing === "function") {
                  fila2.onclick = () => {
                    onUsarVoicing({ root, qualRaw: cal.qualRaw, frets: resultado.frets });
                    overlay.remove();
                  };
                }
                filas.appendChild(fila2);
              });
            });
          });
        });
      });

      vacio.style.display = total ? "none" : "block";
    }

    selRoot.onchange = () => { root = selRoot.value; actualizar(); };
    selQual.onchange = () => { qualFiltro = selQual.value; actualizar(); };

    document.body.appendChild(overlay);
    actualizar();
  }

  window.abrirLibreriaJazzBossa = abrirLibreriaJazzBossa;

  // Cambio 298: FAMILIA "NATURAL" — acordes abiertos de primera posición
  // (los que se aprenden al principio), verificados con una tablatura de
  // Val (archivo .txt) para Re, cruzando cada forma contra los acordes
  // abiertos reales y conocidos: D-X-X-0-2-3-2, Dmaj7-X-X-0-2-2-2,
  // D7-X-X-0-2-1-2, Dm-X-X-0-2-3-1, Dm7-X-X-0-2-1-1, Dm7b5-X-X-0-1-1-1,
  // Ddim7-X-X-0-1-0-1 — las 7 coinciden exactas con las formas estándar
  // de cualquier método de guitarra. A diferencia de las otras 3
  // familias, esta NO se desliza con una fórmula de semitonos — cada
  // nota tiene su propia forma fija (por eso es un catálogo por nota,
  // no una plantilla con ancla). Si una nota no está capturada todavía,
  // simplemente no hay forma "Natural" para ella.
  const NATURAL_SHAPES = {
    D: {
      "":     ["X", "X", 0, 2, 3, 2],
      "maj7": ["X", "X", 0, 2, 2, 2],
      "7":    ["X", "X", 0, 2, 1, 2],
      "m":    ["X", "X", 0, 2, 3, 1],
      "m7":   ["X", "X", 0, 2, 1, 1],
      "m7b5": ["X", "X", 0, 1, 1, 1],
      "dim7": ["X", "X", 0, 1, 0, 1],
    },
    // Cambio 299: Mi y La, verificados con dos tablaturas de Val
    // (mi.txt, LA.txt). Varias formas coinciden exactas con lo que ya
    // teníamos calculado en las otras familias (Mayor/Menor/Dom7/m7/Maj7
    // de Mi = misma cejilla completa en offset 0; las 7 de La = mismas
    // que "Base La" en offset 0) — buena señal cruzada de consistencia.
    // Lo nuevo real: Mi m7b5 y Mi Dim7 SÍ tienen forma natural jugable
    // (a diferencia de la cejilla, que en Mi da vacío por el traste
    // negativo) — verificadas nota por nota: Em7b5 = E-Bb-D-G-D exacto,
    // Edim7 = E-Bb-E-G-Db-E exacto.
    E: {
      "":     [0, 2, 2, 1, 0, 0],
      "maj7": [0, 2, 1, 1, 0, 0],
      "7":    [0, 2, 0, 1, 0, 0],
      "m":    [0, 2, 2, 0, 0, 0],
      "m7":   [0, 2, 0, 0, 0, 0],
      "m7b5": [0, 1, 0, 0, 3, "X"],
      "dim7": [0, 1, 2, 0, 2, 0],
    },
    A: {
      "":     ["X", 0, 2, 2, 2, 0],
      "maj7": ["X", 0, 2, 1, 2, 0],
      "7":    ["X", 0, 2, 0, 2, 0],
      "m":    ["X", 0, 2, 2, 1, 0],
      "m7":   ["X", 0, 2, 0, 1, 0],
      "m7b5": ["X", 0, 1, 0, 1, "X"],
      "dim7": ["X", 0, 1, 2, 1, 2],
    },
    // Cambio 300: Do, Fa, Sol y Si — verificados con cuatro tablaturas de
    // Val (DO_fundamental.txt, FA.txt, SOl.txt, SI.txt), nota por nota
    // contra la teoría real. Coinciden con las formas abiertas/barré
    // estándar de cualquier método (X32010, 320003, X24442, etc). Con
    // esto la familia Natural queda completa en las 7 notas naturales.
    C: {
      "":     ["X", 3, 2, 0, 1, 0],
      "maj7": ["X", 3, 2, 0, 0, 0],
      "7":    ["X", 3, 2, 3, 1, 0],
      "m":    ["X", 3, 1, 0, 1, "X"],
      "m7":   ["X", 3, 1, 3, 1, "X"],
      "m7b5": ["X", 3, 4, 3, 4, "X"],
      "dim7": ["X", 3, 4, 2, 4, "X"],
    },
    F: {
      "":     [1, 3, 3, 2, 1, 1],
      "maj7": [1, 3, 3, 2, 1, 0],
      "7":    [1, 3, 1, 2, 1, 1],
      "m":    [1, 3, 3, 1, 1, 1],
      "m7":   [1, 1, 1, 1, 1, 1],
      "m7b5": [1, "X", 1, 1, 0, "X"],
      "dim7": [1, "X", 0, 1, 0, "X"],
    },
    G: {
      "":     [3, 2, 0, 0, 0, 3],
      "maj7": [3, 2, 0, 0, 0, 2],
      "7":    [3, 2, 0, 0, 0, 1],
      "m":    [3, 1, 0, 0, 3, 3],
      "m7":   [3, 1, 0, 0, 3, 1],
      "m7b5": [3, 1, "X", 0, 2, 1],
      "dim7": [3, 1, 2, 0, 2, "X"],
    },
    B: {
      "":     ["X", 2, 4, 4, 4, 2],
      "maj7": ["X", 2, 4, 3, 4, 2],
      "7":    ["X", 2, 1, 2, 0, 2],
      "m":    ["X", 2, 4, 4, 3, 2],
      "m7":   ["X", 2, 0, 2, 0, 2],
      "m7b5": ["X", 2, 3, 2, 3, "X"],
      "dim7": ["X", 2, 3, 1, 3, "X"],
    },
  };

  function generarDigitacionNatural(root, qualRaw) {
    const tabla = NATURAL_SHAPES[String(root || "").toUpperCase()];
    const template = tabla ? tabla[qualRaw] : null;
    if (!template) return null;
    return { frets: [...template] }; // orden E2→E4, fijo, sin desplazar
  }

  function generarDigitacion(root, qualRaw, familia) {
    const fam = FAMILIAS_CEJILLA[familia] || FAMILIAS_CEJILLA.completa;
    const template = fam.templates[qualRaw];
    if (!template || !root) return null;
    const rootPc = PC[String(root).toUpperCase().replace("b", "B")];
    const anclaPc = PC[fam.ancla];
    if (rootPc === undefined || anclaPc === undefined) return null;
    const semitonosDesdeAncla = ((rootPc - anclaPc) + 12) % 12;
    const frets = template.map(f => (f === "X" ? "X" : f + semitonosDesdeAncla));
    const numericos = frets.filter(f => f !== "X" && Number.isFinite(f));
    // Cambio 286: además del máximo, ahora se valida un mínimo. Dim7 y
    // m7b5 piden un traste negativo justo en la nota Mi (la plantilla no
    // "cabe" ahí — confirmado por Val) — en vez de dibujar un traste
    // imposible, simplemente no se ofrece cejilla para ese caso puntual.
    if (numericos.length && Math.max(...numericos) > MAX_TRASTE_CEJILLA_RAZONABLE) return null;
    if (numericos.length && Math.min(...numericos) < 0) return null;
    return { frets }; // orden E2→E4, sin invertir (ver nota arriba)
  }

  // Cambio 308: Val pidió un ícono junto a cada botón de familia Jazz-
  // Bossa mostrando qué cuerdas usa (en vez de solo el nombre). Dibuja 6
  // líneas verticales (Mi-La-Re-Sol-Si-Mi, grave→agudo, igual que un
  // diagrama de acorde de tablatura), resaltando en teal las que suenan
  // en esa familia y dejando en gris tenue las mudas. "usadas" es un
  // array de 6 booleans en ese mismo orden (grave→agudo).
  // Cambio 308/309: Val pidió el ícono horizontal (como el mástil real
  // de la guitarra visto desde arriba, cuerdas corriendo izq→der) en vez
  // de vertical, y que las 6 líneas se vean claramente — no solo las 4
  // que suenan. "usadas" es un array de 6 booleans en orden grave→agudo
  // (Mi-La-Re-Sol-Si-Mi), de arriba hacia abajo en el dibujo.
  function iconoCuerdasFamilia(usadas) {
    const w = 44, h = 34, n = 6;
    // Cambio 341: se agrega margen vertical (padY) — antes la primera y
    // última línea tocaban el borde exacto del cuadro (y=0 y y=34), lo
    // que hacía que este ícono se viera pegado arriba/abajo comparado con
    // el de Librería (que sí tenía margen desde el principio). Ahora las
    // 6 cuerdas quedan centradas dentro del mismo marco que usan todos
    // los íconos del menú de familia.
    const padY = 3;
    const gap = (h - padY * 2) / (n - 1);
    let bars = "";
    for (let i = 0; i < n; i++) {
      const y = padY + i * gap;
      const on = !!usadas[i];
      bars += `<line x1="1" y1="${y}" x2="${w - 1}" y2="${y}" stroke="${on ? '#00ffcc' : 'rgba(255,255,255,.4)'}" stroke-width="${on ? 2.6 : 1.6}" stroke-linecap="round"/>`;
      if (on) bars += `<circle cx="${w / 2}" cy="${y}" r="2.8" fill="#00ffcc"/>`;
    }
    return `<svg class="s936-picker-family-icon" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${bars}</svg>`;
  }

  // Cambio 282: extrae raíz + calidad "cruda" (ej. "maj7", "m", "7") de un
  // nombre de acorde completo — se usa tanto para decidir si el toggle de
  // familia debe mostrarse como para recalcular con la familia elegida.
  function raizYCalidadCruda(chordName) {
    if (!chordName) return { root: null, qualRaw: "" };
    const rootMatch = String(chordName).match(/^([A-G][b#]?)/i);
    const root = rootMatch ? rootMatch[1].toUpperCase() : null;
    let baseName = String(chordName).trim();
    if (baseName.includes('/')) baseName = baseName.split('/')[0];
    const baseMatch = baseName.match(/^([A-G][b#]?)(.*)$/i);
    const qualRaw = baseMatch ? baseMatch[2] : "";
    return { root, qualRaw };
  }

  // Cambio 282: variante de calcFretVoicing() que permite pedir una
  // familia explícita (desde el selector del editor): "shell" (Mi, 4
  // cuerdas jazz/bossa), "la" (ancla en La, 4 cuerdas centrales, desde el
  // Cambio 291), "re" (ancla en Re, 4 cuerdas agudas, Cambio 301,
  // recuperado), o "natural" (acordes abiertos de primera posición, sin
  // desplazamiento, desde el Cambio 298). Si la calidad pedida todavía no
  // tiene versión capturada en esa familia, cae al cálculo normal
  // (calcFretVoicing, familia completa + catálogo) para no dejar vacío.
  // calcFretVoicing() en sí NO se toca — sigue devolviendo siempre la
  // familia completa por default, para no afectar el resto del sistema
  // (Chart automático, karaoke, detección, etc.) que no conoce familias.
  function calcFretVoicingConFamilia(chordName, inst, familia) {
    const familiasConFormula = familia === "shell" || familia === "la" || familia === "re";
    if (inst !== "guitar" || (!familiasConFormula && familia !== "natural")) {
      return calcFretVoicing(chordName, inst);
    }
    const { root, qualRaw } = raizYCalidadCruda(chordName);
    const generado = root
      ? (familia === "natural" ? generarDigitacionNatural(root, qualRaw) : generarDigitacion(root, qualRaw, familia))
      : null;
    if (generado) return { frets: [...generado.frets].reverse() };
    return calcFretVoicing(chordName, inst);
  }

  function calcFretVoicing(chordName, inst) {
    if (!chordName) return null;
    
    const rootMatch = chordName.match(/^([A-G][b#]?)/i);
    const root = rootMatch ? rootMatch[1].toUpperCase() : null;
    
    let cleanName = String(chordName).toUpperCase().trim().replace(/\s+/g, "");
    if (cleanName.includes('/')) {
      cleanName = cleanName.split('/')[0];
    }
    
    // Cambio 290: se QUITA "root" de esta lista. Estaba como último
    // intento de búsqueda en el catálogo, y eso significaba que cualquier
    // calidad que el algoritmo no cubriera Y que no estuviera guardada
    // exacta en el catálogo (ej. Em7b5 en Mi, donde el algoritmo
    // correctamente no ofrece nada) terminaba encontrando GUITAR_SHAPES
    // del puro nombre de la raíz (ej. "E" = Mi Mayor simple) y lo
    // devolvía como si fuera válido — sustituyendo en silencio la calidad
    // pedida por Mayor. Val lo detectó pidiendo Em7b5 y viendo aparecer
    // la forma de Mi Mayor en el mapa. La sustitución "mayor simple"
    // sigue existiendo más abajo (Cambio 277), pero ahí SÍ está protegida
    // correctamente: solo se activa cuando de verdad se pidió la nota
    // sola, sin ninguna calidad (cleanName === root).
    // Cambio 313: se QUITA la variante que borraba todos los números del
    // nombre (cleanName.replace(/[0-9]/g,'')). Causaba sustitución
    // silenciosa idéntica en espíritu al bug ya corregido en Cambio 290:
    // "F9" se convertía en "F" y encontraba el Fa Mayor simple en el
    // catálogo (GUITAR_SHAPES/UKU_SHAPES), mostrando ese acorde como si
    // fuera válido para F9 — sin avisar que la calidad pedida no existía.
    // Val lo detectó en ukulele (F9/F11/F13/F6/Fm9/Fm6 mostraban F o Fm
    // simple, sin cambiar el mapa). Sin esta variante, esas calidades
    // simplemente no encuentran nada en el catálogo — que es lo correcto
    // cuando de verdad no están capturadas, en vez de mentir.
    const searchVariants = [
      cleanName,
      cleanName.replace(/MAJOR/g, 'MAJ7').replace(/MAJ/g, 'MAJ7'),
      cleanName.replace(/MINOR/g, 'm').replace(/MIN/g, 'm'),
    ];
    
    if (inst === "guitar") {
      let shape = null;

      // Cambio 280: DECISIÓN EXPLÍCITA DE VAL — para las 4 calidades que
      // ya cubre el algoritmo de cejillas movibles (Mayor, Menor, Dom7,
      // m7), el algoritmo manda SIEMPRE, para las 12 notas, incluso las
      // que ya tenían una forma abierta guardada a mano en el catálogo
      // viejo (Mi, La, Re, Sol, Do...). En el Cambio 279 el algoritmo
      // solo tapaba huecos y el catálogo viejo ganaba en las notas que ya
      // tenía guardadas — eso daba resultados inconsistentes (ej. Sol#
      // mostraba una forma vieja distinta a la cejilla acordada, en vez
      // de la misma plantilla corrida como en las demás notas). Val
      // prefirió consistencia total en las 12 notas por encima de
      // conservar las formas abiertas conocidas para estas 4 calidades.
      let baseName = String(chordName).trim();
      if (baseName.includes('/')) baseName = baseName.split('/')[0];
      const baseMatch = baseName.match(/^([A-G][b#]?)(.*)$/i);
      const qualRaw = baseMatch ? baseMatch[2] : "";
      if (root && Object.prototype.hasOwnProperty.call(BARRE_TEMPLATES_MI, qualRaw)) {
        const generado = generarDigitacion(root, qualRaw);
        if (generado) shape = generado.frets;
      }

      // Para cualquier otra calidad que el algoritmo todavía no cubre
      // (Maj7, m7b5, Dim, Dim7, Aug, Sus2, Sus4, 9, m9, Maj9, 11, 13,
      // add9, 6, m6...) se sigue usando el catálogo fijo a mano, igual
      // que siempre — nada de esto cambió.
      if (!shape) {
        for (const variant of searchVariants) {
          shape = GUITAR_SHAPES[variant];
          if (shape) break;
        }
      }
      // Cambio 277: se quitan las heurísticas de respaldo que buscaban
      // 'm'/'M' dentro de cleanName para adivinar mayor/menor/séptima —
      // como cleanName ya está en MAYÚSCULAS (línea de arriba), buscar la
      // 'm' minúscula de "menor" nunca podía encontrar nada (comparación
      // rota desde el principio), y buscar 'M' mayúscula sí encontraba
      // coincidencias falsas (ej. "Fm" → "FM" en mayúsculas, contiene
      // "M", así que terminaba sacando "Fmaj7" para lo que en realidad
      // era un Fm — un acorde totalmente distinto al pedido).
      if (!shape && root) {
        // Solo se usa el catálogo de respaldo (una forma mayor simple
        // por nota) cuando de verdad se pidió mayor simple — es decir,
        // el nombre completo es solo la nota raíz, sin ninguna calidad
        // agregada (ni "m", ni "7", ni "9", ni nada). Con el Cambio 280
        // esto ya casi nunca se activa para mayor simple (el algoritmo lo
        // resuelve antes), queda solo como red de seguridad. Para
        // cualquier otra calidad que no esté en GUITAR_SHAPES, se
        // devuelve null en vez de sustituir en silencio por la forma
        // equivocada — es mejor no dibujar nada a dibujar el acorde
        // incorrecto sin avisar.
        const isPlainMajorRequest = cleanName === root;
        if (isPlainMajorRequest) {
          const defaultShapes = {
            'C': [null,3,2,0,1,0], 'C#': [null,4,3,1,2,1], 'Db': [null,4,3,1,2,1],
            'D': [null,null,0,2,3,2], 'D#': [null,null,1,3,4,3], 'Eb': [null,null,1,3,4,3],
            'E': [0,2,2,1,0,0], 'F': [1,3,3,2,1,1], 'F#': [2,4,4,3,2,2], 'Gb': [2,4,4,3,2,2],
            'G': [3,2,0,0,0,3], 'G#': [4,3,1,1,1,4], 'Ab': [4,3,1,1,1,4],
            'A': [null,0,2,2,2,0], 'A#': [null,1,3,3,3,1], 'Bb': [null,1,3,3,3,1],
            'B': [null,2,4,4,4,2]
          };
          shape = defaultShapes[root];
        }
      }
      // Cambio 271: GUITAR_SHAPES y defaultShapes están escritas en el
      // orden estándar de tablatura (Mi grave → Mi aguda), pero el resto
      // del sistema (cfg.strings, cfg.open, miniFret, el editor grande)
      // espera el orden contrario (Mi aguda → Mi grave). Sin este
      // .reverse(), cada nota calculada automáticamente caía en la
      // cuerda equivocada — por eso un Sol mayor podía sonar/detectarse
      // como otro acorde. Esto NO afecta digitaciones que ya guardaste a
      // mano (esas se guardan directamente en el orden correcto desde el
      // editor grande) — solo corrige el cálculo automático de respaldo.
      if (shape) return { frets: [...shape].reverse() };
      // Lo que no está en el catálogo se calcula y se verifica nota por nota (js/mapas-acordes.js).
      const found = window.Studio936Mapas?.find(String(chordName).replace(/\s+/g, ""), inst)[0];
      return found ? { frets: found.frets } : null;
    }

    if (inst === "ukulele") {
      let shape = null;
      for (const variant of searchVariants) {
        shape = UKU_SHAPES[variant];
        if (shape) break;
      }
      // Cambio 313: este respaldo también sustituía en silencio — antes
      // se activaba para CUALQUIER calidad no encontrada (F9, F13, Fm6...
      // todas caían aquí y mostraban el Fa Mayor simple, sin avisar).
      // Ahora, mismo criterio que ya protege esto en guitarra (Cambio
      // 277): solo se usa el acorde Mayor simple cuando de verdad se
      // pidió la nota sola, sin ninguna calidad (cleanName === root) —
      // para cualquier calidad real que no esté en UKU_SHAPES, no se
      // devuelve nada en vez de mentir.
      if (!shape && root && cleanName === root) {
        const defaultShapes = {
          'C': [0,0,0,3], 'D': [2,2,2,0], 'E': [4,4,4,2], 'F': [2,0,1,0],
          'G': [0,2,3,2], 'A': [2,1,0,0], 'B': [4,3,2,2]
        };
        shape = defaultShapes[root];
      }
      // UKU_SHAPES está de Sol a La; el Chart los espera de La a Sol (igual que la guitarra, Cambio 271).
      if (shape) return { frets: [...shape].reverse() };
      const found = window.Studio936Mapas?.find(String(chordName).replace(/\s+/g, ""), inst)[0];
      return found ? { frets: found.frets } : null;
    }
    
    if (inst === "bass") {
      const shape = bassShape(chordName);
      return shape ? { frets: shape } : null;
    }
    return null;
  }

  // ─── FIGURAS ──────────────────────────────────────────────────────────────
  function noteSVG(type) {
    const H = "#e8e8e8";
    if (type === "whole")
      return `<svg width="12" height="16" viewBox="0 0 12 16"><ellipse cx="6" cy="12" rx="5" ry="3" fill="none" stroke="${H}" stroke-width="1.4"/></svg>`;
    if (type === "half")
      return `<svg width="10" height="16" viewBox="0 0 10 16"><ellipse cx="5" cy="12" rx="4" ry="2.5" fill="none" stroke="${H}" stroke-width="1.3"/><line x1="8.8" y1="12" x2="8.8" y2="1.5" stroke="${H}" stroke-width="1.3"/></svg>`;
    if (type === "quarter")
      return `<svg width="10" height="16" viewBox="0 0 10 16"><ellipse cx="5" cy="12" rx="4" ry="2.5" fill="${H}" stroke="${H}" stroke-width="1"/><line x1="8.8" y1="12" x2="8.8" y2="1.5" stroke="${H}" stroke-width="1.3"/></svg>`;
    return "";
  }

  function rhythmFig(totalBars) {
    if (totalBars >= 4) return "whole";
    if (totalBars === 3) return "half";
    if (totalBars === 2) return "half";
    return "quarter";
  }

  // ─── MINI PIANO ──────────────────────────────────────────────────────────
  const WK = [0,2,4,5,7,9,11];
  const BK = [1,3,6,8,10];
  const BK_POS = { 1:1/7, 3:2/7, 6:4/7, 8:5/7, 10:6/7 };

  function miniPiano(voicingPiano, chordName) {
    const wrap = document.createElement("div");
    wrap.className = "s936-ch-piano-mini";

    let hitPcs;
    if (Array.isArray(voicingPiano?.midis) && voicingPiano.midis.length > 0) {
      hitPcs = new Set(voicingPiano.midis.map(m => ((m % 12) + 12) % 12));
    } else if (chordName) {
      hitPcs = chordPitchClasses(chordName);
    } else {
      hitPcs = new Set();
    }

    const wkW = 100 / 7;

    WK.forEach((pc, i) => {
      const k = document.createElement("div");
      k.className = "s936-ch-pw white-k" + (hitPcs.has(pc) ? " hit-k" : "");
      k.style.cssText = `left:${i * wkW}%;width:${wkW}%`;
      wrap.appendChild(k);
    });

    BK.forEach(pc => {
      const center = BK_POS[pc] * 100;
      const bkW = wkW * 0.6;
      const k = document.createElement("div");
      k.className = "s936-ch-pw black-k" + (hitPcs.has(pc) ? " hit-k" : "");
      k.style.cssText = `left:${center - bkW / 2}%;width:${bkW}%`;
      wrap.appendChild(k);
    });

    return wrap;
  }

  // ─── MINI FRETBOARD ──────────────────────────────────────────────────────
  function miniFret(voicingFret, opts) {
    // Cambio 275: la etiqueta de traste vive en un contenedor APARTE,
    // fuera de la caja del diapasón (que tiene overflow:hidden y por eso
    // cualquier cosa "afuera" de ella se recorta). Antes la etiqueta
    // estaba pegada al borde interior — parecía "afuera" pero seguía
    // dentro de la caja recortada. Ahora es literalmente un renglón
    // aparte, encima.
    const outer = document.createElement("div");
    outer.className = "s936-ch-fret-outer";

    const wrap = document.createElement("div");
    wrap.className = "s936-ch-fret-mini";

    if (!voicingFret || !Array.isArray(voicingFret.frets) || !voicingFret.frets.length) {
      outer.appendChild(wrap);
      return outer;
    }

    // Cambio 265: se quita el .reverse() — causaba que el orden de
    // cuerdas del mini-diapasón quedara AL CONTRARIO del panel grande de
    // edición (que no tiene ese reverse). Ahora ambos usan el mismo
    // orden de cuerdas, de arriba a abajo, sin diferencia entre ellos.
    // Cambio 272: se reintroduce el volteo vertical — el panel grande
    // (Cambio 272, arriba) ahora muestra Mi grave arriba/Mi aguda abajo;
    // este mini debe coincidir con ese mismo orden, no con el que tenía
    // antes de esa corrección.
    const frets = [...voicingFret.frets].reverse();
    const strings = frets.length;
    const capo = Number(voicingFret.capo) || 0;

    const numeric = frets.filter(f => f !== null && String(f).toUpperCase() !== "X" && Number(f) >= 0).map(Number);
    const minF = numeric.length ? Math.min(...numeric.filter(n => n > 0)) : 0;
    const maxF = numeric.length ? Math.max(...numeric) : 4;
    // Cambio 274: mismo criterio que el panel grande — solo desplazar la
    // ventana si el acorde no cabe en la vista por defecto (4 trastes),
    // no apenas la nota más baja sea mayor a 1.
    const start = capo > 0 ? capo : (maxF > 4 ? minF - 1 : 0);
    // Cambio 399: opts.minSpan permite forzar MÁS trastes de los
    // estrictamente necesarios para el acorde — Val pidió esto para
    // Vista Continua: cuando el compás es ancho (320px, un solo acorde),
    // mostrar solo 4-5 trastes los estira demasiado (se ve "separado",
    // poco natural). Con más trastes de los necesarios en ese mismo
    // ancho, cada traste queda más angosto — el acorde se ve más
    // compacto/unido, más parecido a como se ve una guitarra real. El
    // editor principal y Vista Bloques NO pasan este parámetro, así que
    // siguen exactamente igual que siempre (span mínimo real, 4).
    const span = Math.max(opts?.minSpan || 4, maxF - start + 1);
    // Cambio 403: opts.headstockPct permite achicar la franja del
    // clavijero (default 12%, igual que siempre en el editor) para
    // liberar más espacio real de trastes en Vista Continua. TODAS las
    // posiciones que antes tenían el 12%/88% pegado a mano (línea de
    // trastes, cuerda al aire, cuerda muda) ahora se calculan
    // proporcionales a este valor, para que se mantengan alineadas con
    // el borde real del clavijero sea cual sea su ancho.
    const hsPct = opts?.headstockPct ?? 12;
    const boardEnd = 100 - hsPct;      // antes: 88 (fijo)
    // Cambio 404: opts.leftMarginPct — antes había un margen izquierdo
    // fijo de 8% SIN USAR (espacio vacío antes del primer traste), que
    // Val señaló con flechas en la captura. El editor principal lo
    // mantiene (default 8, sin cambios); Vista Continua ahora pasa 0
    // para aprovechar TODO el ancho real en los trastes.
    const leftMarginPct = opts?.leftMarginPct ?? 8;
    const boardSpanPct = boardEnd - leftMarginPct; // antes: 80 (fijo)

    // Cambio 274: se reserva una franja aparte (88%-100%) para el
    // clavijero/cejuela — el "0" (al aire) y "X" (mudo) viven ahí, con
    // fondo distinto al cuello de madera, en vez de sentarse encima de
    // los trastes numerados como si fueran uno más.
    const headstock = document.createElement("div");
    headstock.className = "s936-ch-headstock-zone";
    wrap.appendChild(headstock);

    // Cambio 275: la etiqueta ahora es un renglón aparte, ENCIMA de la
    // caja del diapasón (fuera del recorte), no una capa flotante
    // adentro.
    // Cambio 278: además de quitar la palabra "Traste", se centra
    // horizontalmente justo encima de dónde cae ESE traste en el mapa de
    // abajo — usando la misma fórmula que ya posiciona los puntos —, en
    // vez de quedar genéricamente pegado a la derecha sin relación con
    // el traste real.
    const fretLabel = document.createElement("div");
    fretLabel.className = "s936-ch-fret-label-outer";
    fretLabel.textContent = String(start + 1);
    const labelLeftPct = boardEnd - ((1 - 0.5) / span) * boardSpanPct;
    fretLabel.style.position = "relative";
    fretLabel.style.display = "inline-block";
    fretLabel.style.alignSelf = "flex-start";
    fretLabel.style.left = labelLeftPct + "%";
    fretLabel.style.transform = "translateX(-50%)";
    outer.appendChild(fretLabel);
    outer.appendChild(wrap);

    if (capo > 0) {
      const c = document.createElement("div");
      c.className = "s936-ch-capo";
      wrap.appendChild(c);
    }

    // Cambio 326: las etiquetas de cuerda van DENTRO de wrap, en el
    // mismo bucle que ya dibuja las líneas de cuerda — mismo "top" que
    // ya sabíamos que funciona. El intento anterior (Cambio 325, columna
    // aparte fuera de wrap) se veía mal: los textos aparecían fuera de
    // lugar (a la derecha, solo 2 de las 6) porque esa columna no tenía
    // altura propia (todos sus hijos eran position:absolute, así que la
    // columna colapsaba a 0px de alto y el % de "top" no tenía sobre qué
    // calcularse). Aquí, wrap ya tiene una altura real fija, así que el
    // mismo % que usan los puntos y las líneas funciona bien.
    const stringNamesReversed = [...FRETBOARD_CONFIG.guitar.strings].reverse();
    for (let s = 0; s < strings; s++) {
      const el = document.createElement("div");
      el.className = "s936-ch-fs";
      el.style.top = ((s + 0.5) / strings * 100) + "%";
      wrap.appendChild(el);

      const lbl = document.createElement("div");
      lbl.className = "s936-ch-string-label-mini";
      lbl.textContent = stringNamesReversed[s] || "";
      lbl.style.top = ((s + 0.5) / strings * 100) + "%";
      wrap.appendChild(lbl);
    }

    // Cambio 274: el eje horizontal se recalcula para dejar la franja de
    // clavijero (88%-100%) completamente aparte de los trastes numerados
    // (0%-88%). La línea f=0 (Cambio 269, la más gruesa) ahora cae justo
    // en el borde entre el cuello y el clavijero — es literalmente la
    // cejuela.
    for (let f = 0; f <= span; f++) {
      const el = document.createElement("div");
      el.className = "s936-ch-ff" + (f === 0 ? " nut" : "");
      el.style.cssText = `left:${boardEnd - f / span * boardSpanPct}%;z-index:1`;
      wrap.appendChild(el);
    }

    // Cambio 322: Val aclaró que el nombre de nota lo quería SOLO en el
    // mapa grande del editor (donde se seleccionan las notas a mano), no
    // aquí en el mini-mapa — dijo que se ve feo en este tamaño chiquito.
    // Se revierte esa parte del Cambio 321 solo para miniFret().
    const opensReversed = [...FRETBOARD_CONFIG.guitar.open].reverse();

    frets.forEach((fret, si) => {
      const top = (si + 0.5) / strings * 100;
      const strF = String(fret).toUpperCase();
      if (fret === null || strF === "X") {
        const m = document.createElement("div");
        m.className = "s936-ch-fm";
        m.textContent = "×";
        // Cambio 275: se separa un poco más de la línea verde (cejuela),
        // de 94% a 96%, por estética — quedaba demasiado pegada.
        // Cambio 331: antes las mudas vivían en la misma posición (96%)
        // que las cuerdas al aire — cuando un acorde tenía ambas (como
        // Re Maj7, Entrada III, Drop 3), quedaban amontonadas una sobre
        // otra en filas cercanas, viéndose como si las notas se
        // "salieran" del mástil. Ahora cada una tiene su propia columna
        // dentro del clavijero: cuerda al aire un poco más adentro
        // (93%), mudas más afuera (97%).
        m.style.cssText = `top:${top}%;left:${boardEnd + hsPct * 0.75}%;z-index:2`;
        wrap.appendChild(m);
      } else {
        const f0 = Number(fret);
        // Cambio 270: el punto se dibujaba un traste más adelante de
        // donde debía — la fórmula sumaba 0.5 en vez de restar, lo que
        // corría cada nota exactamente un traste hacia el lado
        // equivocado (por eso el Fa, que va en el traste 1, se veía como
        // si estuviera en el 2). El centro real de un traste es el punto
        // medio ENTRE su línea de inicio y la línea del traste anterior,
        // no de la línea del traste siguiente.
        // Cambio 274: la cuerda al aire (f0===0) vive en la franja de
        // clavijero, separada de los trastes numerados.
        // Cambio 275: cuerda al aire también separada de 94% a 96%.
        const leftPct = f0 === 0 ? (boardEnd + hsPct * (5 / 12)) : boardEnd - ((f0 - start - 0.5) / span) * boardSpanPct;
        const dot = document.createElement("div");
        dot.className = "s936-ch-fd";
        dot.style.cssText = `top:${top}%;left:${leftPct}%;z-index:3`;
        wrap.appendChild(dot);
      }
    });

    return outer;
  }

  // ─── POPUP CON PREVIEW ──────────────────────────────────────────────────
  function closePopups() {
    stopChartPopupAudio();
    document.querySelectorAll(".s936-ch-pop").forEach(p => p.remove());
    document.querySelectorAll(".s936-voicing-editor").forEach(p => p.remove());
    document.querySelectorAll("#s936-voicing-overlay").forEach(p => p.remove());
    const ov = document.getElementById("s936-ch-pop-overlay");
    if (ov) ov.remove();
  }

  function showBeatPop(targetEl, label, currentVal, inst, currentRhythm, onSave, onOpenVoicing, savedVoicing) {
    closePopups();

    const ROOTS = ["C","D","E","F","G","A","B"];
    const ACCS  = ["♮","#","b"];
    // Cambio 336: se QUITAN "maj9", "m6" y "5" (power chord) del selector.
    // Auditoría completa (pedida por Val) confirmó que estas 3 no tienen
    // NINGUNA digitación real en ninguna de las 12 notas — ni fórmula de
    // familia, ni catálogo viejo. Antes, elegirlas mostraba un mapa que
    // parecía un resultado (ej. Faug mostraba las 6 cuerdas al aire) pero
    // en realidad era un vacío disfrazado — mismo tipo de "sustitución
    // silenciosa" que ya se corrigió en otros lugares (Cambios 290/313).
    // Quedan pendientes 6 calidades más (Dim, Aug, Sus2, m9, add9, 6) que
    // SÍ tienen datos pero solo en 2-5 de las 12 notas — esas se dejan
    // por ahora porque sí sirven en esas notas puntuales; ver auditoría
    // completa en el HANDOFF de esta sesión.
    const QUALS = [
      ["",      "Mayor"],
      ["m",     "Menor"],
      ["7",     "Dom 7"],
      ["m7",    "m7"],
      ["maj7",  "Maj7"],
      ["m7b5",  "m7b5"],
      ["dim",   "Dim"],
      ["dim7",  "Dim7"],
      ["aug",   "Aug"],
      ["sus4",  "Sus4"],
      ["sus2",  "Sus2"],
      ["9",     "9"],
      ["m9",    "m9"],
      ["11",    "11"],
      ["13",    "13"],
      ["add9",  "add9"],
      ["6",     "6"],
    ];

    const previewInst = INSTRUMENTS.some(i => i.id === inst) ? inst : (_chartInstrument || "piano");
    const qualValues = new Set(QUALS.map(([q]) => q));
    let manualChordName = "";
    let rhythmMode = normalizeRhythmMode(currentRhythm || (currentVal ? "hit" : "hold"));

    const initM = currentVal ? String(currentVal).match(/^([A-G])(#|b)?(.*)$/) : null;
    let selRoot = initM ? initM[1] : "C";
    let selAcc  = initM ? (initM[2] || "♮") : "♮";
    let selQual = initM ? (initM[3] || "") : "";

    let inlineFrets = null;
    let inlineNotes = null;
    let fretStart = 0;
    let cejillaFamilia = "natural"; // Cambio 306: Val pidió que el editor empiece siempre en Natural
    const visibleFrets = 6;

    const pop = document.createElement("div");
    pop.className = "s936-ch-pop s936-ch-pop-v7 s936-ch-pop-v8 s936-ch-pop-v9 s936-ch-pop-v10";
    const popW = Math.min(980, Math.max(760, Math.floor(window.innerWidth * 0.70)));
    const popH = Math.min(620, Math.max(500, Math.floor(window.innerHeight * 0.76)));
    const left = Math.max(8, Math.round((window.innerWidth - popW) / 2));
    const top = Math.max(36, Math.round((window.innerHeight - popH) / 2));
    pop.style.cssText = `left:${left}px;top:${top}px;width:${popW}px;height:${popH}px;`;
    pop.onclick = (e) => e.stopPropagation();

    const drag = document.createElement("div");
    drag.className = "s936-ch-pop-drag";
    drag.innerHTML = `<span>${label}</span><small>Arrastra · cambio 11</small>`;
    pop.appendChild(drag);

    const main = document.createElement("div");
    main.className = "s936-picker-main-v7";
    pop.appendChild(main);

    const leftPane = document.createElement("div");
    leftPane.className = "s936-picker-pane-v7 s936-picker-pane-preview-v7";
    const rightPane = document.createElement("div");
    rightPane.className = "s936-picker-pane-v7 s936-picker-pane-controls-v7";
    main.append(leftPane, rightPane);

    const preview = document.createElement("div");
    preview.className = "s936-picker-preview";
    preview.textContent = currentVal || "—";
    if (!currentVal) preview.classList.add("empty");
    leftPane.appendChild(preview);

    // Cambio 309: Val pidió que el selector de familia (Natural / Jazz-
    // Bossa) quede pegado al nombre del acorde, arriba — antes (Cambio
    // 306) vivía debajo del mapa, pero se veía "lejos". El slider de
    // Traste inicial, en cambio, baja: ahora vive debajo del mapa (es un
    // control del mapa, tiene más sentido ahí que arriba de todo).
    const familySelectorBox = document.createElement("div");
    familySelectorBox.className = "s936-picker-family-box";
    leftPane.appendChild(familySelectorBox);

    const notesLine = document.createElement("div");
    notesLine.className = "s936-picker-notes-line";
    leftPane.appendChild(notesLine);

    const mapLabel = document.createElement("div");
    mapLabel.className = "s936-picker-map-label";
    mapLabel.textContent = previewInst === "piano" ? "Mapa editable de notas" : "Mapa editable de digitación";
    leftPane.appendChild(mapLabel);

    const mapBox = document.createElement("div");
    mapBox.className = "s936-picker-map-box s936-picker-map-box-live";
    leftPane.appendChild(mapBox);

    const fretControls = document.createElement("div");
    fretControls.className = "s936-picker-fret-controls";
    leftPane.appendChild(fretControls);

    // Cambio 310: Val confirmó borrar también "Ritmo del beat" (Tocar +
    // Repetir) — ya no se agregan a leftPane. rhythmTitle/rhythmRow y sus
    // botones se siguen creando (rhythmBtns, updateRhythmButtons,
    // setRhythmMode los referencian) pero quedan sin montar en el DOM:
    // invisibles, sin romper la lógica de rhythmMode que sigue viajando
    // en onSave(val, voicing, rhythmMode) tal como estaba.
    const rhythmTitle = document.createElement("div");
    rhythmTitle.className = "s936-picker-rhythm-title";
    rhythmTitle.textContent = "Ritmo del beat";

    const rhythmRow = document.createElement("div");
    rhythmRow.className = "s936-picker-rhythm-row";
    const rhythmBtns = {};
    // Cambio 304: Val pidió simplificar — aquí solo se quiere editar y
    // poner acorde. "Sostener" y "Silencio" se quitan del selector (ya no
    // se pueden ASIGNAR desde este editor), pero los compases que ya
    // tenían guardado hold/rest de antes siguen sonando igual en el
    // Chart — esto no borra ni migra datos, solo dos botones menos aquí.
    [
      ["hit", "♩ Tocar"]
    ].forEach(([mode, txt]) => {
      const btn = document.createElement("button");
      btn.className = "s936-picker-rhythm-btn";
      btn.textContent = txt;
      btn.onclick = (e) => {
        e.stopPropagation();
        setRhythmMode(mode);
      };
      rhythmBtns[mode] = btn;
      rhythmRow.appendChild(btn);
    });
    // Cambio 310: rhythmRow ya no se monta (ver nota arriba en rhythmTitle).

    const audioRow = document.createElement("div");
    audioRow.className = "s936-picker-audio-row";

    const chordBtn = document.createElement("button");
    chordBtn.className = "s936-picker-audio-btn";
    chordBtn.textContent = "▶ Acorde";
    chordBtn.title = "Escuchar el acorde completo";

    const arpBtn = document.createElement("button");
    arpBtn.className = "s936-picker-audio-btn";
    arpBtn.textContent = "✨ Arpegio";
    arpBtn.title = "Escuchar las notas una por una";

    const rhythmBtn = document.createElement("button");
    rhythmBtn.className = "s936-picker-audio-btn";
    rhythmBtn.textContent = "♫ Ritmo tempo";
    rhythmBtn.title = "Repetir el acorde al BPM actual y seguir cambios en vivo";

    const pulseBtn = document.createElement("button");
    pulseBtn.className = "s936-picker-audio-btn pulse";
    pulseBtn.textContent = "🥁 Pulso";
    pulseBtn.title = "Activar/desactivar pulso percusivo ligero dentro del popup";

    const stopBtn = document.createElement("button");
    stopBtn.className = "s936-picker-audio-btn stop";
    stopBtn.textContent = "■ Stop";
    stopBtn.title = "Detener prueba de audio";

    // Cambio 304: Val pidió dejar solo "Acorde" y "Arpegio" visibles —
    // Ritmo Tempo, Pulso y Stop se quitan de esta fila. Las variables
    // rhythmBtn/pulseBtn/stopBtn se dejan creadas (no se borran del
    // código) porque otras funciones de este mismo popup las referencian
    // (updateAudioButtonState, etc.) — simplemente no se agregan al DOM,
    // así que no se ven ni se pueden usar, sin tener que tocar el resto
    // de la lógica de audio en vivo.
    audioRow.append(chordBtn, arpBtn);
    // Cambio 343: audioRow (▶ Acorde / ✦ Arpegio) se movió al panel
    // derecho, justo encima de Aplicar/Cancelar — ver más abajo, junto a
    // "acts". Ya no se inserta aquí en leftPane.

    // Cambio 310: Val confirmó borrar también las 2 líneas de texto de
    // ayuda (audioHint, hintLine) — se dejan creadas (por si algo más
    // las referenciara) pero ya no se montan en el DOM.
    const audioHint = document.createElement("div");
    audioHint.className = "s936-picker-audio-mini";
    audioHint.textContent = "El ritmo sigue en vivo la nota/calidad/mapa que cambies, sin depender de app.js.";

    const hintLine = document.createElement("div");
    hintLine.className = "s936-picker-map-hint";
    hintLine.textContent = previewInst === "piano"
      ? "Toca teclas en este mapa: el acorde se recalcula aquí mismo."
      : "Toca cuerdas y trastes en este mapa: no se abre otra ventana.";

    let rhythmRunning = false;
    let pulseOn = false;

    function updateAudioButtonState() {
      rhythmBtn.classList.toggle("active", rhythmRunning);
      pulseBtn.classList.toggle("active", pulseOn);
      rhythmBtn.textContent = rhythmRunning ? "♫ Ritmo vivo" : "♫ Ritmo tempo";
      pulseBtn.textContent = pulseOn ? "🥁 Pulso ON" : "🥁 Pulso";
    }

    function updateRhythmButtons() {
      Object.entries(rhythmBtns).forEach(([mode, btn]) => {
        btn.classList.toggle("sel", mode === rhythmMode);
      });
    }

    function setRhythmMode(mode) {
      rhythmMode = normalizeRhythmMode(mode);
      updateRhythmButtons();
      if (rhythmMode === "rest") {
        if (rhythmRunning) restartLiveRhythm();
        return;
      }
      pulseLiveChordNow();
    }

    function pulseLiveChordNow() {
      if (!rhythmRunning) return;
      schedulePopupRhythmHit(currentPopupMidis(), getCurrentChartBpm(), pulseOn);
    }

    function restartLiveRhythm() {
      if (!rhythmRunning) return;
      startPopupRhythm(() => currentPopupMidis(), getCurrentChartBpm(), pulseOn);
      updateAudioButtonState();
    }

    function buildChordName() {
      if (manualChordName) return manualChordName;
      if (!selRoot) return "";
      const acc = selAcc === "♮" ? "" : selAcc;
      return selRoot + acc + selQual;
    }

    function chordNameFromPicker() {
      if (!selRoot) return "";
      const acc = selAcc === "♮" ? "" : selAcc;
      return selRoot + acc + selQual;
    }

    function normalizeChordToPicker(name) {
      const m = String(name || "").match(/^([A-G])(#|b)?(.*)$/);
      if (!m) return false;
      selRoot = m[1];
      selAcc = m[2] || "♮";
      const q = m[3] || "";
      selQual = qualValues.has(q) ? q : "";
      manualChordName = qualValues.has(q) ? "" : String(name);
      return true;
    }

    function setPickerClasses() {
      Object.entries(rootBtns).forEach(([r, b]) => b.classList.toggle("sel", r === selRoot));

      // Cambio 289: Val (músico, conoce armonía) señaló que entre Mi-Fa y
      // Si-Do solo hay medio tono, no un tono entero — por eso "Mi
      // sostenido" y "Si sostenido" no existen como nombres reales (son
      // Fa y Do respectivamente), y lo mismo con "Do bemol" (=Si) y "Fa
      // bemol" (=Mi). El motor de cejillas ya calculaba el traste
      // correcto para esos casos (Mi sostenido y Fa dan el mismo
      // traste, porque es la misma nota), pero la interfaz permitía
      // armar esos nombres que ningún músico usaría. Se deshabilitan
      // aquí esas combinaciones, y si ya estaba seleccionada una
      // inválida (ej. veías al abrir un acorde guardado como "Mi#"), se
      // corrige sola a Natural.
      const sharpInvalido = (selRoot === "E" || selRoot === "B");
      const flatInvalido = (selRoot === "C" || selRoot === "F");
      if ((selAcc === "#" && sharpInvalido) || (selAcc === "b" && flatInvalido)) {
        selAcc = "♮";
      }
      Object.entries(accBtns).forEach(([a, b]) => {
        b.classList.toggle("sel", a === selAcc);
        const deshabilitado = (a === "#" && sharpInvalido) || (a === "b" && flatInvalido);
        b.disabled = deshabilitado;
      });

      Object.entries(qualBtns).forEach(([q, b]) => b.classList.toggle("sel", !manualChordName && q === selQual));
    }

    function getPcNotesLine(name) {
      const pcs = [...chordPitchClasses(name)].sort((a, b) => a - b);
      return pcs.length
        ? "Notas: " + pcs.map(pc => NOTE_NAMES[pc] || "").filter(Boolean).join(" · ")
        : "Notas: —";
    }

    function initInlineStateFromChord(name) {
      if (previewInst === "piano") {
        const pcs = [...chordPitchClasses(name)];
        inlineNotes = pcs.map(pc => 48 + pc).sort((a, b) => a - b);
        inlineFrets = null;
        return;
      }

      // Cambio 282: si la familia elegida es "shell" pero la calidad de
      // este acorde no tiene versión shell capturada todavía, se usa la
      // completa para el CÁLCULO (ver calcFretVoicingConFamilia), pero
      // ya NO se resetea el botón seleccionado (Cambio 284: Val quiere
      // que el toggle sea permanente en todas las calidades, para que no
      // "desaparezca" la selección mientras van llegando los datos jazz
      // de Mayor, Menor, Dom7, Dim y m7b5).

      const cfg = FRETBOARD_CONFIG[previewInst];
      const stringCount = cfg?.strings?.length || (previewInst === "guitar" ? 6 : 4);
      const shape = name ? calcFretVoicingConFamilia(name, previewInst, cejillaFamilia) : null;
      inlineFrets = shape?.frets ? shape.frets.slice(0, stringCount) : new Array(stringCount).fill(null);
      while (inlineFrets.length < stringCount) inlineFrets.push(null);
      inlineNotes = null;
      const numeric = inlineFrets.filter(f => f !== null && f !== "X" && Number.isFinite(Number(f))).map(Number);
      const minF = numeric.length ? Math.min(...numeric.filter(f => f > 0)) : 0;
      const maxF = numeric.length ? Math.max(...numeric) : 0;
      // Cambio 274: antes se desplazaba la ventana apenas la nota más baja
      // era mayor a 1, aunque el acorde entero cupiera de sobra en la
      // vista normal (trastes 1-6) — por eso el Sol (notas en 2 y 3)
      // quedaba con "Traste inicial: 1" sin necesidad real. Ahora solo se
      // desplaza cuando el acorde de verdad no cabe en esa ventana.
      fretStart = Math.max(0, Math.min((cfg?.frets || 12) - visibleFrets, maxF > visibleFrets ? minF - 1 : 0));
    }

    function currentInlineVoicing() {
      if (previewInst === "piano") {
        const midis = Array.isArray(inlineNotes)
          ? [...new Set(inlineNotes)].sort((a, b) => a - b)
          : [];
        return midis.length ? { midis, source: "popup-inline-v8" } : null;
      }
      if (!Array.isArray(inlineFrets)) return null;
      const hasAny = inlineFrets.some(f => f !== null && f !== undefined && String(f).toUpperCase() !== "X");
      return hasAny ? { frets: [...inlineFrets], startFret: fretStart, source: "popup-inline-v8" } : null;
    }

    function currentPopupMidis() {
      if (rhythmMode === "rest") return [];
      if (previewInst === "piano") {
        const notes = Array.isArray(inlineNotes) ? inlineNotes : [];
        return normalizePopupMidis(notes.length ? notes : chordNameToPreviewMidis(buildChordName()));
      }

      const cfg = FRETBOARD_CONFIG[previewInst];
      if (cfg && Array.isArray(inlineFrets)) {
        const midis = inlineFrets.map((fret, i) => {
          if (fret === null || fret === undefined || String(fret).toUpperCase() === "X") return null;
          const n = Number(fret);
          return Number.isFinite(n) ? cfg.open[i] + n : null;
        }).filter(m => m !== null);
        if (midis.length) return normalizePopupMidis(midis);
      }

      return chordNameToPreviewMidis(buildChordName());
    }

    function refreshPreviewText(name) {
      if (name) {
        preview.textContent = name;
        preview.className = "s936-picker-preview";
      } else {
        preview.textContent = "—";
        preview.className = "s936-picker-preview empty";
      }
      notesLine.textContent = name ? getPcNotesLine(name) : "";
    }

    function applyDetectedChord(name) {
      if (!name) return;
      normalizeChordToPicker(name);
      setPickerClasses();
      refreshPreviewText(buildChordName());
    }

    function renderFretControls() {
      fretControls.innerHTML = "";
      if (previewInst === "piano") return;
      const cfg = FRETBOARD_CONFIG[previewInst];
      const maxStart = Math.max(0, (cfg?.frets || 12) - visibleFrets);

      const minus = document.createElement("button");
      minus.className = "s936-picker-fret-step";
      minus.textContent = "◀";
      const plus = document.createElement("button");
      plus.className = "s936-picker-fret-step";
      plus.textContent = "▶";

      const label = document.createElement("label");
      label.className = "s936-picker-fret-label";
      label.textContent = "Traste inicial";

      const value = document.createElement("span");
      value.className = "s936-picker-fret-value";
      value.textContent = String(fretStart);

      const range = document.createElement("input");
      range.type = "range";
      range.min = "0";
      range.max = String(maxStart);
      range.value = String(fretStart);
      range.className = "s936-picker-fret-range";

      const setStart = (next) => {
        fretStart = Math.max(0, Math.min(maxStart, Number(next) || 0));
        value.textContent = String(fretStart);
        range.value = String(fretStart);
        renderInlineMap(false);
      };

      minus.onclick = (e) => { e.stopPropagation(); setStart(fretStart - 1); };
      plus.onclick = (e) => { e.stopPropagation(); setStart(fretStart + 1); };
      range.oninput = (e) => { e.stopPropagation(); setStart(range.value); };

      fretControls.append(minus, label, value, range, plus);
    }

    // Cambio 306: reemplaza el bloque de 6 botones sueltos (Cejilla
    // completa / Jazz-Bossa / Base La / Base Re / Natural / Librería) por
    // 2 categorías, tal como pidió Val — "todo lo que dice cejilla es
    // natural" (Natural + Cejilla completa van juntas) y "todos los
    // otros son categoría ya bossa, solo que tienen entradas diferentes"
    // (Jazz-Bossa/Base La/Base Re son la misma idea, ancla distinta).
    //
    // Categoría "Natural": un solo botón, sin sub-opciones — usa Natural
    // si existe para esa nota/calidad, si no cae sola a Cejilla completa
    // (mismo fallback automático que ya existía, Val confirmó que lo
    // quiere automático, no manual).
    //
    // Categoría "Jazz-Bossa": tres "entradas" (Mi/La/Re) como pills,
    // parecido al selector de la Librería que a Val le gustó, más el
    // botón que abre esa Librería aparte.
    //
    // Nota: el buscador real "muéveme el traste y encuéntrame la misma
    // nota en cualquier posición/familia" (lo que Val describió después)
    // queda pendiente como Cambio 307 — esto de aquí solo reordena y
    // agrupa lo que ya existía, no le suma inteligencia nueva todavía.
    // Cambio 340: Val pidió quitar el menú de dos niveles (categoría
    // Natural/Jazz-Bossa → submenú adentro de cada una) y dejar un solo
    // menú plano con las 6 opciones como pares: Natural, Cejilla, Jazz
    // (Mi), Jazz (La), Jazz (Re), Librería — todas con el mismo
    // tratamiento visual de ícono, para que se lean como opciones
    // hermanas en vez de una jerarquía escondida.
    function iconoFamiliaGenerico(tipo) {
      // Cambio 340: ícono homologado para las opciones que no tienen un
      // patrón de cuerdas fijo real (Natural varía según la nota — a
      // veces usa las 6, a veces menos — y Librería no es una forma sino
      // una acción que abre un panel aparte). Se dibujan con el mismo
      // tamaño y trazo que iconoCuerdasFamilia para que las 6 opciones
      // se vean como una sola familia visual, en vez de que unas tengan
      // ícono y otras no.
      const w = 44, h = 34;
      if (tipo === "natural") {
        // 6 líneas discontinuas — "varía según la nota", a diferencia de
        // las cuerdas sólidas de las familias con forma fija. Mismo
        // margen vertical (padY) que iconoCuerdasFamilia (Cambio 341)
        // para que las 6 no queden pegadas al borde.
        const padY = 3;
        const gap = (h - padY * 2) / 5;
        let bars = "";
        for (let i = 0; i < 6; i++) {
          const y = padY + i * gap;
          bars += `<line x1="1" y1="${y}" x2="${w - 1}" y2="${y}" stroke="rgba(255,255,255,.45)" stroke-width="1.6" stroke-dasharray="3,2" stroke-linecap="round"/>`;
        }
        return `<svg class="s936-picker-family-icon" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${bars}</svg>`;
      }
      // "librería": ícono de lista/estante — 3 fichas apiladas, para
      // distinguirla de una forma de acorde puntual (abre un panel con
      // muchas).
      return `<svg class="s936-picker-family-icon" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
        <rect x="4" y="3" width="${w - 8}" height="6" rx="2" fill="#00ffcc"/>
        <rect x="4" y="14" width="${w - 8}" height="6" rx="2" fill="rgba(0,255,204,.55)"/>
        <rect x="4" y="25" width="${w - 8}" height="6" rx="2" fill="rgba(0,255,204,.3)"/>
      </svg>`;
    }

    function renderFamilySelector() {
      familySelectorBox.innerHTML = "";
      if (previewInst !== "guitar") return;

      const { root, qualRaw } = raizYCalidadCruda(buildChordName());
      const tieneJazz = SHELL_TEMPLATES_MI.hasOwnProperty(qualRaw);
      const tieneLa = LA_TEMPLATES.hasOwnProperty(qualRaw);
      const tieneRe = RE_TEMPLATES.hasOwnProperty(qualRaw);
      const tieneNatural = !!(NATURAL_SHAPES[String(root || "").toUpperCase()]?.hasOwnProperty(qualRaw));

      const fila = document.createElement("div");
      fila.className = "s936-picker-family-row";

      const opciones = [
        {
          id: "natural", label: "Natural", icono: iconoFamiliaGenerico("natural"),
          title: "Forma fija de primera posición, por nota",
        },
        {
          id: "completa", label: "Cejilla", icono: iconoCuerdasFamilia([true, true, true, true, true, true]),
          title: "Movible con Traste inicial — cejilla completa, 6 cuerdas",
        },
        {
          id: "shell", label: "Jazz (Mi)", icono: iconoCuerdasFamilia([true, false, true, true, true, false]),
          title: "Entrada V · Drop 2",
        },
        {
          id: "la", label: "Jazz (La)", icono: iconoCuerdasFamilia([false, true, true, true, true, false]),
          title: "Entrada III · Drop 2 · Segundo orden",
        },
        {
          id: "re", label: "Jazz (Re)", icono: iconoCuerdasFamilia([false, false, true, true, true, true]),
          title: "Entrada III · Drop 2 · Primer orden",
        },
      ];

      opciones.forEach(op => {
        const b = document.createElement("button");
        b.className = "s936-picker-rhythm-btn" + (cejillaFamilia === op.id ? " sel" : "");
        b.title = op.title;
        b.innerHTML = op.icono + `<span>${op.label}</span>`;
        b.onclick = (e) => {
          e.stopPropagation();
          if (cejillaFamilia === op.id) return;
          cejillaFamilia = op.id;
          renderInlineMap(true);
        };
        fila.appendChild(b);
      });

      const btnLibreria = document.createElement("button");
      btnLibreria.className = "s936-picker-rhythm-btn";
      btnLibreria.title = "Buscar cualquier digitación verificada (Entrada+Drop+Orden)";
      btnLibreria.innerHTML = iconoFamiliaGenerico("libreria") + "<span>Librería</span>";
      btnLibreria.onclick = (e) => {
        e.stopPropagation();
        // Cambio 317: callback real — cuando el usuario da clic en
        // "Usar en el editor" dentro de la Librería, esto actualiza
        // Nota/Alteración/Calidad y el mapa del editor principal con la
        // digitación exacta que eligió (ya verificada nota por nota),
        // sin que tenga que copiar los números a mano.
        abrirLibreriaJazzBossa(root, qualRaw, (datos) => {
          const m = String(datos.root || "").match(/^([A-G])(#)?$/);
          if (m) {
            manualChordName = "";
            selRoot = m[1];
            selAcc = m[2] === "#" ? "#" : "♮";
          }
          if (qualValues.has(datos.qualRaw)) {
            manualChordName = "";
            selQual = datos.qualRaw;
          }
          setPickerClasses();
          // Cambio 341: CORRECCIÓN del Cambio 339 — ese cambio volteaba
          // datos.frets pensando que inlineFrets necesitaba orden E2→E4
          // (grave→agudo, como el catálogo GUITAR_SHAPES), pero es al
          // revés: el propio código de generarDigitacion() dice
          // explícitamente que entrega en grave→agudo, y
          // calcFretVoicingConFamilia lo VOLTEA antes de entregarlo a
          // inlineFrets (línea con "[...generado.frets].reverse()") — o
          // sea que inlineFrets espera agudo→grave (E4 primero), el
          // mismo orden nativo que YA usa CUERDAS_POR_ORDEN en el motor
          // Entrada+Drop. El Cambio 339 volteaba algo que no debía
          // voltearse. Esta es la versión correcta: sin volteo, igual
          // que el Cambio 317 original.
          inlineFrets = [...datos.frets];
          inlineNotes = null;
          // Cambio 344: BUG encontrado — initInlineStateFromChord() es la
          // única función que ajusta "fretStart" (el traste inicial
          // visible), pero solo corre cuando resetFromPicker=true. Esta
          // llamada usa deliberadamente resetFromPicker=false (para NO
          // recalcular la digitación desde cero), así que fretStart se
          // quedaba en lo que fuera antes — si la digitación elegida en
          // la Librería cae en trastes altos (ej. 10-12), quedaba fuera
          // de la ventana visible por defecto (1-6) y parecía que "no
          // capturaba nada", cuando en realidad SÍ se había guardado
          // bien, solo que fuera de vista. Se replica aquí el mismo
          // cálculo de fretStart que usa initInlineStateFromChord.
          const cfgLib = FRETBOARD_CONFIG[previewInst];
          const numericLib = inlineFrets.filter(f => f !== null && f !== "X" && Number.isFinite(Number(f))).map(Number);
          const minFLib = numericLib.length ? Math.min(...numericLib.filter(f => f > 0)) : 0;
          const maxFLib = numericLib.length ? Math.max(...numericLib) : 0;
          fretStart = Math.max(0, Math.min((cfgLib?.frets || 12) - visibleFrets, maxFLib > visibleFrets ? minFLib - 1 : 0));
          // resetFromPicker=false: se preserva la digitación que acabamos
          // de asignar, en vez de recalcularla desde cero por familia.
          renderInlineMap(false);
          pulseLiveChordNow();
        });
      };
      fila.appendChild(btnLibreria);

      familySelectorBox.appendChild(fila);

      // Cambio 340: el indicador de "qué se está mostrando realmente"
      // (Natural/Cejilla/respaldo automático) se conserva, solo que ya no
      // vive escondido dentro de un submenú — aparece siempre debajo del
      // menú plano.
      const indicador = document.createElement("span");
      indicador.className = "s936-picker-family-hint";
      if (cejillaFamilia === "completa") {
        indicador.textContent = "Mostrando: Cejilla completa (forma movible)";
      } else if (cejillaFamilia === "natural" || !["shell", "la", "re"].includes(cejillaFamilia)) {
        indicador.textContent = tieneNatural
          ? "Mostrando: forma Natural"
          : "Mostrando: Cejilla completa (respaldo automático, Natural no tiene esta nota/calidad)";
      }
      if (indicador.textContent) familySelectorBox.appendChild(indicador);

      if (cejillaFamilia === "shell" && !tieneJazz) {
        const hint = document.createElement("span");
        hint.className = "s936-picker-family-hint";
        hint.textContent = "Aún sin forma jazz para esta calidad — mostrando cejilla completa";
        familySelectorBox.appendChild(hint);
      }
      if (cejillaFamilia === "la" && !tieneLa) {
        const hint = document.createElement("span");
        hint.className = "s936-picker-family-hint";
        hint.textContent = "Aún sin forma en base La para esta calidad — mostrando cejilla completa";
        familySelectorBox.appendChild(hint);
      }
      if (cejillaFamilia === "re" && !tieneRe) {
        const hint = document.createElement("span");
        hint.className = "s936-picker-family-hint";
        hint.textContent = "Aún sin forma en base Re para esta calidad — mostrando cejilla completa";
        familySelectorBox.appendChild(hint);
      }
    }

    function renderInlinePiano() {
      const piano = document.createElement("div");
      piano.className = "s936-picker-piano-live";
      const WHITE_KEYS = [0, 2, 4, 5, 7, 9, 11];
      const BLACK_KEYS = [1, 3, 6, 8, 10];
      const blackPos = {1:0.95, 3:1.95, 6:3.95, 8:4.95, 10:5.95};
      const active = new Set((inlineNotes || []).map(m => ((m % 12) + 12) % 12));
      WHITE_KEYS.forEach((pc, i) => {
        const key = document.createElement("button");
        key.className = "s936-picker-piano-key white" + (active.has(pc) ? " active" : "");
        key.style.left = (i * (100 / 7)) + "%";
        key.style.width = (100 / 7) + "%";
        key.dataset.midi = String(48 + pc);
        key.onclick = (e) => {
          e.stopPropagation();
          const midi = Number(key.dataset.midi);
          const idx = inlineNotes.indexOf(midi);
          if (idx >= 0) inlineNotes.splice(idx, 1);
          else inlineNotes.push(midi);
          inlineNotes.sort((a, b) => a - b);
          playPopupSingleMidi(midi);
          const detected = detectChordFromNotes(inlineNotes);
          if (detected) applyDetectedChord(detected);
          renderInlineMap(false);
          pulseLiveChordNow();
        };
        piano.appendChild(key);
      });
      BLACK_KEYS.forEach((pc) => {
        const key = document.createElement("button");
        key.className = "s936-picker-piano-key black" + (active.has(pc) ? " active" : "");
        key.style.left = ((blackPos[pc] / 7) * 100) + "%";
        key.style.width = "8.5%";
        key.dataset.midi = String(48 + pc);
        key.onclick = (e) => {
          e.stopPropagation();
          const midi = Number(key.dataset.midi);
          const idx = inlineNotes.indexOf(midi);
          if (idx >= 0) inlineNotes.splice(idx, 1);
          else inlineNotes.push(midi);
          inlineNotes.sort((a, b) => a - b);
          playPopupSingleMidi(midi);
          const detected = detectChordFromNotes(inlineNotes);
          if (detected) applyDetectedChord(detected);
          renderInlineMap(false);
          pulseLiveChordNow();
        };
        piano.appendChild(key);
      });
      mapBox.appendChild(piano);
    }

    function renderInlineFrets() {
      const cfg = FRETBOARD_CONFIG[previewInst];
      if (!cfg) {
        mapBox.textContent = "Instrumento sin mapa.";
        return;
      }
      const fretGrid = document.createElement("div");
      fretGrid.className = "s936-picker-fret-live";
      const strings = cfg.strings || [];
      // Cambio 264: espejo horizontal — traste 0 (al aire) y "X" (mudo)
      // quedan a la DERECHA, los trastes más altos a la IZQUIERDA. Se
      // logra invirtiendo únicamente el ORDEN en que se dibujan las
      // columnas — cada botón sigue ligado exactamente al mismo número
      // de traste real de antes (fret, cfg.open[sIndex] + fret), solo
      // cambia dónde queda dibujado en pantalla.
      const frets = Array.from({ length: visibleFrets }, (_, i) => fretStart + i + 1).reverse();

      const headerEmpty = document.createElement("div");
      headerEmpty.className = "s936-picker-fret-cell head";
      headerEmpty.textContent = "Cuerda";
      fretGrid.appendChild(headerEmpty);
      frets.forEach(f => {
        const h = document.createElement("div");
        h.className = "s936-picker-fret-cell head";
        h.textContent = String(f);
        fretGrid.appendChild(h);
      });
      // Cambio 274: "0" (al aire) y "X" (mudo) NO son trastes — son el
      // clavijero/cejuela, fuera del cuello. Se marcan con una clase
      // distinta ("headstock") para separarlas visualmente del resto,
      // en vez de verse como una casilla de traste más.
      ["0", "X"].forEach(f => {
        const h = document.createElement("div");
        h.className = "s936-picker-fret-cell head headstock";
        h.textContent = String(f);
        fretGrid.appendChild(h);
      });

      // Cambio 272: orden vertical de cuerdas — Mi GRAVE arriba, Mi AGUDA
      // abajo (como cualquier diagrama de guitarra publicado, y como
      // pidió Val con su patrón de referencia). cfg.strings guarda las
      // cuerdas en orden aguda→grave (E4 primero); se recorre al revés
      // solo para el ORDEN DE DIBUJO — cada fila sigue ligada a su
      // sIndex real, así que los clics y el cálculo de nota no cambian.
      const displayOrder = strings.map((_, i) => i).reverse();
      displayOrder.forEach((sIndex) => {
        const stringLabel = strings[sIndex];
        const lbl = document.createElement("div");
        lbl.className = "s936-picker-fret-cell string-label";
        lbl.textContent = stringLabel;
        fretGrid.appendChild(lbl);

        // Cambio 303 (Parte A): las 3 acciones posibles sobre una cuerda
        // (poner traste, cuerda al aire, mutear) deben resincronizar el
        // nombre de arriba de la MISMA forma, sin importar de qué familia
        // (Cejilla completa / Jazz-Bossa / Base La / Natural) salió el
        // mapa que se está editando a mano — detectChordFromFrets() ya
        // era agnóstico de familia (solo mira notas reales por cuerda+
        // traste), pero el botón "×" (mutear) nunca llamaba esta función,
        // así que mutear una cuerda dejaba el nombre viejo pegado aunque
        // el mapa ya hubiera cambiado. Se unifica en un solo helper para
        // que este hueco no se repita si se agrega un cuarto control.
        const syncNameFromMap = () => {
          const detected = detectChordFromFrets(inlineFrets, previewInst);
          if (detected) applyDetectedChord(detected);
          renderInlineMap(false);
          pulseLiveChordNow();
        };

        frets.forEach((fret) => {
          const btn = document.createElement("button");
          const activo = Number(inlineFrets[sIndex]) === fret;
          btn.className = "s936-picker-fret-cell fret-btn" + (activo ? " active" : "");
          // Cambio 322: Val pidió el nombre de la nota SOLO en el mapa
          // grande del editor (donde se seleccionan las notas a mano),
          // no en los mini-mapas chiquitos (Librería, miniaturas del
          // Chart) — ahí se veía feo por el tamaño. Aquí sí hay espacio.
          btn.textContent = activo ? NOTE_NAMES[(cfg.open[sIndex] + fret) % 12] : "";
          btn.onclick = (e) => {
            e.stopPropagation();
            inlineFrets[sIndex] = Number(inlineFrets[sIndex]) === fret ? null : fret;
            if (Number(inlineFrets[sIndex]) === fret) playPopupSingleMidi(cfg.open[sIndex] + fret);
            syncNameFromMap();
          };
          fretGrid.appendChild(btn);
        });

        const openBtn = document.createElement("button");
        const openActivo = Number(inlineFrets[sIndex]) === 0;
        openBtn.className = "s936-picker-fret-cell fret-btn headstock" + (openActivo ? " active" : "");
        openBtn.textContent = openActivo ? NOTE_NAMES[cfg.open[sIndex] % 12] : "○";
        openBtn.onclick = (e) => {
          e.stopPropagation();
          inlineFrets[sIndex] = Number(inlineFrets[sIndex]) === 0 ? null : 0;
          if (Number(inlineFrets[sIndex]) === 0) playPopupSingleMidi(cfg.open[sIndex]);
          syncNameFromMap();
        };
        fretGrid.appendChild(openBtn);

        const xBtn = document.createElement("button");
        xBtn.className = "s936-picker-fret-cell fret-btn headstock" + (inlineFrets[sIndex] === null || inlineFrets[sIndex] === "X" ? " active muted" : "");
        xBtn.textContent = "×";
        xBtn.onclick = (e) => {
          e.stopPropagation();
          inlineFrets[sIndex] = null;
          syncNameFromMap();
        };
        fretGrid.appendChild(xBtn);
      });

      mapBox.appendChild(fretGrid);
    }

    function renderInlineMap(resetFromPicker) {
      const name = buildChordName();
      if (resetFromPicker) initInlineStateFromChord(name);
      renderFretControls();
      mapBox.innerHTML = "";
      if (!name && previewInst !== "piano") {
        const empty = document.createElement("div");
        empty.className = "s936-picker-map-empty";
        empty.textContent = "Selecciona nota y calidad para iniciar el mapa.";
        mapBox.appendChild(empty);
        refreshPreviewText("");
        renderFamilySelector();
        return;
      }
      refreshPreviewText(name);
      if (previewInst === "piano") renderInlinePiano();
      else renderInlineFrets();
      renderFamilySelector();
    }

    chordBtn.onclick = (e) => {
      e.stopPropagation();
      rhythmRunning = false;
      updateAudioButtonState();
      playPopupChord(currentPopupMidis());
    };
    arpBtn.onclick = (e) => {
      e.stopPropagation();
      rhythmRunning = false;
      updateAudioButtonState();
      playPopupArpeggio(currentPopupMidis(), getCurrentChartBpm());
    };
    rhythmBtn.onclick = (e) => {
      e.stopPropagation();
      rhythmRunning = !rhythmRunning;
      if (rhythmRunning) {
        rhythmRunning = startPopupRhythm(() => currentPopupMidis(), getCurrentChartBpm(), pulseOn);
      } else {
        stopChartPopupAudio();
      }
      updateAudioButtonState();
    };
    pulseBtn.onclick = (e) => {
      e.stopPropagation();
      pulseOn = !pulseOn;
      if (rhythmRunning) restartLiveRhythm();
      updateAudioButtonState();
    };
    stopBtn.onclick = (e) => {
      e.stopPropagation();
      rhythmRunning = false;
      stopChartPopupAudio();
      updateAudioButtonState();
    };
    updateAudioButtonState();
    updateRhythmButtons();

    const rootLbl = document.createElement("div");
    rootLbl.className = "s936-picker-label";
    rootLbl.textContent = "Nota";
    rightPane.appendChild(rootLbl);

    const rootGrid = document.createElement("div");
    rootGrid.className = "s936-picker-roots";
    const rootBtns = {};
    ROOTS.forEach(r => {
      const btn = document.createElement("button");
      btn.className = "s936-picker-btn" + (r === selRoot ? " sel" : "");
      btn.textContent = r;
      btn.onclick = (e) => {
        e.stopPropagation();
        manualChordName = "";
        selRoot = r;
        setPickerClasses();
        renderInlineMap(true);
        pulseLiveChordNow();
      };
      rootBtns[r] = btn;
      rootGrid.appendChild(btn);
    });
    rightPane.appendChild(rootGrid);

    const accLbl = document.createElement("div");
    accLbl.className = "s936-picker-label";
    accLbl.textContent = "Alteración";
    rightPane.appendChild(accLbl);

    const accRow = document.createElement("div");
    accRow.className = "s936-picker-acc";
    const accBtns = {};
    ACCS.forEach(a => {
      const btn = document.createElement("button");
      btn.className = "s936-picker-btn" + (a === selAcc ? " sel" : "");
      btn.textContent = a === "♮" ? "Natural" : (a === "#" ? "#" : "b");
      btn.onclick = (e) => {
        e.stopPropagation();
        manualChordName = "";
        selAcc = a;
        setPickerClasses();
        renderInlineMap(true);
        pulseLiveChordNow();
      };
      accBtns[a] = btn;
      accRow.appendChild(btn);
    });
    rightPane.appendChild(accRow);

    const qualLbl = document.createElement("div");
    qualLbl.className = "s936-picker-label";
    qualLbl.textContent = "Calidad";
    rightPane.appendChild(qualLbl);

    const qualGrid = document.createElement("div");
    qualGrid.className = "s936-picker-quals";
    const qualBtns = {};
    QUALS.forEach(([q, lbTxt]) => {
      const btn = document.createElement("button");
      btn.className = "s936-picker-btn" + (q === selQual ? " sel" : "");
      btn.textContent = lbTxt;
      btn.onclick = (e) => {
        e.stopPropagation();
        manualChordName = "";
        selQual = q;
        setPickerClasses();
        renderInlineMap(true);
        pulseLiveChordNow();
      };
      qualBtns[q] = btn;
      qualGrid.appendChild(btn);
    });
    rightPane.appendChild(qualGrid);

    const acts = document.createElement("div");
    acts.className = "s936-picker-acts s936-picker-acts-v7";
    const okBtn = document.createElement("button");
    okBtn.className = "s936-picker-ok";
    okBtn.textContent = "✓ Aplicar";
    // Cambio 305: "Borrar" pasaba a vaciar el compás (rhythmMode="empty",
    // doSave("", null)) — Val lo estaba usando como si fuera "Cancelar" y
    // efectivamente borraba el acorde sin querer. Ahora es un Cancelar
    // real: cierra el editor sin llamar a onSave, dejando el compás
    // exactamente como estaba antes de abrirlo. Si de verdad se quiere
    // vaciar un compás, eso se hace desde fuera del editor (click normal
    // en la celda ya vacía), no desde aquí.
    const delBtn = document.createElement("button");
    delBtn.className = "s936-picker-del";
    delBtn.textContent = "Cancelar";
    // Cambio 343: Val marcó con flecha que quería ▶ Acorde/✦ Arpegio
    // aquí, junto a Aplicar/Cancelar en el panel derecho — no debajo de
    // Notas en el izquierdo (Cambio 342, revertido). audioRow ya existe
    // (creado más arriba en esta misma función); solo se agrega al DOM
    // en este punto, justo antes de "acts", así queda arriba de los 2
    // botones finales.
    rightPane.appendChild(audioRow);
    acts.append(okBtn, delBtn);
    rightPane.appendChild(acts);

    if (currentVal) normalizeChordToPicker(currentVal);
    setPickerClasses();
    // Cambio 276: si viene una digitación real ya guardada (savedVoicing),
    // se usa DIRECTO en vez de recalcular una forma por defecto a partir
    // del nombre — antes, reabrir el editor de un acorde ya editado a
    // mano siempre mostraba una forma genérica, distinta a la que en
    // realidad estaba guardada (y que el mini-diapasón sí mostraba bien).
    let usedSavedVoicing = false;
    if (savedVoicing) {
      if (previewInst === "piano" && Array.isArray(savedVoicing.midis) && savedVoicing.midis.length) {
        inlineNotes = [...savedVoicing.midis].sort((a, b) => a - b);
        inlineFrets = null;
        usedSavedVoicing = true;
      } else if (previewInst !== "piano" && Array.isArray(savedVoicing.frets) && savedVoicing.frets.length) {
        const cfg = FRETBOARD_CONFIG[previewInst];
        const stringCount = cfg?.strings?.length || (previewInst === "guitar" ? 6 : 4);
        inlineFrets = savedVoicing.frets.slice(0, stringCount);
        while (inlineFrets.length < stringCount) inlineFrets.push(null);
        inlineNotes = null;
        usedSavedVoicing = true;
        // Que se vea la digitación aunque esté en trastes altos.
        const played = inlineFrets.filter(f => Number(f) > 0).map(Number), high = Math.max(0, ...played);
        fretStart = high > visibleFrets ? Math.max(0, Math.min((cfg?.frets || 12) - visibleFrets, Math.min(...played) - 1)) : 0;
      }
    }
    renderInlineMap(!usedSavedVoicing);

    const doSave = (val, voicing) => { stopChartPopupAudio(); pop.remove(); onSave(val, voicing, rhythmMode); };
    okBtn.onclick = (e) => { e.stopPropagation(); doSave(buildChordName(), currentInlineVoicing()); };
    delBtn.onclick = (e) => { e.stopPropagation(); stopChartPopupAudio(); pop.remove(); };

    function makeMovable() {
      let moving = false;
      let dx = 0;
      let dy = 0;

      const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
      const moveTo = (x, y) => {
        const r = pop.getBoundingClientRect();
        const maxX = Math.max(8, window.innerWidth - r.width - 8);
        const maxY = Math.max(8, window.innerHeight - r.height - 8);
        pop.style.left = clamp(x, 8, maxX) + "px";
        pop.style.top = clamp(y, 8, maxY) + "px";
      };

      drag.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        const r = pop.getBoundingClientRect();
        moving = true;
        dx = e.clientX - r.left;
        dy = e.clientY - r.top;
        drag.setPointerCapture?.(e.pointerId);
        e.preventDefault();
      });

      drag.addEventListener("pointermove", (e) => {
        if (!moving) return;
        moveTo(e.clientX - dx, e.clientY - dy);
      });

      const stop = (e) => {
        if (!moving) return;
        moving = false;
        try { drag.releasePointerCapture?.(e.pointerId); } catch(_) {}
      };
      drag.addEventListener("pointerup", stop);
      drag.addEventListener("pointercancel", stop);
      window.addEventListener("resize", () => {
        const r = pop.getBoundingClientRect();
        moveTo(r.left, r.top);
      }, { once: true });
    }

    document.addEventListener("keydown", function esc(e) {
      if (e.key === "Escape") { stopChartPopupAudio(); pop.remove(); document.removeEventListener("keydown", esc); }
    });

    document.body.appendChild(pop);
    makeMovable();
  }

  // ─── RENDER BEAT ──────────────────────────────────────────────────────────
  function renderBeat(sectionKey, barIndex, beatIndex, beatVal, inst, voicingLibrary, onRerender, rhythmMode, inheritedVal) {
    const parsed = parseChord(beatVal);
    const inheritedParsed = (!parsed && inheritedVal) ? parseChord(inheritedVal) : null;
    const effectiveRhythm = normalizeRhythmMode(rhythmMode || (beatVal ? "hit" : (inheritedVal ? "hold" : "empty")));
    const rInfo = rhythmInfo(effectiveRhythm);
    const cell = document.createElement("div");
    const compactHold = !!(!parsed && inheritedParsed && effectiveRhythm === "hold");
    cell.className = "s936-ch-beat" + (parsed ? " has-chord" : "") + (compactHold ? " compact-hold" : "") + " rhythm-" + rInfo.className;
    cell.dataset.section = sectionKey;
    cell.dataset.bar = barIndex;
    cell.dataset.beat = beatIndex;
    cell.dataset.rhythm = effectiveRhythm;
    cell.dataset.chord = beatVal || inheritedVal || "";

    const num = document.createElement("span");
    num.className = "s936-ch-beat-num";
    num.textContent = beatIndex + 1;
    cell.appendChild(num);

    const chordRow = document.createElement("div");
    chordRow.className = "s936-ch-beat-chord";

    if (parsed) {
      const r = document.createElement("span");
      r.className = "s936-ch-beat-root";
      r.textContent = parsed.root;
      const q = document.createElement("sup");
      q.className = "s936-ch-beat-qual";
      q.textContent = parsed.qual;
      chordRow.append(r, q);
      if (parsed.bass) {
        const b = document.createElement("span");
        b.className = "s936-ch-beat-bass";
        b.textContent = "/" + parsed.bass;
        chordRow.appendChild(b);
      }
    } else if (inheritedParsed && effectiveRhythm === "hold") {
      const holdWrap = document.createElement("span");
      holdWrap.className = "s936-ch-hold-wrap";
      const mark = document.createElement("span");
      mark.className = "s936-ch-rhythm-mark hold";
      mark.textContent = "♩";
      mark.title = "Sostener " + inheritedVal;
      const smallChord = document.createElement("span");
      smallChord.className = "s936-ch-hold-chord";
      smallChord.textContent = inheritedVal;
      holdWrap.append(mark, smallChord);
      chordRow.appendChild(holdWrap);
    } else if (rInfo.symbol) {
      const mark = document.createElement("span");
      mark.className = "s936-ch-rhythm-mark " + rInfo.className;
      mark.textContent = rInfo.symbol;
      mark.title = rInfo.label;
      chordRow.appendChild(mark);
    } else {
      const empty = document.createElement("span");
      empty.className = "s936-ch-beat-empty-label";
      empty.textContent = "—";
      chordRow.appendChild(empty);
    }
    cell.appendChild(chordRow);

    const voicingContainer = document.createElement("div");
    voicingContainer.className = "s936-ch-beat-voicing";

    if (parsed && effectiveRhythm !== "rest") {
      const chordName = parsed.root + parsed.qual;
      const nameUpper = chordName.toUpperCase().trim();

      if (inst === "piano") {
        const beatVoicing = getBeatVoicing(sectionKey, barIndex, beatIndex, inst);
        const savedVoicing = beatVoicing || voicingLibrary?.[inst]?.[nameUpper] || null;
        voicingContainer.appendChild(miniPiano(savedVoicing, chordName));
      } else {
        let savedVoicing = getBeatVoicing(sectionKey, barIndex, beatIndex, inst) || voicingLibrary?.[inst]?.[nameUpper];
        let fretVoicing = null;

        if (savedVoicing) {
          fretVoicing = savedVoicing;
        } else {
          fretVoicing = calcFretVoicing(chordName, inst);
        }
        voicingContainer.appendChild(miniFret(fretVoicing));
      }
    } else if (inheritedParsed && effectiveRhythm === "hold") {
      // Cambio 24: los beats sostenidos ya no repiten el mapa/teclado.
      // El primer beat explica el voicing; los beats 2-4 muestran nota pequeña + acorde.
      voicingContainer.classList.add("s936-ch-voicing-held", "s936-ch-voicing-held-empty");
    } else if (rInfo.symbol) {
      const rhythmLabel = document.createElement("div");
      rhythmLabel.className = "s936-ch-beat-rhythm-label";
      rhythmLabel.textContent = rInfo.label;
      voicingContainer.appendChild(rhythmLabel);
    }
    cell.appendChild(voicingContainer);

    const hint = document.createElement("div");
    hint.className = "voicing-editor-hint";
    hint.textContent = "🖱 Click para editar acorde, mapa y ritmo";
    cell.appendChild(hint);

    cell.addEventListener("dblclick", (e) => {
      e.stopPropagation();
      // Cambio 10: el ritmo también se edita en el popup único.
    });

    cell.addEventListener("click", (e) => {
      e.stopPropagation();
      const popupStartVal = beatVal || inheritedVal || "";
      const label = beatVal ? "Editar acorde" : "Añadir acorde";
      // Cambio 276: se recalcula aquí (mismo patrón que arriba) porque la
      // variable de más arriba queda encerrada en su propio if/else, sin
      // alcance hasta este clic.
      const nameUpperForPopup = String(popupStartVal || "").toUpperCase().trim();
      const savedVoicingForPopup = getBeatVoicing(sectionKey, barIndex, beatIndex, inst)
        || voicingLibrary?.[inst]?.[nameUpperForPopup] || null;
      showBeatPop(
        cell,
        label + " · Tiempo " + (beatIndex + 1),
        popupStartVal,
        inst,
        effectiveRhythm,
        (val, voicing, nextRhythm) => {
          saveBeat(sectionKey, barIndex, beatIndex, val);
          saveBeatRhythm(sectionKey, barIndex, beatIndex, nextRhythm);
          repairBarRhythmAfterChordSave(sectionKey, barIndex, beatIndex, val, nextRhythm);
          saveBeatVoicing(sectionKey, barIndex, beatIndex, inst, val ? voicing : null);
          onRerender();
        },
        previewName => {
          const startName = previewName || popupStartVal || "";
          if (startName && startName !== beatVal) {
            saveBeat(sectionKey, barIndex, beatIndex, startName);
            onRerender();
          }
          setTimeout(() => openVoicingEditor(cell, sectionKey, barIndex, beatIndex, startName, inst, onRerender), 0);
        },
        savedVoicingForPopup
      );
    });

    return cell;
  }


  // ─── CAMBIO 17: MARCACIONES DE NAVEGACIÓN MUSICAL ───────────────────────
  const NAV_KEY = "s936_chart_navigation_v1";
  const NAV_LABELS = {
    repeatStart: { symbol: "𝄆", label: "Inicio repetición", cls: "strong" },
    repeatEnd:   { symbol: "𝄇", label: "Fin repetición", cls: "strong" },
    bis:         { symbol: "Bis", label: "Bis", cls: "strong" },
    loopStart:   { symbol: "Loop", label: "Inicio", cls: "strong" },
    loopEnd:     { symbol: "Loop", label: "Final", cls: "strong" },
    practiceStart:{ symbol: "▶", label: "Desde aquí", cls: "strong" },
    fine:        { symbol: "Fine", label: "Fine", cls: "stop" },
    segno:       { symbol: "𝄋", label: "Segno", cls: "strong" },
    coda:        { symbol: "𝄌", label: "Coda", cls: "strong" },
    dcFine:      { symbol: "D.C.", label: "al Fine", cls: "stop" },
    dsCoda:      { symbol: "D.S.", label: "al Coda", cls: "stop" },
    ending1:     { symbol: "1.", label: "Casilla", cls: "strong" },
    ending2:     { symbol: "2.", label: "Casilla", cls: "strong" }
  };

  function readNavigationMarks() {
    try {
      const raw = JSON.parse(localStorage.getItem(NAV_KEY) || "{}");
      if (Array.isArray(raw)) return raw;
      if (Array.isArray(raw?.marks)) return raw.marks;
    } catch(_) {}
    try {
      const rawStruct = JSON.parse(localStorage.getItem("s936_suitepro_structure_v4") || "{}");
      if (Array.isArray(rawStruct?.draft?.navigation)) return rawStruct.draft.navigation;
    } catch(_) {}
    return [];
  }

  function navInfo(type) {
    return NAV_LABELS[type] || { symbol: String(type || ""), label: "", cls: "" };
  }

  function formatNavigationMark(mark) {
    const info = navInfo(mark?.type);
    if (!mark) return "";
    const repeats = Math.max(2, Number(mark.repeats) || 2);
    switch (mark.type) {
      case "repeatStart": return "𝄆";
      case "repeatEnd": return "𝄇 x" + repeats;
      case "loopStart": return "Loop In";
      case "loopEnd": return "Loop Out";
      case "practiceStart": return "▶ Desde aquí";
      case "fine": return "Fine";
      case "segno": return "𝄋";
      case "coda": return "Coda";
      case "bis": return "Bis x" + repeats;
      case "ending1": return "1ª";
      case "ending2": return "2ª";
      default:
        return [info.symbol, info.label].filter(Boolean).join(" ");
    }
  }

  // Cambio 26:
  // El Chart ya no muestra residuos antiguos de Coda/Fine/Segno guardados como marcas de compás.
  // En el compás solo viven marcas de práctica local. Las marcas de partitura/canción viven en sección.
  const BAR_PRACTICE_MARK_TYPES = new Set(["loopStart", "loopEnd", "practiceStart"]);

  function isBarPracticeMark(mark) {
    return BAR_PRACTICE_MARK_TYPES.has(String(mark?.type || ""));
  }

  function marksForBar(sectionKey, barIndex) {
    return readNavigationMarks().filter((mark) => {
      return isBarPracticeMark(mark)
        && String(mark.section || "") === String(sectionKey || "")
        && Number(mark.bar || 0) === Number(barIndex || 0);
    });
  }

  function sectionMarks(sectionKey) {
    return readNavigationMarks().filter((mark) => {
      return !isBarPracticeMark(mark) && String(mark.section || "") === String(sectionKey || "");
    });
  }

  function readStructurePartMetaMap() {
    const map = {};
    try {
      const raw = JSON.parse(localStorage.getItem("s936_suitepro_structure_v4") || "{}");
      const parts = Array.isArray(raw?.draft?.parts) ? raw.draft.parts : [];
      parts.forEach((part, index) => {
        const key = String(part.section || part.key || "");
        if (!key) return;
        if (!map[key]) {
          map[key] = {
            repeat: Math.max(1, Number(part.repeat) || 1),
            navMark: String(part.navMark || ""),
            label: part.label || part.name || key,
            index
          };
        }
      });
    } catch(_) {}
    return map;
  }

  function decorateArrangementWithStructureMeta(arrangement) {
    const meta = readStructurePartMetaMap();
    return (Array.isArray(arrangement) ? arrangement : []).map((part) => {
      const key = String(part?.section || "");
      const m = meta[key] || {};
      return Object.assign({}, part, {
        repeat: Math.max(1, Number(part?.repeat || m.repeat) || 1),
        navMark: part?.navMark || m.navMark || "",
        label: part?.label || m.label || part?.section
      });
    });
  }

  function sectionRepeatCount(sectionKey) {
    const meta = readStructurePartMetaMap();
    return Math.max(1, Number(meta[String(sectionKey || "")]?.repeat) || 1);
  }

  function sectionNavLabel(navMark) {
    switch (String(navMark || "")) {
      case "segno": return "𝄋 Segno";
      case "coda": return "𝄌 Coda";
      case "fine": return "Fine";
      case "dacapo": return "Da Capo";
      case "dalsegno": return "Dal Segno";
      case "bis": return "Bis";
      default: return "";
    }
  }

  function expandSectionRepeatsInSteps(steps) {
    const list = Array.isArray(steps) ? steps : [];
    if (!list.length) return list;
    const out = [];
    let i = 0;
    while (i < list.length) {
      const section = String(list[i]?.section || "");
      let j = i + 1;
      while (j < list.length && String(list[j]?.section || "") === section) j++;
      const chunk = list.slice(i, j);
      const times = Math.max(1, sectionRepeatCount(section));
      for (let r = 0; r < times; r++) {
        chunk.forEach(step => out.push(Object.assign({}, step, {
          sectionRepeatTurn: r + 1,
          sectionRepeatTotal: times
        })));
      }
      i = j;
    }
    return out;
  }


  function renderNavigationBadges(marks) {
    const wrap = document.createElement("div");
    wrap.className = "s936-ch-bar-nav";
    marks.forEach((mark) => {
      const info = navInfo(mark.type);
      const badge = document.createElement("span");
      badge.className = "s936-ch-nav-badge " + (info.cls || "");
      badge.dataset.navType = mark.type || "";
      badge.textContent = formatNavigationMark(mark);
      badge.title = (mark.partLabel || mark.section || "") + " · compás " + ((Number(mark.bar) || 0) + 1);
      wrap.appendChild(badge);
    });
    return wrap;
  }

  function writeNavigationMarks(marks) {
    const clean = Array.isArray(marks) ? marks : [];
    try {
      localStorage.setItem(NAV_KEY, JSON.stringify({
        version: "navigation-v1-cambio24",
        updatedAt: new Date().toISOString(),
        marks: clean
      }));
    } catch(_) {}
    try {
      const rawStruct = JSON.parse(localStorage.getItem("s936_suitepro_structure_v4") || "{}");
      if (rawStruct && typeof rawStruct === "object") {
        if (!rawStruct.draft || typeof rawStruct.draft !== "object") rawStruct.draft = {};
        rawStruct.draft.navigation = clean;
        localStorage.setItem("s936_suitepro_structure_v4", JSON.stringify(rawStruct));
      }
    } catch(_) {}
    try {
      window.dispatchEvent(new CustomEvent("studio936:chart-navigation-changed", { detail: { marks: clean } }));
    } catch(_) {}
  }

  function upsertNavigationMark(sectionKey, barIndex, type, repeats) {
    const marks = readNavigationMarks().filter((mark) => {
      return !(String(mark.section || "") === String(sectionKey || "")
        && Number(mark.bar || 0) === Number(barIndex || 0)
        && String(mark.type || "") === String(type || ""));
    });
    marks.push({
      id: "nav-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      section: sectionKey,
      partLabel: sectionKey,
      bar: Number(barIndex) || 0,
      type,
      repeats: Math.max(2, Math.min(8, Number(repeats) || 2)),
      source: "chart-practice-menu-cambio24",
      createdAt: new Date().toISOString()
    });
    marks.sort((a, b) => String(a.section).localeCompare(String(b.section)) || Number(a.bar || 0) - Number(b.bar || 0));
    writeNavigationMarks(marks);
  }

  function clearNavigationMarksForBar(sectionKey, barIndex) {
    writeNavigationMarks(readNavigationMarks().filter((mark) => {
      return !(String(mark.section || "") === String(sectionKey || "")
        && Number(mark.bar || 0) === Number(barIndex || 0));
    }));
  }

  function clearPracticeLoopMarks(sectionKey) {
    writeNavigationMarks(readNavigationMarks().filter((mark) => {
      return !(String(mark.section || "") === String(sectionKey || "")
        && ["loopStart", "loopEnd"].includes(String(mark.type || "")));
    }));
  }

  function clearPracticeMarks(sectionKey) {
    writeNavigationMarks(readNavigationMarks().filter((mark) => {
      return !(String(mark.section || "") === String(sectionKey || "")
        && ["loopStart", "loopEnd", "practiceStart"].includes(String(mark.type || "")));
    }));
  }

  function setPracticeStartMark(sectionKey, barIndex) {
    const marks = readNavigationMarks().filter((mark) => {
      return !(String(mark.section || "") === String(sectionKey || "")
        && String(mark.type || "") === "practiceStart");
    });
    marks.push({
      id: "practiceStart:" + String(sectionKey || "") + ":" + Number(barIndex || 0),
      section: sectionKey || "",
      bar: Number(barIndex) || 0,
      type: "practiceStart",
      repeats: 1,
      createdAt: Date.now()
    });
    writeNavigationMarks(marks);
  }

  function applyBarRhythmPreset(sectionKey, barIndex, preset) {
    if (preset === "hitHold") {
      saveBeatRhythm(sectionKey, barIndex, 0, "hit");
      [1, 2, 3].forEach((b) => saveBeatRhythm(sectionKey, barIndex, b, "hold"));
      return;
    }
    if (preset === "restBar") {
      [0, 1, 2, 3].forEach((b) => saveBeatRhythm(sectionKey, barIndex, b, "rest"));
      return;
    }
    if (preset === "repeatBar") {
      [0, 1, 2, 3].forEach((b) => {
        saveBeat(sectionKey, barIndex, b, "");
        saveBeatRhythm(sectionKey, barIndex, b, "");
      });
      return;
    }
    if (preset === "clearRhythm") {
      [0, 1, 2, 3].forEach((b) => saveBeatRhythm(sectionKey, barIndex, b, ""));
      return;
    }
  }

  function closeBarContextMenus() {
    document.querySelectorAll(".s936-bar-menu,.s936-bar-menu-overlay").forEach((el) => el.remove());
  }

  function showBarContextMenu(event, { sectionKey, barIndex, onRerender }) {
    closeBarContextMenus();

    const overlay = document.createElement("div");
    overlay.className = "s936-bar-menu-overlay";
    overlay.onclick = closeBarContextMenus;

    const menu = document.createElement("div");
    menu.className = "s936-bar-menu s936-bar-menu-practice-mini";
    menu.onclick = (e) => e.stopPropagation();

    const title = document.createElement("div");
    title.className = "s936-bar-menu-title";
    title.innerHTML = `<span>Práctica · C${Number(barIndex) + 1}</span><small>${sectionKey}</small>`;
    menu.appendChild(title);

    const grid = document.createElement("div");
    grid.className = "s936-bar-menu-grid";

    function addButton(label, fn, cls, titleText) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      if (cls) btn.className = cls;
      if (titleText) btn.title = titleText;
      btn.onclick = () => {
        try { fn(); } catch (error) { console.error("Chart practice menu action failed:", error); }
        closeBarContextMenus();
        onRerender?.();
      };
      grid.appendChild(btn);
    }

    addButton("▶ Desde aquí", () => setPracticeStartMark(sectionKey, barIndex), "", "Empieza la práctica desde este compás.");
    addButton("Loop In", () => upsertNavigationMark(sectionKey, barIndex, "loopStart", 2), "", "Marca inicio de loop de práctica.");
    addButton("Loop Out", () => upsertNavigationMark(sectionKey, barIndex, "loopEnd", 2), "", "Marca final de loop de práctica.");
    addButton("Limpiar", () => clearPracticeMarks(sectionKey), "danger", "Quita loop inicio, loop final y practicar desde aquí.");

    menu.appendChild(grid);
    document.body.append(overlay, menu);

    const rect = event?.target?.getBoundingClientRect?.();
    const preferredX = rect ? rect.left : (event.clientX || 8);
    const preferredY = rect ? rect.bottom + 8 : (event.clientY || 8);
    const x = Math.min(Math.max(8, preferredX), window.innerWidth - 250);
    const y = Math.min(Math.max(8, preferredY), window.innerHeight - 170);
    menu.style.left = x + "px";
    menu.style.top = y + "px";
  }

  // ─── RENDER COMPÁS ───────────────────────────────────────────────────────

  // ─── CAMBIO 45: LYRICS POR COMPÁS EN CHART ─────────────────────────────
  const SECTION_LYRICS_KEY = "s936_section_lyrics_v1";

  function readSectionLyricsStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(SECTION_LYRICS_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch(_) {
      return {};
    }
  }

  function lyricForBar(sectionKey, barIndex) {
    try {
      const store = readSectionLyricsStore();
      const sec = store[sectionKey] || {};
      const lines = sec.lines || sec.bars || {};
      const beats = sec.beats || {};
      const durations = sec.durations || {};
      const barBeats = beats[String(barIndex)] || beats[barIndex] || null;
      const beatList = [0, 1, 2, 3].map((beat) => String((barBeats && (barBeats[String(beat)] || barBeats[beat])) || "").trim());
      const barDurations = durations[String(barIndex)] || durations[barIndex] || {};
      const durationList = [0, 1, 2, 3].map((beat) => Math.max(1, Math.min(4, Number((barDurations && (barDurations[String(beat)] || barDurations[beat])) || 1))));
      const text = String(lines[String(barIndex)] || lines[barIndex] || beatList.filter(Boolean).join(" ") || "").trim();
      return { text, beats: beatList, durations: durationList };
    } catch(_) {
      return { text: "", beats: ["", "", "", ""], durations: [1,1,1,1] };
    }
  }


  function buildLyricElement(sectionKey, barIndex) {
    const lyricData = lyricForBar(sectionKey, barIndex);
    if (!lyricData || !lyricData.text) return null;
    const lyricEl = document.createElement("div");
    lyricEl.className = "s936-ch-lyric-line";
    lyricEl.title = lyricData.text;
    const hasBeatLyrics = Array.isArray(lyricData.beats) && lyricData.beats.some(Boolean);
    if (hasBeatLyrics) {
      const grid = document.createElement("div");
      grid.className = "s936-ch-lyric-beats";

      // Cambio 52: si una palabra dura varios tiempos (2T/3T/4T), los tiempos que
      // cubre deben "pertenecer" a esa palabra para el resaltado tipo karaoke,
      // igual que el acorde sostenido ya hace con activeChordInBar.
      let ownerBeat = null;
      let ownerDur = 0;
      const owners = [0, 1, 2, 3].map((beat) => {
        const val = String(lyricData.beats[beat] || "").trim();
        if (val) {
          ownerBeat = beat;
          ownerDur = Math.max(1, Math.min(4, Number(lyricData.durations?.[beat] || 1)));
        }
        const withinSustain = ownerBeat !== null && (beat - ownerBeat) < ownerDur;
        return withinSustain ? ownerBeat : beat;
      });

      [0, 1, 2, 3].forEach((beat) => {
        const span = document.createElement("span");
        const value = String(lyricData.beats[beat] || "").trim();
        const dur = Math.max(1, Math.min(4, Number(lyricData.durations?.[beat] || 1)));
        span.className = "s936-ch-lyric-beat" + (value ? " has-text" : "") + (dur > 1 ? " is-long" : "");
        span.dataset.dur = dur > 1 ? (dur + "T") : "";
        // Cambio 51: coordenadas del tiempo para poder resaltar esta palabra exacta durante Play (karaoke).
        span.dataset.section = sectionKey;
        span.dataset.bar = String(barIndex);
        span.dataset.beat = String(beat);
        // Cambio 52: a qué tiempo "pertenece" este beat para el resaltado (sostenido de palabra).
        span.dataset.owner = String(owners[beat]);
        span.textContent = value;
        grid.appendChild(span);
      });
      lyricEl.appendChild(grid);
    } else {
      lyricEl.textContent = lyricData.text;
    }
    return lyricEl;
  }



  function renderBar({ barIndex, sectionKey, beatsData, rhythmData, barInfo, inst, voicingLibrary, onRerender, navMarks }) {
    const bar = document.createElement("div");
    bar.className = "s936-ch-bar" + (barIndex === 0 ? " s936-cb-open" : "");
    bar.dataset.section = sectionKey;
    bar.dataset.bar = barIndex;

    const head = document.createElement("div");
    head.className = "s936-ch-bar-head";
    head.title = "Cambio 26: clic para práctica local de este compás.";
    head.tabIndex = 0;
    head.addEventListener("click", (event) => {
      event.stopPropagation();
      showBarContextMenu(event, { sectionKey, barIndex, onRerender });
    });
    head.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        showBarContextMenu(event, { sectionKey, barIndex, onRerender });
      }
    });
    const num = document.createElement("span");
    num.className = "s936-ch-num";
    num.textContent = barIndex + 1;
    head.appendChild(num);

    if (Array.isArray(navMarks) && navMarks.length) {
      bar.classList.add("has-nav");
      navMarks.forEach((mark) => {
        if (mark?.type) bar.classList.add("nav-" + String(mark.type));
      });
      head.appendChild(renderNavigationBadges(navMarks));
    }

    const fig = document.createElement("span");
    fig.className = "s936-ch-bar-fig s936-ch-bar-note-trigger";
    fig.title = "Práctica del compás";
    fig.innerHTML = noteSVG(rhythmFig(barInfo?.totalBars || 1)) || "♪";
    head.appendChild(fig);
    bar.appendChild(head);

    const beatsRow = document.createElement("div");
    beatsRow.className = "s936-ch-beats";
    beatsRow.dataset.guide = sectionKey + "/" + barIndex; // aquí caen los acordes sugeridos por la melodía

    // Cambio 26:
    // El acorde sostenido debe seguir el último acorde explícito dentro del compás.
    // Ejemplo: beat 1 = C, beat 3 = F → beat 2 sostiene C y beat 4 sostiene F.
    let activeChordInBar = beatsData[barIndex + "_0"] || barInfo?.chord?.name || "";
    for (let b = 0; b < 4; b++) {
      const bKey = barIndex + "_" + b;
      let bVal = beatsData[bKey] || "";

      if (b === 0 && !bVal && barInfo?.chord) { // repetido o no, el compás muestra su acorde
        bVal = barInfo.chord?.name || "";
      }

      const inheritedForThisBeat = bVal ? "" : activeChordInBar;
      const savedRhythm = rhythmData[bKey];
      let rhythmMode = savedRhythm || defaultRhythmForBeat({ beatVal: bVal, beatIndex: b, barInfo });

      if ((!savedRhythm || savedRhythm === "repeat") && b > 0 && !bVal && inheritedForThisBeat) {
        rhythmMode = "hold";
      }
      if (rhythmMode === "repeat" || (b === 0 && bVal && rhythmMode === "empty")) rhythmMode = bVal ? "hit" : "empty"; // el % ya no se usa

      beatsRow.appendChild(renderBeat(
        sectionKey, barIndex, b, bVal, inst, voicingLibrary, onRerender, rhythmMode, inheritedForThisBeat
      ));

      if (bVal) {
        activeChordInBar = bVal;
      }
    }
    bar.appendChild(beatsRow);

    const lyricEl = buildLyricElement(sectionKey, barIndex);
    if (lyricEl) bar.appendChild(lyricEl);

    return bar;
  }


  // ─── FALLBACK CAMBIO 3: LEER BORRADOR DE ESTRUCTURA ──────────────────────
  function readStructureDraftSnapshot() {
    try {
      const raw = JSON.parse(localStorage.getItem("s936_suitepro_structure_v4") || "{}");
      const draft = raw?.draft && typeof raw.draft === "object" ? raw.draft : {};
      const parts = Array.isArray(draft.parts) ? draft.parts : [];
      const clones = draft.clones && typeof draft.clones === "object" ? draft.clones : {};
      const meta = draft.meta || {};
      if (!parts.length) return null;
      // Cambio 239: verificar si es canción nueva para no generar acordes por defecto
      const mainProject = JSON.parse(localStorage.getItem("studio936ComposerV25SongStructure") || "{}");
      const isNewSong = !!mainProject.isNewSong;
      const arrangement = parts.map((part, idx) => ({
        section: part.section || part.key || ("section" + (idx + 1)),
        label: part.label || part.name || part.section || ("Parte " + (idx + 1)),
        bars: Math.max(1, Number(part.bars) || 4),
        repeat: Math.max(1, Number(part.repeat) || 1),
        navMark: part.navMark || "",
        _source: "structure-draft"
      }));
      const sections = {};
      arrangement.forEach((part) => {
        const sectionKey = part.section;
        // Owner: "compongo una sección a mano en el editor y no se ve
        // en Vista Continua" -- BUG DE RAÍZ: este código buscaba los
        // acordes en part.items, pero "part" es la entrada mapeada de
        // arriba (arrangement.map), que nunca tuvo ese campo -- los
        // acordes reales que el editor de Estructura guarda al
        // "+ Añadir Sección" viven en draft.clones[sección].items, un
        // lugar completamente distinto que este código nunca miraba.
        // Por eso una sección compuesta a mano seguía mostrando
        // acordes de relleno (o "—" en canción nueva) en vez de lo que
        // realmente se escribió.
        const existing = clones[sectionKey] && Array.isArray(clones[sectionKey].items) ? clones[sectionKey].items : null;
        if (existing && existing.length) {
          sections[sectionKey] = existing.map((item) => ({
            name: item.name || item.chord || item.label || "C",
            bars: Math.max(1, Number(item.bars) || 1),
            bass: item.bass || "",
            notes: item.notes || "",
            voicings: item.voicings || {}
          }));
          return;
        }
        sections[sectionKey] = isNewSong ? [] : defaultSectionChordsForChart(sectionKey, part.bars);
      });
      return {
        arrangement,
        edState: {
          title: meta.title || "Borrador de Estructura",
          style: meta.style || "",
          bpm: meta.bpm || "",
          instrument: localStorage.getItem("s936_chart_inst_v1") || "piano",
          sections,
          voicingLibrary: {}
        }
      };
    } catch (error) {
      console.warn("Studio936 Chart fallback draft failed:", error);
      return null;
    }
  }

  function defaultSectionChordsForChart(sectionKey, bars) {
    const key = String(sectionKey || "").toLowerCase();
    let progression;
    if (key.includes("pre")) progression = ["F", "G"];
    else if (key.includes("chorus") || key.includes("coro")) progression = ["C", "G", "Am", "F"];
    else if (key.includes("bridge") || key.includes("puente") || key.includes("solo")) progression = ["Am", "F", "C", "G"];
    else if (key.includes("outro")) progression = ["C"];
    else if (key.includes("intro")) progression = ["C", "G"];
    else progression = ["C", "G", "Am", "F"];

    const totalBars = Math.max(1, Number(bars) || 4);
    const each = Math.max(1, Math.floor(totalBars / progression.length));
    const items = progression.map((name) => ({ name, bars: each }));
    const used = items.reduce((sum, item) => sum + item.bars, 0);
    if (used < totalBars && items.length) items[items.length - 1].bars += (totalBars - used);
    if (used > totalBars && items.length) items[items.length - 1].bars = Math.max(1, items[items.length - 1].bars - (used - totalBars));
    return items;
  }

  // ─── RENDER PRINCIPAL ─────────────────────────────────────────────────────
  function render({ container, instrument, onChordEdit } = {}) {
    if (!container) return;
    installStyles();
    stopChartRhythmConsole({ stopAudio: false, stopBridge: false, preserveResume: true });
    // Cambio 5: si el panel todavía no está pegado al DOM, reintentar un ciclo después.
    if (!container.isConnected && !container.dataset.s936ChartDeferred) {
      container.dataset.s936ChartDeferred = "1";
      setTimeout(() => {
        delete container.dataset.s936ChartDeferred;
        render({ container, instrument, onChordEdit });
      }, 0);
      return;
    }
    const scrolled = []; for (let p = container; p && p !== document.documentElement; p = p.parentElement) if (p.scrollTop) scrolled.push([p, p.scrollTop]);
    if (scrolled.length) Promise.resolve().then(() => scrolled.forEach(([p, y]) => { p.scrollTop = y; }));
    container.innerHTML = "";
    setTimeout(() => window.dispatchEvent(new CustomEvent("studio936:chart-drawn")), 0);
    // Cambio 32: sin tracker temporal visible en el Chart.
    _activeBarEl = null;
    _activeBeatEl = null;
    _activeLyricWordEl = null; // Cambio 51: limpiar palabra karaoke al re-renderizar

    const inst = normalizeChartInstrumentId(instrument || getMainSelectedChartInstrument() || _chartInstrument || "piano");
    _chartInstrument = inst;
    try { localStorage.setItem("s936_chart_inst_v1", inst); } catch(_) {}
    bindMainInstrumentController(container, onChordEdit);

    const bridge = window.Studio936AppBridge;
    const draftFallback = readStructureDraftSnapshot();

    let arrangement = [];
    let edState = {};
    // Cambio 422: BUG DE RAÍZ encontrado — bridge.getArrangement() (que
    // se probaba PRIMERO) en realidad llama a Arrangement.getArrangementState(),
    // un sistema viejo y completamente separado (v25, previo a todo Suite
    // Pro / Arreglo de la Canción). Como esa función vieja casi siempre
    // devuelve ALGO (aunque sea data vieja/de prueba), el chequeo de
    // abajo ("si está vacío, usar el borrador de Estructura") nunca se
    // disparaba — el Chart terminaba usando SIEMPRE los datos viejos del
    // v25, nunca los reales de Arreglo de la Canción. Por eso el Chart
    // mostraba una lista de secciones distinta (más corta, con
    // "fantasmas" como "Coro final") a la real. Se invierte la
    // prioridad: ahora se usa PRIMERO el borrador real de Estructura
    // (readStructureDraftSnapshot, la única fuente de verdad real que
    // usa Val) — el bridge viejo queda como último recurso, solo para
    // el caso borde de una canción recién empezada sin ningún dato
    // guardado todavía en Estructura.
    if (draftFallback?.arrangement?.length) {
      arrangement = draftFallback.arrangement;
      edState = draftFallback.edState || {};
    } else if (bridge) {
      arrangement = bridge.getArrangement?.() || [];
      edState = bridge.getEditorState?.() || {};
    }

    // Cambio 3 (ya no hace falta el fallback de acá — se resolvió arriba,
    // se deja el chequeo por las dudas de que arrangement quede vacío
    // igual en algún caso borde).
    if (!Array.isArray(arrangement) || !arrangement.length) {
      arrangement = draftFallback?.arrangement || [];
    }
    arrangement = decorateArrangementWithStructureMeta(arrangement);
    arrangement.forEach((item, i) => { item._key = computeSectionInstanceKey(arrangement, i); });

    // Cambio 386: se guarda la lista COMPLETA (sin filtrar) a nivel de
    // módulo — el popover de Zoom la necesita siempre entera, para poder
    // volver a prender secciones que ya están apagadas/filtradas. Antes
    // el popover leía los labels ya dibujados en el DOM, que después del
    // filtro solo tenían las secciones visibles — no había forma de
    // volver a prender las apagadas.
    _lastFullArrangementForZoomPicker = arrangement.map((item) => ({
      section: item.section, key: item._key,
      label: item.label || item.section || "",
      type: item.type || item.section || ""
    }));

    // Cambio 29: modo Zoom sección. El panel izquierdo decide la sección;
    // el Chart filtra la hoja electrónica sin duplicar consola.
    // Cambio 384: ahora puede ser 1 o 2 secciones (.sections, array).
    const focus = readFocusSection();
    if (focus) {
      arrangement = arrangement.filter((item) => item && focus.keys.includes(item._key));
    }

    if (!edState || typeof edState !== "object") edState = {};
    if (!edState.sections || !Object.keys(edState.sections || {}).length) {
      edState = Object.assign({}, draftFallback?.edState || {}, edState, {
        sections: edState.sections && Object.keys(edState.sections).length ? edState.sections : (draftFallback?.edState?.sections || {}),
        voicingLibrary: edState.voicingLibrary || draftFallback?.edState?.voicingLibrary || {}
      });
    }

    const sections = edState.sections || {};
    noteHeldBars(sections);
    const voicingLibrary = edState.voicingLibrary || {};

    if (!arrangement.length) {
      // Owner: "para canciones nuevas no me lleva al Composer para poder
      // editar y componer" (Val) -- una canción nueva no debería aterrizar
      // en un mensaje muerto apuntando a otro módulo; el Editor grande de
      // Voz (suite-pro-pentagram.js) ya sabe crear la primera sección
      // ("+ Añadir Sección"), así que es ahí donde nace la canción.
      const wrap = document.createElement("div");
      wrap.style.cssText = "padding:32px;text-align:center;";
      const p = document.createElement("p");
      p.style.cssText = "color:rgba(255,255,255,.4);font-size:.7rem;margin:0 0 14px;";
      p.textContent = "Todavía no hay ninguna sección en esta canción.";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "🎼 Abrir el Editor y componer";
      btn.style.cssText = "background:rgba(37,99,235,.18);color:#60a5fa;border:1px solid rgba(37,99,235,.45);border-radius:8px;padding:10px 18px;font-size:.75rem;font-weight:700;cursor:pointer;";
      btn.onclick = () => { try { window.Studio936Pentagram?.openBigEditor?.(null, 0, null); } catch(_) {} };
      wrap.append(p, btn);
      container.appendChild(wrap);
      return;
    }

    const totalBars = arrangement.reduce((acc, item) => {
      return acc + (sections[item.section] || []).reduce((s, c) => s + (Number(c.bars) || 1), 0);
    }, 0);

    const head = document.createElement("div");
    head.className = "s936-ch-head";

    const info = document.createElement("div");
    const titleEl = document.createElement("div");
    titleEl.className = "s936-ch-title";
    titleEl.textContent = edState.title || edState.style || "Canción";
    const metaEl = document.createElement("div");
    metaEl.className = "s936-ch-meta";
    // Cambio 71 (via Structure): versión visible del Chart, para confirmar de
    // un vistazo si el navegador corre esta versión o una anterior en caché.
    metaEl.textContent = (edState.style || "") + (edState.bpm ? " · " + edState.bpm + " BPM" : "") + " · " + totalBars + " comp. · CHART CAMBIO 105";

    // Cambio 441: "✎ Editar secciones" se mudó acá desde el menú "⋮" de
    // la barra de Chart (Val: "no va allí, la pones en el Header de
    // Bloque debajo del título de la canción"). metaRow envuelve el
    // texto de metadatos + este ícono, para poder agregar más íconos a
    // este sector en el futuro sin reestructurar de nuevo (Val: "vamos
    // a poner más íconos en ese sector").
    const metaRow = document.createElement("div");
    metaRow.className = "s936-ch-meta-row";
    const editSectionsBtn = document.createElement("button");
    editSectionsBtn.type = "button";
    editSectionsBtn.className = "s936-ch-meta-icon-btn";
    editSectionsBtn.textContent = "✎";
    editSectionsBtn.title = "Editar secciones (abre Compose)";
    editSectionsBtn.onclick = (e) => { e.stopPropagation(); openComposeExpanded(); };
    metaRow.append(metaEl, editSectionsBtn);

    const focusNow = readFocusSection();
    if (focusNow?.sections?.length) {
      const focusEl = document.createElement("div");
      focusEl.className = "s936-ch-meta focus";
      const names = focusNow.sections.map((s, i) => (focusNow.labels && focusNow.labels[i]) || (i === 0 ? focusNow.label : "") || s).filter(Boolean);
      focusEl.textContent = "Zoom sección" + (focusNow.sections.length > 1 ? "es" : "") + ": " + names.join(" + ");
      info.append(titleEl, metaRow, focusEl);
    } else {
      info.append(titleEl, metaRow);
    }

    // Owner: "en la parte derecha hay letrero que dice Modo guitarra,
    // quitarlos" -- este badge era solo informativo (mostraba el mismo
    // instrumento que ya se ve en el selector "Guitar"/"Piano" de
    // arriba, en el header de la canción) -- redundante, se saca. El
    // toggle real (Vista: Continua/Bloques) es el único que queda acá.
    const instWrap = document.createElement("div");
    instWrap.className = "s936-ch-inst-wrap main-controlled";

    // Cambio 260 (paso 1): alternar entre la vista de siempre (bloques
    // apilados) y la vista nueva (línea continua, solo lectura por ahora).
    // No reemplaza nada — es una vista alterna, reversible con un clic,
    // sin tocar el camino de código que ya funciona.
    // Owner, por voz: "al lado donde dice lineal o chart, eso debería ser
    // un iconito, no me debería ser esto [el texto]... la vista, cambiar
    // de vista, con un icono, como una matriz de charts y la matriz de
    // lineal tipo DAW" (Val) -- el botón de texto "Vista: Continua/
    // Bloques" se reemplaza por dos íconos (grilla = Bloques, líneas =
    // Continua/DAW), el activo resaltado.
    const viewToggleWrap = document.createElement("div");
    viewToggleWrap.className = "s936-ch-viewtoggle";
    const ICON_GRID = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none"><rect x="1" y="1" width="6" height="6" rx="1.2" fill="currentColor"/><rect x="9" y="1" width="6" height="6" rx="1.2" fill="currentColor"/><rect x="1" y="9" width="6" height="6" rx="1.2" fill="currentColor"/><rect x="9" y="9" width="6" height="6" rx="1.2" fill="currentColor"/></svg>';
    const ICON_LINEAR = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none"><rect x="1" y="2" width="14" height="2.4" rx="1.2" fill="currentColor"/><rect x="1" y="6.8" width="14" height="2.4" rx="1.2" fill="currentColor"/><rect x="1" y="11.6" width="14" height="2.4" rx="1.2" fill="currentColor"/></svg>';
    function setContinuousView(on) {
      if (_chartContinuousViewOn === on) return;
      _chartContinuousViewOn = on;
      if (!_chartContinuousViewOn && _contPlayheadCleanup) {
        try { _contPlayheadCleanup(); } catch(_) {}
        _contPlayheadCleanup = null;
        if (_contPlayheadRAF) { try { cancelAnimationFrame(_contPlayheadRAF); } catch(_) {} _contPlayheadRAF = null; }
      }
      render({ container, instrument, onChordEdit });
    }
    const blocksViewBtn = document.createElement("button");
    blocksViewBtn.type = "button";
    blocksViewBtn.className = "s936-ch-viewtoggle-btn" + (!_chartContinuousViewOn ? " is-active" : "");
    blocksViewBtn.innerHTML = ICON_GRID;
    blocksViewBtn.title = "Vista por secciones: para leer, tocar y practicar";
    blocksViewBtn.onclick = () => setContinuousView(false);
    const linearViewBtn = document.createElement("button");
    linearViewBtn.type = "button";
    linearViewBtn.className = "s936-ch-viewtoggle-btn" + (_chartContinuousViewOn ? " is-active" : "");
    linearViewBtn.innerHTML = ICON_LINEAR;
    linearViewBtn.title = "Vista lineal: para grabar y armar";
    linearViewBtn.onclick = () => setContinuousView(true);
    viewToggleWrap.append(blocksViewBtn, linearViewBtn);
    instWrap.appendChild(viewToggleWrap);

    // Owner, por voz: "ahí hay un header que repite la canción, la
    // canción ya la tenemos arriba... eso no se requiere, quítalo. Ahí
    // había un icono para editar las secciones... ya no lo necesitamos
    // ahí [pero] tenerlas comentadas para el futuro" (Val) -- el nombre de
    // la canción y el ícono "✎ Editar secciones" quedaban repetidos acá
    // (el nombre real ya vive arriba, en el header principal del DAW). Se
    // deja de mostrar esta fila (título + meta + ícono) -- el código que
    // la arma (info/titleEl/metaRow/editSectionsBtn más arriba) se deja
    // intacto, sin usar, por si alguna de estas piezas hace falta de
    // nuevo más adelante.
    instWrap.style.marginLeft = "auto";
    if (window.Studio936Secciones) { const strip = window.Studio936Secciones.bar(keyed(_lastFullArrangementForZoomPicker)); strip.scrollLeft = 0; head.append(strip); }
    head.append(instWrap);
    container.appendChild(head);
    // Owner: "los botones del DAW deberían estar siempre ahí metidos,
    // abajo no arriba, como parte de los controles... está muy feo [la
    // barra de Figura flotando arriba del todo]" (Val) -- la barra
    // flotante de Figura/duración (suite-pro-pentagram.js) se re-ancla acá,
    // pegada a este mismo header de Vista Continua, en vez de flotar suelta
    // cerca de la barra superior del DAW.
    try { window.Studio936Pentagram?.dockFiguresToolbar?.(instWrap); } catch(_) {}

    // Cambio 24: los controles de práctica viven en la Mini consola sesión del panel izquierdo.
    // El Chart queda limpio como partitura/tablatura electrónica; conserva las funciones públicas
    // startChartRhythmConsole/stopChartRhythmConsole para que la consola izquierda las invoque.
    const body = document.createElement("div");
    body.className = "s936-ch-body";
    const sectionBars = getSectionBars();
    const COLS = container.clientWidth && container.clientWidth < 620 ? 2 : 4;

    // Cambio 260 (paso 1 — vista continua, solo lectura): interruptor
    // seguro, no toca la lógica del bucle de siempre. Si la vista continua
    // NO está activa, todo sigue exactamente igual que antes.
    // Cambio 377: barra mini de controles por sección, en la posición
    // cero de cada bloque de Vista Continua (antes del primer acorde).
    // Reusa la MISMA lógica que ya existe en este archivo para Play/Loop
    // (startChartSectionPractice) y Zoom (setFocusSection/clearFocusSection
    // /readFocusSection) — nada nuevo, solo un acceso más corto sin abrir
    // el Docker. "Editar" sí abre el Docker (Compose/Estructura) a
    // propósito: el listado real de secciones en formato chip, con
    // tiempos/compases, ya vive ahí — Val pidió representarlo distinto,
    // no reconstruirlo.
    // Cambio 384: selector de chips para el Zoom — Val pidió poder elegir
    // 1 o 2 secciones (no solo la actual) para verlas juntas en el Chart.
    // Junta la lista de secciones reales desde los labels ya dibujados en
    // pantalla (dataset.section), arma un popover con chips
    // seleccionables (máximo 2) y aplica con setFocusSection([...]).
    // Cambio 418: reintento robusto — antes esperaba un único setTimeout
    // de 150ms para que existiera el interruptor "+ Crear Sección"
    // dentro de Compose/Estructura, pero abrir el Docker + montar
    // Compose + montar Estructura puede tardar más que eso (hay
    // transiciones CSS de por medio) — el clic llegaba antes de que el
    // elemento existiera, y no pasaba nada. Ahora reintenta cada 100ms
    // hasta 2 segundos, en vez de un solo intento a ciegas.
    // Cambio 419: BUG real encontrado — openArea("compose") deja el
    // Docker en estado "is-open" pero VISUALMENTE COLAPSADO (solo la
    // barra angosta, ver Cambio 361: "arranca colapsado"). El formulario
    // SÍ se crea en el DOM (por eso el clic al interruptor funcionaba
    // "en teoría"), pero el panel entero queda escondido — nadie lo
    // llega a ver. Se fuerza a expandirse quitándole la clase de
    // colapsado directamente, en vez de depender del hover real (que acá
    // no existe, porque esto se dispara por clic, no por mouse encima).
    function openComposeExpanded() {
      try {
        if (window.Studio936SuitePro?.openArea) window.Studio936SuitePro.openArea("compose");
      } catch(_) {}
      setTimeout(() => {
        document.getElementById("s936SuitePro")?.classList.remove("s936-dock-collapsed");
      }, 30);
    }

    function clickAddSectionToggleWhenReady(triesLeft) {
      if (triesLeft <= 0) return;
      const toggle = document.querySelector("#s936SuitePro .s936-ckpt-add-toggle");
      if (toggle) {
        if (!toggle.classList.contains("open")) toggle.click();
        toggle.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      setTimeout(() => clickAddSectionToggleWhenReady(triesLeft - 1), 100);
    }

    function openZoomSectionPicker(anchorEl, currentSectionKey) {
      document.getElementById("s936-ch-zoom-picker")?.remove();

      const options = [];
      _lastFullArrangementForZoomPicker.forEach(({ section, key, label, type }) => {
        if (section) {
          const visualType = String(type || section || "").toLowerCase();
          options.push({
            section, key,
            label,
            color: SECTION_COLORS[visualType] || DEFAULT_SECTION_COLOR
          });
        }
      });
      if (!options.length) { alert("No hay secciones para elegir todavía."); return; }

      const focus = readFocusSection();
      // Cambio 386: modelo "filtro por excepción" — arrancan TODAS
      // encendidas (= sin filtro, se ve todo) salvo que ya haya un Zoom
      // aplicado antes, en cuyo caso refleja exactamente ese estado. Sin
      // límite de cuántas quedan prendidas.
      let selected = focus ? focus.keys.slice() : options.map((o) => o.key);

      const pop = document.createElement("div");
      pop.id = "s936-ch-zoom-picker";
      pop.className = "s936-ch-zoom-picker";

      const title = document.createElement("div");
      title.className = "s936-ch-zoom-picker-title";
      // Cambio 408: Val aclaró que esto no es un "Zoom" — es un filtro de
      // secciones. Se renombra el título para reflejar eso.
      title.textContent = "SECCIONES DE LA CANCIÓN";
      pop.appendChild(title);

      const subtitle = document.createElement("div");
      subtitle.className = "s936-ch-zoom-picker-subtitle";
      subtitle.textContent = "Prende o apaga las que quieres ver";
      pop.appendChild(subtitle);

      // Cambio 414: mensaje inline, pegado a la caja del popover, en vez
      // de un alert() nativo del navegador — Val pidió que los avisos
      // aparezcan cerca de donde está pasando la acción, no en un cartel
      // aparte arriba de la pantalla.
      const inlineNotice = document.createElement("div");
      inlineNotice.className = "s936-ch-zoom-picker-notice";
      inlineNotice.style.display = "none";
      pop.appendChild(inlineNotice);
      const showNotice = (msg) => {
        inlineNotice.textContent = msg;
        inlineNotice.style.display = "block";
      };

      const chipsWrap = document.createElement("div");
      chipsWrap.className = "s936-ch-zoom-picker-chips";
      // Cambio 416: reordenar arrastrando — se guarda acá el elemento
      // que se está arrastrando, para saber dónde soltarlo.
      let draggedChip = null;
      options.forEach(({ section, key, label, color }) => {
        const chip = document.createElement("div");
        chip.className = "s936-ch-zoom-chip-wrap";
        chip.draggable = true;
        chip.dataset.section = section; chip.dataset.key = key;

        chip.addEventListener("dragstart", (e) => {
          draggedChip = chip;
          chip.classList.add("is-dragging");
          e.dataTransfer.effectAllowed = "move";
        });
        chip.addEventListener("dragend", () => {
          chip.classList.remove("is-dragging");
          draggedChip = null;
        });
        chip.addEventListener("dragover", (e) => {
          e.preventDefault();
          if (!draggedChip || draggedChip === chip) return;
          const rect = chip.getBoundingClientRect();
          const after = (e.clientX - rect.left) > rect.width / 2;
          chipsWrap.insertBefore(draggedChip, after ? chip.nextSibling : chip);
        });
        chip.addEventListener("drop", (e) => {
          e.preventDefault();
          // Cambio 416: al soltar, el orden VISUAL actual de los chips ya
          // es el orden final — se manda tal cual al puente, que reusa
          // move() (la misma función de las flechitas ˄˅ de Arreglo de la
          // Canción) para aplicarlo de verdad al arreglo real.
          const newOrder = Array.from(chipsWrap.children).map((c) => c.dataset.section);
          try {
            window.dispatchEvent(new CustomEvent("studio936:reorder-sections-request", {
              detail: { orderedSections: newOrder, orderedKeys: Array.from(chipsWrap.children).map((c) => c.dataset.key) }
            }));
          } catch(_) {}
        });

        const chipBtn = document.createElement("button");
        chipBtn.type = "button";
        chipBtn.className = "s936-ch-zoom-chip" + (selected.includes(key) ? " is-selected" : "");
        chipBtn.textContent = label;
        chipBtn.style.setProperty("--chip-color", color);
        chipBtn.onclick = (e) => {
          e.stopPropagation();
          const idx = selected.indexOf(key);
          if (idx >= 0) selected.splice(idx, 1);
          else selected.push(key);
          // Cambio 416: antes esto indexaba por posición contra
          // options[i] — se rompía apenas se reordenaba con el arrastre
          // (el DOM ya no coincide con el orden original de options).
          // Ahora lee el section real de cada chip directo de su propio
          // dataset, sin depender del orden.
          chipsWrap.querySelectorAll(".s936-ch-zoom-chip-wrap").forEach((wrapEl) => {
            wrapEl.querySelector(".s936-ch-zoom-chip").classList.toggle("is-selected", selected.includes(wrapEl.dataset.key));
          });
          inlineNotice.style.display = "none";
        };
        chip.appendChild(chipBtn);

        // Cambio 417: se saca la ✕ fija — a Val no le gustaba ahí. Ahora
        // mantener presionado el chip (long-press, ~500ms) abre un
        // mini-menú con Editar/Eliminar pegado al chip mismo. El clic
        // normal (corto) sigue siendo el de siempre (prender/apagar el
        // filtro) — no se pisan entre sí.
        let pressTimer = null;
        let longPressFired = false;
        const openChipMenu = () => {
          document.getElementById("s936-ch-chip-menu")?.remove();
          const menu = document.createElement("div");
          menu.id = "s936-ch-chip-menu";
          menu.className = "s936-ch-chip-menu";

          const editItem = document.createElement("button");
          editItem.type = "button";
          editItem.className = "s936-ch-chip-menu-item";
          editItem.textContent = "✎ Editar";
          editItem.onclick = (e) => {
            e.stopPropagation();
            try {
              openComposeExpanded();
              window.dispatchEvent(new CustomEvent("studio936:edit-section-request", { detail: { section, key } }));
            } catch(_) {}
            menu.remove();
            pop.remove();
          };

          const delItem = document.createElement("button");
          delItem.type = "button";
          delItem.className = "s936-ch-chip-menu-item danger";
          delItem.textContent = "✕ Eliminar";
          delItem.onclick = (e) => {
            e.stopPropagation();
            try {
              window.dispatchEvent(new CustomEvent("studio936:delete-section-request", { detail: { section, key } }));
            } catch(_) {}
            menu.remove();
            pop.remove();
          };

          menu.append(editItem, delItem);
          document.body.appendChild(menu);
          const r = chip.getBoundingClientRect();
          menu.style.position = "fixed";
          menu.style.top = (r.bottom + 4) + "px";
          menu.style.left = r.left + "px";
          const closeMenu = (e) => {
            if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener("click", closeMenu, true); }
          };
          setTimeout(() => document.addEventListener("click", closeMenu, true), 0);
        };
        const startPress = () => {
          longPressFired = false;
          pressTimer = setTimeout(() => { longPressFired = true; openChipMenu(); }, 500);
        };
        const cancelPress = () => { clearTimeout(pressTimer); };
        chip.addEventListener("mousedown", startPress);
        chip.addEventListener("mouseup", cancelPress);
        chip.addEventListener("mouseleave", cancelPress);
        chip.addEventListener("touchstart", startPress, { passive: true });
        chip.addEventListener("touchend", cancelPress);

        // Cambio 418: además de mantener presionado, dejar el mouse
        // QUIETO encima del chip por 2 segundos (sin clic, sin arrastrar)
        // también abre el mismo menú — Val pidió esto como alternativa
        // más fácil, porque sostener y evitar que se dispare el arrastre
        // al mismo tiempo resultaba incómodo.
        let hoverTimer = null;
        chip.addEventListener("mouseenter", () => {
          hoverTimer = setTimeout(() => { longPressFired = true; openChipMenu(); }, 900);
        });
        chip.addEventListener("mouseleave", () => { clearTimeout(hoverTimer); });
        chip.addEventListener("mousedown", () => { clearTimeout(hoverTimer); }); // si empieza a arrastrar, se cancela el hover
        // Si el long-press ya abrió el menú, el click normal que sigue
        // (al soltar) no debe togglear el filtro por encima.
        chip.addEventListener("click", (e) => { if (longPressFired) e.stopPropagation(); }, true);

        chipsWrap.appendChild(chip);
      });
      pop.appendChild(chipsWrap);

      // Cambio 420: "+" ahora abre un MINI-FORMULARIO ahí mismo, inline
      // en el popover — Val pidió que no salte al panel viejo, sino que
      // los mismos 3 campos (Tipo/Nombre/Compases) aparezcan en esta
      // misma ventanita. Usa el puente studio936:create-section-request
      // para guardar de verdad — misma lógica real que ya usaba "+
      // Añadir" en Arreglo de la Canción, solo con esta entrada nueva.
      const PART_TYPE_OPTIONS = [
        ["intro", "Intro"], ["verse", "Verso"], ["verse1", "Verso 1"],
        ["verse2", "Verso 2"], ["verse3", "Verso 3"], ["verse4", "Verso 4"],
        ["prechorus", "Pre-coro"], ["chorus", "Coro"], ["bridge", "Puente"],
        ["interlude", "Interludio"], ["solo", "Solo"], ["outro", "Outro"],
        ["custom", "Personalizada"]
      ];
      const addForm = document.createElement("div");
      addForm.className = "s936-ch-zoom-addform";
      addForm.style.display = "none";

      const typeSelect = document.createElement("select");
      typeSelect.className = "s936-ch-zoom-addform-select";
      PART_TYPE_OPTIONS.forEach(([value, lbl]) => {
        const opt = document.createElement("option");
        opt.value = value; opt.textContent = lbl;
        typeSelect.appendChild(opt);
      });

      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.className = "s936-ch-zoom-addform-input";
      nameInput.placeholder = "Nombre (ej. Coro final)";

      const barsInput = document.createElement("input");
      barsInput.type = "number";
      barsInput.min = "1"; barsInput.max = "64";
      barsInput.value = "8";
      barsInput.className = "s936-ch-zoom-addform-bars";
      barsInput.title = "Compases";

      const addFormSubmit = document.createElement("button");
      addFormSubmit.type = "button";
      addFormSubmit.className = "s936-ch-zoom-addform-submit";
      addFormSubmit.textContent = "+ Añadir";
      addFormSubmit.onclick = (e) => {
        e.stopPropagation();
        try {
          window.dispatchEvent(new CustomEvent("studio936:create-section-request", {
            detail: { type: typeSelect.value, name: nameInput.value, bars: barsInput.value }
          }));
        } catch(_) {}
        // Cambio 421: antes esto cerraba el popover de una (pop.remove())
        // sin refrescar nada — como el Chart no se vuelve a dibujar
        // solo, la sección recién creada no aparecía en ningún lado hasta
        // recargar. Ahora se refresca el Chart (mismo patrón que ya usan
        // setFocusSection/clearFocusSection) y se vuelve a abrir el
        // mismo popover, ya con la sección nueva en la lista.
        pop.remove();
        setTimeout(() => {
          const panel = getActiveChartPanel?.();
          if (panel) render({ container: panel, instrument: _chartInstrument });
          setTimeout(() => openZoomSectionPicker(anchorEl, currentSectionKey), 60);
        }, 150);
      };

      addForm.append(typeSelect, nameInput, barsInput, addFormSubmit);

      const addChipBtn = document.createElement("button");
      addChipBtn.type = "button";
      addChipBtn.className = "s936-ch-zoom-add-chip";
      addChipBtn.textContent = "+";
      addChipBtn.title = "Adicionar sección";
      addChipBtn.onclick = (e) => {
        e.stopPropagation();
        addForm.style.display = addForm.style.display === "none" ? "flex" : "none";
      };
      pop.appendChild(addChipBtn);
      pop.appendChild(addForm);

      const dragHint = document.createElement("div");
      dragHint.className = "s936-ch-zoom-picker-draghint";
      dragHint.textContent = "Arrastra las partes para cambiar el orden de la canción";
      pop.appendChild(dragHint);

      const actions = document.createElement("div");
      actions.className = "s936-ch-zoom-picker-actions";

      // Cambio 408: 4 botones — "Ver todas" (antes "Prender todas",
      // mismo comportamiento, solo rediseñado con ícono), "Editar
      // Sección" y "Adicionar sección" (NUEVOS — reusan funciones que ya
      // existen en Arreglo de la Canción, vía el puente de eventos, sin
      // duplicar esa lógica acá), y "Aplicar" (el de siempre).
      const mkActionBtn = (icon, label, title2, onClick, extraClass) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "s936-ch-zoom-picker-btn" + (extraClass ? " " + extraClass : "");
        b.innerHTML = `<span class="s936-ch-zoom-picker-btn-icon">${icon}</span>${label}`;
        b.title = title2;
        b.onclick = (e) => { e.stopPropagation(); onClick(); };
        return b;
      };

      const clearBtn = mkActionBtn("👁", "Ver todas", "Mostrar todas las secciones", () => {
        selected = options.map((o) => o.key);
        chipsWrap.querySelectorAll(".s936-ch-zoom-chip").forEach((c) => c.classList.add("is-selected"));
      }, "ghost");

      // Cambio 417: "Editar Sección" y "Adicionar sección" se sacan de
      // esta fila — Editar ahora vive en el mini-menú de mantener
      // presionado el chip; Adicionar bajó a un "+" chico debajo de la
      // lista (ver arriba, junto a chipsWrap). Abajo queda solo Ver
      // todas + Aplicar, como pidió Val.

      const applyBtn = mkActionBtn("✓", "Aplicar", "Aplicar el filtro elegido", () => {
        if (!selected.length) { showNotice("Deja al menos una parte prendida."); return; }
        window.Studio936Secciones?.set(options.map((o) => o.key).filter((k) => !selected.includes(k)));
        pop.remove();
      }, "primary");
      actions.append(clearBtn, applyBtn);
      pop.appendChild(actions);

      document.body.appendChild(pop);
      const rect = anchorEl.getBoundingClientRect();
      pop.style.position = "fixed";
      pop.style.top = (rect.bottom + 6) + "px";
      pop.style.left = Math.max(6, Math.min(rect.left, window.innerWidth - 320)) + "px";

      const closeOnOutside = (e) => {
        if (!pop.contains(e.target) && e.target !== anchorEl) {
          pop.remove();
          document.removeEventListener("click", closeOnOutside, true);
        }
      };
      setTimeout(() => document.addEventListener("click", closeOnOutside, true), 0);
    }

    // Cambio 438: helper compartido para el menú "⋮" de las barras de
    // Chart y Lyric — mismo patrón de portal a document.body que ya usa
    // track-recorder.js (Cambio 435), pero con su propia clase CSS
    // (.s936-ch-mini-more-menu) en vez de reusar .s936tr-lanemenu — así
    // este archivo no depende de que track-recorder.js haya cargado su
    // <style> primero. entries: [{label, title, onClick, isActive}].
    function buildMiniMoreMenu(entries) {
      const wrap = document.createElement("div");
      wrap.className = "s936-ch-mini-more-wrap";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "s936-ch-mini-sesion-btn";
      btn.textContent = "⋮";
      btn.title = "Más opciones";
      const menu = document.createElement("div");
      menu.className = "s936-ch-mini-more-menu";
      entries.forEach(entry => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = entry.label;
        b.title = entry.title || entry.label;
        if (entry.isActive) b.classList.add("is-active");
        b.onclick = (e) => { e.stopPropagation(); entry.onClick(); close(); };
        menu.appendChild(b);
      });
      function close() {
        menu.classList.remove("is-open");
        if (menu.parentNode !== wrap) wrap.appendChild(menu);
      }
      menu._closeSelf = close;
      function open() {
        // Cambio 438: cierra cualquier otro popover abierto (los de este
        // helper Y los "⋮"/canal MIDI de track-recorder.js) usando SU
        // PROPIA función de cierre — mismo criterio que ya usa
        // track-recorder.js (Cambio 435), para que nunca queden dos
        // menús abiertos ni uno huérfano en document.body.
        document.querySelectorAll(".s936-ch-mini-more-menu.is-open, .s936tr-lanemenu.is-open").forEach(m => {
          if (m !== menu && typeof m._closeSelf === "function") m._closeSelf();
        });
        const r = btn.getBoundingClientRect();
        document.body.appendChild(menu);
        menu.style.top = (r.bottom + 4) + "px";
        menu.style.left = Math.max(6, r.right - 170) + "px";
        menu.classList.add("is-open");
      }
      btn.onclick = (e) => { e.stopPropagation(); menu.classList.contains("is-open") ? close() : open(); };
      document.addEventListener("click", (e) => { if (menu.classList.contains("is-open") && e.target !== btn) close(); });
      wrap.append(btn, menu);
      return wrap;
    }

    function buildLaneColumn(top, bottom) {
      const col = document.createElement("div");
      col.className = "s936-lane-col";
      [top, bottom].forEach((items) => {
        const line = document.createElement("div");
        line.className = "s936-lane-line";
        line.append(...items);
        col.appendChild(line);
      });
      return col;
    }

    // ── Vista por secciones: la hoja para leer, tocar y practicar ──
    const lyricsInMelody = (key) => { try { return (window.Studio936Pentagram?.getNotes(key) || []).some((n) => n.syllable); } catch(_) { return false; } };
    const sheetButton = (text, title, onClick) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "s936-ch-sheet-btn"; b.textContent = text; b.title = title; b.setAttribute("aria-label", title);
      b.onclick = (e) => { e.stopPropagation(); onClick(b); };
      return b;
    };
    function buildSheetTools(parts) {
      const bar = document.createElement("div"), chart = buildSectionMiniBar(parts[0].section, parts[0].label || parts[0].section);
      bar.className = "s936-ch-sheet-tools";
      const melody = sheetButton("Letra y melodía", sheetMelody ? "Esconder la letra y la melodía" : "Mostrar la letra y la melodía", () => {
        sheetMelody = !sheetMelody;
        try { localStorage.setItem("s936_hoja_melodia_v1", sheetMelody ? "1" : "0"); } catch(_) {}
        render({ container, instrument: inst, onChordEdit });
      });
      melody.classList.toggle("is-on", sheetMelody); melody.setAttribute("aria-pressed", String(sheetMelody));
      const group = document.createElement("div"); group.className = "s936-ch-sheet-group"; group.appendChild(melody);
      if (sheetMelody) try { window.Studio936Pentagram?.mountControls?.(group); } catch(_) {}
      const practice = sheetButton("Practicar", "Practicar: solo tu instrumento y la letra", () => window.Studio936Practica?.open());
      practice.classList.add("is-main");
      bar.append(chart, group, practice);
      return bar;
    }
    function buildSectionPlay(sectionKey, instance, label) {
      const box = document.createElement("div"); box.className = "s936-ch-sec-play";
      const go = (loop) => (b) => {
        const on = b.classList.contains("is-on"), panel = getActiveChartPanel() || container;
        stopChartRhythmConsole({}); if (on) return;
        if (!startChartSectionPractice(panel, sectionKey, { instance, loop, sourceLabel: loop ? "Loop sección" : "Sección" })) return;
        b.classList.add("is-on"); b.textContent = "■";
      };
      const play = sheetButton("▶", "Tocar " + label, go(false)), loop = sheetButton("↻", "Repetir " + label, go(true));
      play.dataset.sheetPlay = "▶"; loop.dataset.sheetPlay = "↻";
      const practice = sheetButton("Practicar", "Practicar " + label + ": solo tu instrumento y la letra", () => window.Studio936Practica?.open(instance));
      practice.classList.add("is-main");
      box.append(play, loop, practice);
      return box;
    }

    function buildSectionMiniBar(sectionKey, sectionLabel) {
      const bar = document.createElement("div");
      bar.className = "s936-ch-mini-sesion-bar";

      // Cambio 381: ícono fijo de esta fila (Chart) — igual criterio que
      // el 🎤 fijo de la fila de Lyric. Estas dos filas son siempre fijas;
      // las de instrumento (agregadas con el "+" de más abajo) son las
      // que varían.
      const channelIcon = document.createElement("span");
      channelIcon.className = "s936-ch-mini-sesion-channel-icon is-chart";
      channelIcon.innerHTML = '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke-linecap="round" aria-hidden="true"><defs><linearGradient id="s936chW" x1="-6" x2="6" gradientUnits="userSpaceOnUse"><stop stop-color="#2a1810"/><stop offset=".45" stop-color="#5b3823"/><stop offset="1" stop-color="#23140c"/></linearGradient><linearGradient id="s936chH" x1="-5" y1="-16" x2="5" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#b67a45"/><stop offset="1" stop-color="#6e4225"/></linearGradient><linearGradient id="s936chG" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff1bd"/><stop offset="1" stop-color="#c98f2b"/></linearGradient><radialGradient id="s936chD" cx=".35" cy=".3" r=".8"><stop stop-color="#effffb"/><stop offset=".4" stop-color="#3dffd6"/><stop offset="1" stop-color="#00b592"/></radialGradient></defs><g transform="translate(32.5 15.500) rotate(45) scale(.98)"><path d="M-4.600 0 -5.400 -13.500Q-3.200 -17 0 -14.800 3.200 -17 5.400 -13.500L4.600 0z" fill="url(#s936chH)"/><path d="M-4.9 -12.6 h-1.8" stroke="#e9c46a" stroke-width=".7"/><ellipse cx="-7.8" cy="-12.6" rx="1.500" ry="1.150" fill="url(#s936chG)"/><path d="M-4.9 -9.2 h-1.8" stroke="#e9c46a" stroke-width=".7"/><ellipse cx="-7.8" cy="-9.2" rx="1.500" ry="1.150" fill="url(#s936chG)"/><path d="M-4.9 -5.8 h-1.8" stroke="#e9c46a" stroke-width=".7"/><ellipse cx="-7.8" cy="-5.8" rx="1.500" ry="1.150" fill="url(#s936chG)"/><path d="M4.9 -12.6 h1.8" stroke="#e9c46a" stroke-width=".7"/><ellipse cx="7.8" cy="-12.6" rx="1.500" ry="1.150" fill="url(#s936chG)"/><path d="M4.9 -9.2 h1.8" stroke="#e9c46a" stroke-width=".7"/><ellipse cx="7.8" cy="-9.2" rx="1.500" ry="1.150" fill="url(#s936chG)"/><path d="M4.9 -5.8 h1.8" stroke="#e9c46a" stroke-width=".7"/><ellipse cx="7.8" cy="-5.8" rx="1.500" ry="1.150" fill="url(#s936chG)"/><path d="M-4.900 0H4.900L5.900 50H-5.900z" fill="url(#s936chW)"/><path d="M-5.2 9 H5.2" stroke="#e9dfc8" stroke-width=".55" stroke-opacity=".7"/><path d="M-5.3 17.5 H5.3" stroke="#e9dfc8" stroke-width=".55" stroke-opacity=".7"/><path d="M-5.5 25.5 H5.5" stroke="#e9dfc8" stroke-width=".55" stroke-opacity=".7"/><path d="M-5.6 33 H5.6" stroke="#e9dfc8" stroke-width=".55" stroke-opacity=".7"/><path d="M-5.7 40 H5.7" stroke="#e9dfc8" stroke-width=".55" stroke-opacity=".7"/><path d="M-2.6599999999999997 -9 -3.8 0 -4.446 48" stroke="#fff3d2" stroke-width="0.5" stroke-opacity=".7"/><path d="M-1.6099999999999999 -9 -2.3 0 -2.691 48" stroke="#fff3d2" stroke-width="0.45" stroke-opacity=".7"/><path d="M-0.5249999999999999 -9 -0.75 0 -0.8775 48" stroke="#fff3d2" stroke-width="0.4" stroke-opacity=".7"/><path d="M0.5249999999999999 -9 0.75 0 0.8775 48" stroke="#fff3d2" stroke-width="0.35" stroke-opacity=".7"/><path d="M1.6099999999999999 -9 2.3 0 2.691 48" stroke="#fff3d2" stroke-width="0.3" stroke-opacity=".7"/><path d="M2.6599999999999997 -9 3.8 0 4.446 48" stroke="#fff3d2" stroke-width="0.28" stroke-opacity=".7"/><path d="M-4.900 0H4.900" stroke="#fffaf0" stroke-width="1.300"/><g fill="url(#s936chD)"><circle cx="2.400" cy="5" r="1.750"/><circle cx="-.8" cy="13.500" r="1.750"/><circle cx="-4" cy="21.800" r="1.750"/></g></g></svg>'; // el cuello de una guitarra con un acorde puesto
      channelIcon.title = "Canal: Chart (acordes)";
      bar.appendChild(channelIcon);

      // Cambio 439: nombre del canal escrito, mismo criterio que
      // .s936tr-lanename en track-recorder.js (Cambio 367) — antes esta
      // barra solo tenía el ícono, sin texto, mientras las filas de
      // instrumento sí lo tienen desde hace rato. Val lo pidió para que
      // todas las barras se vean con la misma cantidad de elementos.
      const nameSpan = document.createElement("span");
      nameSpan.className = "s936-ch-mini-sesion-name";
      nameSpan.textContent = "Chart";
      const guideSlot = document.createElement("span"); // aviso de la Melodía guía (js/acordes-guia.js)
      guideSlot.dataset.s936Acordes = "1";
      guideSlot.style.display = "flex";

      const focus = readFocusSection();
      const isFocused = !!(focus && focus.keys);

      const mk = (symbol, title, onClick, extraClass) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "s936-ch-mini-sesion-btn" + (extraClass ? " " + extraClass : "");
        b.textContent = symbol;
        b.title = title;
        b.onclick = (e) => { e.stopPropagation(); onClick(); };
        return b;
      };

      // Cambio 412: Solo del canal Chart (acordes) — independiente del
      // canal Lyric. Con Solo activo en cualquiera de los dos, el otro
      // queda silenciado automáticamente.
      const soloBtn = mk("🎧", _chartChannelSolo ? "Quitar Solo (Chart)" : "Solo (Chart) — silencia los demás canales", () => {
        _chartChannelSolo = !_chartChannelSolo;
        soloBtn.classList.toggle("is-active", _chartChannelSolo);
      }, _chartChannelSolo ? "is-active" : "");

      // Cambio 439/441: slider de volumen — en Chart es real, conectado
      // a isChartChannelAudible(). Cambio 441: también actualiza el
      // estado visual de muteBtn (abajo) si el volumen sube desde 0 con
      // mute activo, para que no queden dos controles contradictorios.
      const volSlider = document.createElement("input");
      volSlider.type = "range";
      volSlider.min = "0"; volSlider.max = "1"; volSlider.step = "0.01";
      volSlider.value = String(_chartChannelVolume);
      volSlider.title = "Volumen de Chart";
      volSlider.oninput = () => { _chartChannelVolume = Number(volSlider.value); };

      // Cambio 441: ☰ Estructura de la canción pasa de estar escondida
      // en el "⋮" a ser un botón siempre visible — Val la quiere
      // expuesta ("es muy importante ahí").
      const estructuraBtn = mk(isFocused ? "↩" : "☰", isFocused ? "Salir de Estructura de la canción" : "Estructura de la canción", () => {
        openZoomSectionPicker(estructuraBtn, sectionKey);
      }, isFocused ? "is-active" : "");

      const orquestaBtn = mk("🎻", "Orquesta — los músicos que acompañan", () => window.Studio936Orquesta?.open());

      // Cambio 441: Mute vuelve (Val lo confirmó otra vez, en todos
      // lados) — CONFIRMADO real: corta sonido de verdad en
      // scheduleChartPracticeGroove() vía isChartChannelAudible().
      const muteBtn = mk(_chartChannelMuted ? "🔇" : "🔊", _chartChannelMuted ? "Activar sonido (Chart)" : "Silenciar (Chart)", () => {
        _chartChannelMuted = !_chartChannelMuted;
        muteBtn.textContent = _chartChannelMuted ? "🔇" : "🔊";
        muteBtn.classList.toggle("is-active", _chartChannelMuted);
      }, _chartChannelMuted ? "is-active" : "");

      // Cambio 441: "✎ Editar secciones" se saca de acá — Val pidió que
      // viva en el header de la canción (título/BPM), no en esta barra.
      // Ver el nuevo botón junto a metaEl en la función render() de más
      // arriba. "Detectar instrumento" es una función NUEVA, todavía sin
      // construir (placeholder) — Val la pidió acá, adentro del "⋮".
      // Cambio 443: Mute se esconde acá (Val simplificó a Solo+Volumen+
      // Estructura visibles) — como buildMiniMoreMenu no da una
      // referencia al botón creado, se guarda la función de la etiqueta
      // para poder actualizar el texto/estado desde el propio onClick,
      // buscándolo por posición (primer botón del menú) igual que ya se
      // hace más abajo con moreWrap.querySelector(...) para Estructura.
      const chartMuteLabel = () => (_chartChannelMuted ? "🔇 Activar sonido (Chart)" : "🔊 Silenciar (Chart)");
      const moreWrap = buildMiniMoreMenu([
        { label: chartMuteLabel(), isActive: _chartChannelMuted, onClick: () => {
          _chartChannelMuted = !_chartChannelMuted;
          const btn = moreWrap.querySelector(".s936-ch-mini-more-menu button:first-child");
          if (btn) { btn.textContent = chartMuteLabel(); btn.classList.toggle("is-active", _chartChannelMuted); }
        } },
        { label: "▶ Practicar esta sección", onClick: () => {
          const panel = getActiveChartPanel();
          const ok = startChartSectionPractice(panel, sectionKey, { withPulse: false, sourceLabel: "Sección", loop: false });
          if (!ok) alert("El Chart todavía no está listo para practicar.");
        } },
        { label: "↻ Loop de esta sección", onClick: () => {
          try {
            window.dispatchEvent(new CustomEvent("studio936:chart-loop-current-section", {
              detail: { section: sectionKey, part: sectionLabel }
            }));
          } catch(_) {}
          const panel = getActiveChartPanel();
          startChartSectionPractice(panel, sectionKey, { withPulse: false, sourceLabel: "Loop sección", loop: true });
        } },
        { label: "🔍 Detectar instrumento (próximo cambio)", onClick: () => {
          alert("Detectar instrumento — todavía no está construido, es la próxima función a diseñar.");
        } }
      ]);

      // Cambio 443: Val simplificó el criterio — SOLO 3 controles
      // visibles por barra (Solo, Volumen, y el tercero propio de cada
      // canal), todo lo demás al "⋮". En Chart, Mute pasa a esconderse
      // (antes estaba visible desde el Cambio 441).
      // El volumen va en el ⋮, igual que en los demás canales.
      const volRow = document.createElement("label");
      volRow.className = "s936tr-lanemenu-row";
      volRow.append("Volumen", volSlider);
      volRow.onclick = (e) => e.stopPropagation();
      moreWrap.querySelector(".s936-ch-mini-more-menu").append(volRow);
      bar.append(buildLaneColumn([nameSpan, guideSlot], [soloBtn, estructuraBtn, orquestaBtn, moreWrap]));
      return bar;
    }

    // Cambio 379: barra mini del canal de Lyric — mismo patrón que la de
    // Chart (buildSectionMiniBar), pero con botones distintos: ícono de
    // canal (por defecto Voz, reusando el mismo selector "+" ya
    // programado en suite-pro-track-recorder.js, mismo orden/íconos de
    // instrumento en toda la app), Abrir Lyric (editor real, vía el
    // puente de evento hacia structure.js) y Convertir a sonido
    // (placeholder — función nueva, todavía sin diseñar, ver handoff).
    function buildSectionLyricMiniBar(sectionKey) {
      const bar = document.createElement("div");
      bar.className = "s936-ch-mini-sesion-bar";

      const channelIcon = document.createElement("span");
      channelIcon.className = "s936-ch-mini-sesion-channel-icon is-lyric";
      channelIcon.textContent = "🎤";
      channelIcon.title = "Canal: Voz (letra)";
      bar.appendChild(channelIcon);

      // Cambio 439: nombre del canal escrito — mismo criterio que en
      // buildSectionMiniBar (Chart) y que .s936tr-lanename en
      // track-recorder.js.
      const nameSpan = document.createElement("span");
      nameSpan.className = "s936-ch-mini-sesion-name";
      nameSpan.textContent = "Lyric";

      // Cambio 441: mismo helper "mk" que ya usa buildSectionMiniBar
      // (Chart), versión local acá — antes esta función no lo tenía
      // porque solo armaba botones sueltos con document.createElement.
      const mkLyricBtn = (symbol, title, onClick) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "s936-ch-mini-sesion-btn";
        b.textContent = symbol;
        b.title = title;
        b.onclick = (e) => { e.stopPropagation(); onClick(); };
        return b;
      };

      // Cambio 443: Val simplificó el criterio otra vez — Solo, Volumen
      // y Edit Letra visibles; Mute, Convertir a sonido y Crear sonido
      // en pentagrama se esconden en un "⋮" nuevo (esta barra no tenía
      // uno desde el Cambio 442, cuando se sacó por no quedar nada para
      // esconder — ahora vuelve a hacer falta).
      const lyricSoloBtn = mkLyricBtn("🎧", _lyricChannelSolo ? "Quitar Solo (Lyric)" : "Solo (Lyric) — silencia los demás canales", () => {
        _lyricChannelSolo = !_lyricChannelSolo;
        lyricSoloBtn.classList.toggle("is-active", _lyricChannelSolo);
      });
      lyricSoloBtn.classList.toggle("is-active", _lyricChannelSolo);

      const openLyricBtn = () => {
        try {
          window.dispatchEvent(new CustomEvent("studio936:chart-open-lyrics-editor", {
            detail: { section: sectionKey }
          }));
        } catch(_) {}
      };

      const openEditorBtn = mkLyricBtn("✎", "Abrir editor de letra de esta sección", openLyricBtn);

      const lyricVolWrap = document.createElement("div");
      lyricVolWrap.className = "s936-ch-mini-vol";
      const lyricVolSlider = document.createElement("input");
      lyricVolSlider.type = "range";
      lyricVolSlider.min = "0"; lyricVolSlider.max = "1"; lyricVolSlider.step = "0.01";
      lyricVolSlider.value = String(_lyricChannelVolume);
      lyricVolSlider.title = "Volumen de Lyric";
      lyricVolSlider.oninput = () => { _lyricChannelVolume = Number(lyricVolSlider.value); };
      lyricVolWrap.appendChild(lyricVolSlider);

      // Cambio 443: Mute, Convertir a sonido y Crear sonido en
      // pentagrama se esconden en un "⋮" nuevo — mismo patrón de mute
      // con referencia por posición que ya se usa en buildSectionMiniBar
      // (Chart) más arriba.
      const lyricMuteLabel = () => (_lyricChannelMuted ? "🔇 Activar sonido (Lyric)" : "🔊 Silenciar (Lyric)");
      const moreWrap = buildMiniMoreMenu([
        { label: lyricMuteLabel(), isActive: _lyricChannelMuted, onClick: () => {
          _lyricChannelMuted = !_lyricChannelMuted;
          const btn = moreWrap.querySelector(".s936-ch-mini-more-menu button:first-child");
          if (btn) { btn.textContent = lyricMuteLabel(); btn.classList.toggle("is-active", _lyricChannelMuted); }
        } },
        { label: "🎷 Convertir letra en sonido (próximo cambio)", onClick: () => {
          alert("Convertir letra en sonido — todavía no está construido.");
        } },
        { label: "🎼 Crear sonido en pentagrama (próximo cambio)", onClick: () => {
          alert("Crear sonido en pentagrama — todavía no está construido, es la próxima función a diseñar.");
        } }
      ]);

      bar.append(buildLaneColumn([nameSpan, lyricVolWrap], [lyricSoloBtn, openEditorBtn, moreWrap]));
      return bar;
    }

    function renderContinuousTimelineView(bodyEl) {
      bodyEl.innerHTML = "";
      const scroller = document.createElement("div");
      scroller.className = "s936-ch-cont-scroller";
      scroller.style.position = "relative";

      // Cambio 384: SECTION_COLORS/DEFAULT_COLOR ahora viven a nivel de
      // módulo (ver arriba), compartidos con openZoomSectionPicker().

      // Cambio 261: reloj plano de toda la canción (concatenando todas
      // las secciones en orden) — cada compás guarda su inicio/fin en
      // segundos, calculado con el BPM real, y una referencia a sus
      // celdas de acorde/letra para poder resaltarlas mientras suena.
      const bpm = getSongBpm(); // la velocidad de arriba, la misma con la que suena
      const secondsPerBar = 4 * (60 / bpm); // 4 tiempos por compás
      const flatTimeline = [];
      let cursorSec = 0;
      const sectionAnchors = {}; // sectionKey -> segundo donde empieza esa sección en el reloj plano
      _lastSongSectionBoundaries = [];
      // Cambio 434: contador de compás REAL, de punta a punta de toda la
      // canción (no se reinicia por sección) — usado por la regla nueva
      // de arriba (número de compás + mm:ss real, calculado con el BPM
      // real, igual que ya hacía flatTimeline para el karaoke).
      let globalBarCounter = 1;
      function formatMMSS(totalSeconds) {
        const s = Math.max(0, Math.round(totalSeconds));
        const m = Math.floor(s / 60);
        const rem = s % 60;
        return m + ":" + (rem < 10 ? "0" : "") + rem;
      }

      arrangement.forEach((item, arrIndex) => {
        let chords = sections[item.section] || [];
        const totalMeasures = sectionBars[item.section]
          || Number(item.bars)
          || chords.reduce((s, c) => s + (Number(c.bars) || 1), 0)
          || 4;
        if (!Array.isArray(chords) || !chords.length) {
          const _mainProj = JSON.parse(localStorage.getItem("studio936ComposerV25SongStructure") || "{}");
          if (!_mainProj.isNewSong) chords = defaultSectionChordsForChart(item.section, totalMeasures);
        }

        const barMap = {};
        let bi = 0;
        chords.forEach(chord => {
          const bars = Math.max(1, Number(chord.bars) || 1);
          for (let k = 0; k < bars; k++) barMap[bi + k] = { chord, isFirst: k === 0 };
          bi += bars;
        });

        const sectionVisualType = String(item.type || item.section || "").toLowerCase();
        const color = SECTION_COLORS[sectionVisualType] || DEFAULT_SECTION_COLOR;
        const _itemStartSec = cursorSec;
        const _itemInstanceKey = computeSectionInstanceKey(arrangement, arrIndex);
        sectionAnchors[_itemInstanceKey] = cursorSec; // Coro y Coro 2 empiezan en sitios distintos

        const block = document.createElement("div");
        block.className = "s936-ch-cont-block";
        // Cambio 427: se saca el borderRight coloreado por sección — Val
        // confirmó que no quiere ninguna línea/corte visual entre
        // secciones, ni siquiera una sutil del color de la sección. Este
        // era el "hilo suelto" real detrás de la línea dorada que se
        // veía junto a Pre-coro (su color, #E8C468) — no tenía nada que
        // ver con el playhead, la caja vacía, ni la tira de instrumentos
        // (esos otros 3 sí eran bugs reales y quedaron bien arreglados,
        // pero esta línea puntual era este borde, aparte).

        const label = document.createElement("div");
        label.className = "s936-ch-cont-label";
        label.style.color = color;
        label.textContent = "● " + (item.label || item.section || "");
        label.dataset.section = item.section || "";
        label.dataset.color = color;
        block.appendChild(label);

        // Cambio 434: regla de compases/tiempo (como pidió Val viendo
        // GarageBand) — una fila más, arriba del acorde, con el mismo
        // ancho fijo de 320px por compás que ya usan chordRow/lyricRow,
        // así que queda alineada automáticamente sin cálculo extra. El
        // número de compás y el mm:ss salen del reloj REAL (BPM real,
        // mismo cursorSec que ya usa el karaoke) — no son decorativos.
        const rulerRow = document.createElement("div");
        rulerRow.className = "s936-ch-cont-row s936-ch-cont-rulerrow";
        if (arrIndex === 0) {
          const rulerSpacer = document.createElement("div");
          rulerSpacer.className = "s936-ch-cont-headerspacer";
          if (window.Studio936TrackRecorder && window.Studio936TrackRecorder.isLanesCollapsed && window.Studio936TrackRecorder.isLanesCollapsed()) {
            rulerSpacer.classList.add("is-collapsed");
          }
          // Owner: "la regleta... el tempo seleccionado alli" — se
          // muestra el BPM real (mismo que usa secondsPerBar arriba)
          // una sola vez, al inicio de la regleta.
          const tempoBadge = document.createElement("div");
          tempoBadge.className = "s936-ch-cont-tempo-badge";
          tempoBadge.textContent = "♩ " + bpm;
          const home = document.createElement("button"); home.type = "button"; home.className = "s936-ch-cont-home"; home.textContent = "⏮"; home.title = "Volver al inicio de la canción"; home.setAttribute("aria-label", home.title); home.onclick = (e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent("studio936:line-to", { detail: { bars: 0 } })); };
          tempoBadge.prepend(home); rulerSpacer.appendChild(tempoBadge);
          rulerRow.appendChild(rulerSpacer);
        }
        block.appendChild(rulerRow);

        const chordRow = document.createElement("div");
        chordRow.className = "s936-ch-cont-row s936-ch-cont-chordrow";
        // Cambio 368: columna fija reservada.
        // Cambio 425: BUG real encontrado — la caja del espaciador
        // (320px, con su fondo redondeado) se creaba y agregaba SIEMPRE,
        // para todas las secciones, aunque la barra de control (que
        // desde el Cambio 386 solo vive en la primera sección) nunca se
        // metía adentro para arrIndex > 0. Eso dejaba una caja vacía
        // reservando 320px en CADA sección — apenas se veía como una
        // rayita en el borde de la pantalla (un pedacito de esa caja
        // vacía asomando), pero era espacio real desperdiciado en cada
        // sección. Ahora la caja entera (no solo su contenido) solo se
        // crea para la primera sección — las demás no reservan nada.
        if (arrIndex === 0) {
          const chordSpacer = document.createElement("div");
          chordSpacer.className = "s936-ch-cont-headerspacer s936-ch-mini-sesion-spacer";
          // Cambio 433: si el panel de instrumentos ya estaba colapsado
          // (el usuario lo colapsó antes de entrar/repintar esta vista),
          // esta columna nace ya colapsada — sin esto, quedaría 320px
          // hasta el próximo clic en el botón de track-recorder.js.
          if (window.Studio936TrackRecorder && window.Studio936TrackRecorder.isLanesCollapsed && window.Studio936TrackRecorder.isLanesCollapsed()) {
            chordSpacer.classList.add("is-collapsed");
          }
          chordSpacer.appendChild(buildSectionMiniBar(item.section, item.label || item.section || ""));
          chordRow.appendChild(chordSpacer);
        }

        const lyricRow = document.createElement("div");
        lyricRow.className = "s936-ch-cont-row";
        if (arrIndex === 0) {
          const lyricSpacer = document.createElement("div");
          lyricSpacer.className = "s936-ch-cont-headerspacer s936-ch-mini-sesion-spacer";
          if (window.Studio936TrackRecorder && window.Studio936TrackRecorder.isLanesCollapsed && window.Studio936TrackRecorder.isLanesCollapsed()) {
            lyricSpacer.classList.add("is-collapsed");
          }
          lyricSpacer.appendChild(buildSectionLyricMiniBar(item.section));
          lyricRow.appendChild(lyricSpacer);
        }

        const beatsData = getBeatsData(item.section);
        // Cambio 382: se agrega rhythmData acá — Vista Bloques ya lo
        // usaba para decidir si un compás sigue siendo "%" o si ya tiene
        // un dato propio guardado (ver hasExplicitBeatInBar más abajo).
        // Vista Continua no lo traía, por eso el bug: bastaba con
        // `isFirst===false` para mostrar "%" para siempre, sin importar
        // si el usuario ya había guardado un acorde nuevo ahí.
        const rhythmData = getRhythmData(item.section);

        for (let idx = 0; idx < totalMeasures; idx++) {
          const info = barMap[idx];
          // Cambio 382: MISMA condición que ya usa Vista Bloques
          // (hasExplicitBeatInBar) — si el usuario ya guardó un acorde o
          // un ritmo propio en cualquier tiempo de este compás, deja de
          // tratarse como repetición ("%"), aunque isFirst siga en false
          // (isFirst viene del arreglo original y nunca cambia solo por
          // editar; antes esto hacía que la edición pareciera "no
          // funcionar" — el dato se guardaba bien, pero la pantalla
          // seguía mostrando "%" de todas formas).
          const hasExplicitBeatInBar = [0, 1, 2, 3].some((b) => {
            const key = idx + "_" + b;
            return !!beatsData[key] || !!rhythmData[key];
          });
          const isRepeatBar = info?.isFirst === false && !hasExplicitBeatInBar;
          // Owner: "el chart no estaba trayendo todas las notas y las %
          // como si fueran todas iguales... en esta vista DAW debe verse
          // la nota" -- antes, un compás "repetido" (sin cambio real de
          // acorde) mostraba solo "%" y NO dibujaba el mini piano/diapasón
          // -- Vista Bloques sí usa "%" a propósito (notación de
          // partitura real), pero en esta vista (Vista Continua, más
          // tipo DAW) Val pidió ver la nota real siempre, aunque se
          // repita. Se deja de vaciar el acorde en el repetido -- ahora
          // se dibuja igual que un compás normal (ver más abajo, ya no
          // hay rama aparte para isRepeatBar); is-repeat solo atenúa un
          // poco el bloque para distinguir visualmente "sigue igual" de
          // "cambia acá", sin esconder la nota.
          const baseChordVal = info?.chord?.name || "";

          // Cambio 434: celda de regla para ESTE compás — cursorSec en
          // este punto todavía es el segundo real donde empieza (recién
          // se suma secondsPerBar al final del loop, como ya hacía
          // flatTimeline), así que el mm:ss mostrado es el real.
          const rulerCell = document.createElement("div");
          rulerCell.className = "s936-ch-cont-rulercell";
          rulerCell.textContent = globalBarCounter + " · " + formatMMSS(cursorSec);
          rulerCell.dataset.bar = String(globalBarCounter);
          // Owner: "la regleta esta por compas, quisiera... señal de 4
          // tempos" — se agregan 4 marcas (una por tiempo del compás,
          // igual que secondsPerBeat = secondsPerBar/4 más abajo) debajo
          // del número de compás; la primera (tiempo 1, "el golpe
          // fuerte") se ve más marcada que las otras 3.
          const rulerBeats = document.createElement("div");
          rulerBeats.className = "s936-ch-cont-rulerbeats";
          for (let bt = 0; bt < 4; bt++) {
            const beatTick = document.createElement("div");
            beatTick.className = "s936-ch-cont-rulerbeat" + (bt === 0 ? " is-downbeat" : "");
            rulerBeats.appendChild(beatTick);
          }
          rulerCell.appendChild(rulerBeats);
          rulerRow.appendChild(rulerCell);
          globalBarCounter++;

          // Cambio 263: un compás puede tener MÁS de un acorde (uno por
          // tiempo, hasta 4) — antes esta vista solo leía el acorde a
          // nivel de compás y perdía cualquier cambio agregado tiempo por
          // tiempo. Aquí se arman los "segmentos" reales del compás,
          // igual que ya hace la vista de bloques.
          const segments = [];
          let curName = beatsData[idx + "_0"] || baseChordVal || "";
          let curStart = 0;
          for (let t = 1; t < 4; t++) {
            const tVal = beatsData[idx + "_" + t];
            if (tVal !== undefined && tVal !== curName) {
              segments.push({ name: curName, beat: curStart });
              curName = tVal;
              curStart = t;
            }
          }
          segments.push({ name: curName, beat: curStart });
          const realSegments = segments.filter(s => s.name);

          const chordCell = document.createElement("div");
          chordCell.className = "s936-ch-cont-cell chord" + (isRepeatBar ? " is-repeat" : "");
          chordCell.title = "Clic para editar este acorde";
          chordCell.dataset.guide = item.section + "/" + idx;

          // Cambio 388: mapa tiempo→elemento real (1 de los 4 tiempos del
          // compás → el segBox de acorde que lo cubre). Se llena en la
          // rama de abajo (cuando hay segmentos) y se usa después, junto
          // con el mapa de letra, para armar el reloj del Play POR TIEMPO
          // en vez de por compás completo (ver flatTimeline más abajo).
          const beatChordEls = [null, null, null, null];

          if (!realSegments.length) {
            const nameEl = document.createElement("div");
            nameEl.className = "s936-ch-cont-chordname";
            nameEl.textContent = "—";
            chordCell.appendChild(nameEl);
            for (let bb = 0; bb < 4; bb++) beatChordEls[bb] = chordCell;
          } else {
            // Cambio 263: reutiliza miniPiano()/miniFret() — las MISMAS
            // funciones que dibujan el piano/diapasón chico en la vista
            // de bloques (Cambio 260 usaba un mini-piano inventado, sin
            // relación real con la digitación guardada). Se escala hacia
            // abajo con CSS, no se redibuja nada distinto.
            const segWrap = document.createElement("div");
            segWrap.className = "s936-ch-cont-segwrap";
            realSegments.forEach((seg, segIdx) => {
              const segBox = document.createElement("div");
              segBox.className = "s936-ch-cont-seg";
              segBox.dataset.beat = String(seg.beat);
              // Cambio 387: el segmento ocupa tantas columnas (de las 4
              // reales del compás) como tiempos dura de verdad — desde su
              // propio tiempo de inicio hasta el del siguiente segmento
              // (o hasta el tiempo 4 si es el último). Esto es lo que
              // hace que ahora coincida con la letra de abajo, tiempo por
              // tiempo, en vez de repartirse en partes iguales entre
              // "cuántos segmentos hay".
              const nextBeat = realSegments[segIdx + 1]?.beat ?? 4;
              const durBeats = Math.max(1, nextBeat - seg.beat);
              segBox.style.gridColumn = "span " + durBeats;
              // Cambio 388: este segBox cubre los tiempos [seg.beat, nextBeat).
              for (let bb = seg.beat; bb < nextBeat && bb < 4; bb++) beatChordEls[bb] = segBox;
              const nameEl = document.createElement("div");
              nameEl.className = "s936-ch-cont-chordname";
              nameEl.textContent = seg.name;
              segBox.appendChild(nameEl);

              const nameUpper = seg.name.toUpperCase().trim();
              const miniHolder = document.createElement("div");
              miniHolder.className = "s936-ch-cont-minireal";
              try {
                let miniEl;
                if (inst === "piano") {
                  const beatVoicing = getBeatVoicing(item.section, idx, seg.beat, inst);
                  const savedVoicing = beatVoicing || voicingLibrary?.[inst]?.[nameUpper] || null;
                  miniEl = miniPiano(savedVoicing, seg.name);
                } else {
                  let savedVoicing = getBeatVoicing(item.section, idx, seg.beat, inst) || voicingLibrary?.[inst]?.[nameUpper];
                  const fretVoicing = savedVoicing || calcFretVoicing(seg.name, inst);
                  miniEl = miniFret(fretVoicing, { minSpan: 5, headstockPct: 14, leftMarginPct: 0 });
                }
                miniHolder.appendChild(miniEl);
              } catch(_) {}
              segBox.appendChild(miniHolder);

              // Cambio 272: el clic se ata a ESTE segmento específico, no
              // a la celda completa — antes, en compases con más de un
              // acorde, hacer clic en CUALQUIER parte de la celda siempre
              // abría el primer segmento (beatIndex 0), sin importar en
              // cuál de los acordes tocaras. Ahora cada mini-mapa abre y
              // guarda su propio tiempo real dentro del compás.
              segBox.style.cursor = "pointer";
              segBox.addEventListener("click", (e) => {
                e.stopPropagation();
                const sectionKey = item.section;
                const barIndex = idx;
                const beatIndex = seg.beat;
                const clickChordVal = seg.name || "";
                const label = clickChordVal ? "Editar acorde" : "Añadir acorde";
                const effectiveRhythm = normalizeRhythmMode(clickChordVal ? "hit" : "empty");
                const onRerenderCont = () => render({ container, instrument: inst, onChordEdit });
                // Cambio 278: completa el Cambio 276 en esta llamada
                // específica (compás con más de un acorde) — antes no
                // pasaba la digitación real guardada de ESTE segmento,
                // solo el nombre, y el editor recalculaba una forma
                // genérica en vez de traer la que ya estaba dibujada.
                const nameUpperSeg = clickChordVal.toUpperCase().trim();
                const savedVoicingSeg = getBeatVoicing(sectionKey, barIndex, beatIndex, inst)
                  || voicingLibrary?.[inst]?.[nameUpperSeg] || null;
                showBeatPop(
                  segBox,
                  label + " · Compás " + (barIndex + 1) + " · Tiempo " + (beatIndex + 1),
                  clickChordVal,
                  inst,
                  effectiveRhythm,
                  (val, voicing, nextRhythm) => {
                    saveBeat(sectionKey, barIndex, beatIndex, val);
                    saveBeatRhythm(sectionKey, barIndex, beatIndex, nextRhythm);
                    repairBarRhythmAfterChordSave(sectionKey, barIndex, beatIndex, val, nextRhythm);
                    saveBeatVoicing(sectionKey, barIndex, beatIndex, inst, val ? voicing : null);
                    onRerenderCont();
                  },
                  previewName => {
                    const startName = previewName || clickChordVal || "";
                    if (startName && startName !== clickChordVal) {
                      saveBeat(sectionKey, barIndex, beatIndex, startName);
                      onRerenderCont();
                    }
                    setTimeout(() => openVoicingEditor(segBox, sectionKey, barIndex, beatIndex, startName, inst, onRerenderCont), 0);
                  },
                  savedVoicingSeg
                );
              });

              segWrap.appendChild(segBox);
            });
            chordCell.appendChild(segWrap);
          }

          // Cambio 272: cuando el compás tiene UN solo acorde (caso
          // normal), el clic sigue en la celda completa, editando el
          // Tiempo 1 — igual que antes.
          if (realSegments.length <= 1) {
            chordCell.addEventListener("click", (e) => {
              e.stopPropagation();
              const sectionKey = item.section;
              const barIndex = idx;
              const beatIndex = 0;
              const clickChordVal = realSegments[0]?.name || "";
              const label = clickChordVal ? "Editar acorde" : "Añadir acorde";
              const effectiveRhythm = normalizeRhythmMode(clickChordVal ? "hit" : "empty");
              const onRerenderCont = () => render({ container, instrument: inst, onChordEdit });
              // Cambio 278: se completa el Cambio 276, que había quedado
              // a medias — esta llamada nunca recibía la digitación real
              // guardada, por eso el editor mostraba una forma genérica
              // en vez de la que de verdad estaba en el mini-mapa.
              const nameUpperCont1 = clickChordVal.toUpperCase().trim();
              const savedVoicingCont1 = getBeatVoicing(sectionKey, barIndex, beatIndex, inst)
                || voicingLibrary?.[inst]?.[nameUpperCont1] || null;
              showBeatPop(
                chordCell,
                label + " · Compás " + (barIndex + 1),
                clickChordVal,
                inst,
                effectiveRhythm,
                (val, voicing, nextRhythm) => {
                  saveBeat(sectionKey, barIndex, beatIndex, val);
                  saveBeatRhythm(sectionKey, barIndex, beatIndex, nextRhythm);
                  repairBarRhythmAfterChordSave(sectionKey, barIndex, beatIndex, val, nextRhythm);
                  saveBeatVoicing(sectionKey, barIndex, beatIndex, inst, val ? voicing : null);
                  onRerenderCont();
                },
                previewName => {
                  const startName = previewName || clickChordVal || "";
                  if (startName && startName !== clickChordVal) {
                    saveBeat(sectionKey, barIndex, beatIndex, startName);
                    onRerenderCont();
                  }
                  setTimeout(() => openVoicingEditor(chordCell, sectionKey, barIndex, beatIndex, startName, inst, onRerenderCont), 0);
                },
                savedVoicingCont1
              );
            });
          }

          chordRow.appendChild(chordCell);

          const lyricCell = document.createElement("div");
          lyricCell.className = "s936-ch-cont-cell lyric";
          // Cambio 383: se reemplaza el texto plano por buildLyricElement()
          // — la MISMA función que ya usa Vista Bloques para dibujar la
          // letra dividida en los 4 tiempos reales del compás. Antes acá
          // se juntaba todo en un solo texto (lyricData.text), perdiendo
          // la posición por tiempo y desalineando esta fila respecto a
          // los acordes de arriba (que sí están divididos por tiempo
          // cuando el compás tiene más de un acorde).
          const lyricEl = buildLyricElement(item.section, idx);
          if (lyricEl) lyricCell.appendChild(lyricEl);
          lyricRow.appendChild(lyricCell);

          // Cambio 388: mapa tiempo→span real de letra. buildLyricElement
          // ya le pone data-beat (su propio tiempo) y data-owner (el
          // tiempo "dueño" de la palabra, para el caso de una palabra
          // sostenida en varios tiempos — Cambio 52). Para resaltar bien,
          // hay que resaltar el span DUEÑO, no cualquier span vacío que
          // esté de paso dentro del sostenido.
          const beatLyricEls = [null, null, null, null];
          if (lyricEl) {
            for (let bb = 0; bb < 4; bb++) {
              const ownerSpan = lyricEl.querySelector(`.s936-ch-lyric-beat[data-beat="${bb}"]`);
              const ownerBeat = ownerSpan ? Number(ownerSpan.dataset.owner ?? bb) : bb;
              beatLyricEls[bb] = lyricEl.querySelector(`.s936-ch-lyric-beat[data-beat="${ownerBeat}"]`) || ownerSpan || null;
            }
          }

          // Cambio 261/388: registrar CADA TIEMPO (no cada compás) en el
          // reloj plano de toda la canción — antes solo había 1 entrada
          // por compás y se resaltaba la celda entera; ahora hay 4
          // entradas por compás (una por tiempo real), cada una con el
          // segmento de acorde y la palabra de letra que le corresponden
          // de verdad, para un resaltado tipo karaoke preciso.
          const secondsPerBeat = secondsPerBar / 4;
          for (let bb = 0; bb < 4; bb++) {
            flatTimeline.push({
              sectionKey: item.section,
              label: item.label || item.section,
              barIndex: idx,
              beatIndex: bb,
              startSec: cursorSec + bb * secondsPerBeat,
              endSec: cursorSec + (bb + 1) * secondsPerBeat,
              chordCellEl: chordCell,
              chordSegEl: beatChordEls[bb] || chordCell,
              lyricCellEl: lyricCell,
              lyricWordEl: beatLyricEls[bb] || null
            });
          }
          cursorSec += secondsPerBar;
        }

        _lastSongSectionBoundaries.push({
          section: item.section,
          instanceKey: _itemInstanceKey,
          label: item.label || item.section,
          startSec: _itemStartSec,
          endSec: cursorSec,
          bars: totalMeasures
        });

        // Owner: "el actual lyric (carril 2) que tenemos después de chart
        // ya no sirve, queda fuera" (Val, decisión explícita) -- ahora que
        // la letra vive PEGADA a cada nota del pentagrama (sílaba debajo de
        // la nota, editable con doble clic o por Oído IA), el carril viejo
        // de Lyric queda redundante. Se deja de agregar al DOM (lyricRow
        // sigue construyéndose arriba sin romper nada que dependa de esas
        // funciones, solo no se muestra) en vez de borrar todo ese código,
        // por si hace falta revertir esta decisión.
        block.append(chordRow);
        // Owner: "hay que ponerle el pentagrama... debajo de Chart y
        // karaoke" -- Val trajo un prototipo aparte con un pentagrama
        // real (Studio936 DAW Master Edition) y pidió mantener
        // exactamente ese diseño visual, pero horizontal a lo largo de
        // esta sección (no en sistemas verticales como el original) y
        // leyendo/escribiendo la instancia real de esta sección (misma
        // instanceKey que ya usa Voz, para que las repeticiones no
        // compartan pentagrama sin querer).
        try { window.Studio936Pentagram?.renderSectionPentagram?.(block, _itemInstanceKey, { totalMeasures: totalMeasures, hideLabelColumn: arrIndex !== 0, sectionLabel: item.label || item.section }); } catch(_) {}
        // Cambio 365: BUG encontrado — la vista "Continua" (Vista:
        // Continua/Bloques) es una función de dibujo completamente
        // aparte de la vista normal de bloques, y nunca tuvo esta llamada
        // (la vista de bloques sí la tiene desde el Cambio 258). Por eso
        // los instrumentos (mute/solo/pan/agregar) se veían en un lado
        // pero no en el otro — no era un problema de datos compartidos
        // (esos sí se comparten bien, ya verificado), era que esta vista
        // simplemente nunca llamaba a la función que los dibuja.
        // Cambio 426: hideLabelColumn se activa para toda sección que
        // NO sea la primera visible — así la tira de color de cada
        // instrumento se ve corrida sin cortes de sección en sección
        // (mismo criterio que ya usa la barra mini de Chart/Lyric desde
        // el Cambio 386: un solo control/nombre, no uno repetido por
        // sección).
        // Cambio 434: se manda secondsPerBar (ya calculado arriba con el
        // BPM real de la canción) — track-recorder.js lo usa para dibujar
        // el ancho REAL de cada grabación (duración real / secondsPerBar
        // * 320px), alineado a la misma regla de compases de esta vista.
        // Owner: "se abre como las aguas del mar, se despega la línea y
        // sigue grabando... queda en la línea de las lyrics" -- se manda
        // también totalMeasures (sectionBars) para que la barra EN VIVO
        // de una grabación no pueda crecer más allá del ancho real de
        // ESTA sección -- sin este límite, al grabar cruzando de sección
        // la barra crecía sin freno y se desbordaba visualmente sobre el
        // bloque de la sección siguiente, cayendo encima de CUALQUIER
        // fila que hubiera ahí (la de letra, si esa sección no tenía
        // todavía su propio canal de Voz reservado) -- un lío visual
        // solo mientras se está grabando; al guardar, el corte real
        // (sample-accurate, ver splitRecordingIntoSectionTakes) ya
        // quedaba bien, por eso "se ajusta" al apagar.
        try { window.Studio936TrackRecorder?.renderSectionLanes?.(block, _itemInstanceKey, { hideHeader: true, hideLabelColumn: arrIndex !== 0, secondsPerBar: secondsPerBar, sectionBars: totalMeasures, sectionStartSec: _itemStartSec }); } catch(_) {}
        // Cambio 436: riel único de colapso — Val pidió sacar el botón
        // ◀/▶ (le parecía feo, sobre todo la flecha en estado cerrado) y
        // reemplazarlo por un riel angosto de punta a punta, al estilo
        // "jalar" de Apple/GarageBand — un solo control para las TRES
        // barras juntas (Chart+Lyric+instrumentos), no uno separado por
        // cada una. Solo tiene sentido dibujarlo en la sección que
        // realmente tiene la columna de 320px real (arrIndex === 0); las
        // demás secciones no tienen columna propia (hideLabelColumn).
        if (arrIndex === 0) installLanesCollapseRail(block);
        scroller.appendChild(block);
      });

      // Cambio 396: la línea de tiempo es "infinita" (toda la canción de
      // corrido) — Val pidió que la PANTALLA solo muestre ~4 compases a
      // la vez, como una ventanita de karaoke, en vez de todo el ancho
      // disponible. El scroller sigue siendo el mismo (con todo el
      // contenido adentro); lo que se agrega es un contenedor que lo
      // recorta a un ancho fijo — el scroll interno de siempre sigue
      // funcionando igual, solo que ahora se ve una porción a la vez.
      const viewportWrap = document.createElement("div");
      viewportWrap.className = "s936-ch-cont-viewport";
      bodyEl.appendChild(viewportWrap);
      viewportWrap.appendChild(scroller);

      // Owner: "el panel de controles cuando hace play se queda fijo
      // cierto tiempo, después se esconde y se pierde... parece que
      // después de cierto compás... quizás no las incluye todas [las
      // secciones]" -- confirmado: .s936-ch-cont-headerspacer y
      // .s936tr-lanelabel solo viven dentro de la fila de la PRIMERA
      // sección (arrIndex===0), y position:sticky solo puede quedarse
      // pegado mientras el scroll no supere el ancho de ESA fila (el
      // ancho de esa sección nada más) -- pasado ese punto, sticky se
      // queda sin margen, se suelta y se arrastra fuera de pantalla para
      // siempre (nunca vuelve, ni en la sección 2, 3, etc). Se reemplaza
      // por un "sticky manual": en cada scroll se lee scrollLeft y se
      // aplica ese mismo desplazamiento vía transform -- transform no
      // tiene ese límite de contenedor, así que el panel queda pegado en
      // TODO el rango de scroll, sin importar cuántas secciones/compases
      // tenga la canción.
      function syncStickyHeaderColumn() {
        const x = Math.round(scroller.scrollLeft);
        const t = "translateX(" + x + "px)";
        scroller.querySelectorAll(".s936-ch-cont-headerspacer, .s936tr-lanelabel, .s936pg-labelspacer, .s936-lanes-collapse-rail").forEach((el) => {
          el.style.transform = t;
        });
      }
      scroller.addEventListener("scroll", syncStickyHeaderColumn, { passive: true });
      syncStickyHeaderColumn();

      // Owner, con captura real: "poner péndulo blanco desde la reglera
      // hasta el último canal y debe viajar con el play, se puede mover
      // manualmente" + "borrar el antiguo péndulo arriba". La barrita
      // fina de progreso (Cambio 389/397, arriba del scroller) queda
      // reemplazada por el péndulo real de abajo -- ya no hace falta un
      // indicador aparte, el péndulo mismo cumple las dos funciones
      // (mostrar posición Y arrastrarse para navegar).
      //
      // Cambio 261: péndulo + karaoke (a nivel de compás, no de palabra —
      // esta vista muestra un cuadro por compás, no por tiempo/palabra
      // individual como Ly Letra; ese detalle más fino se pierde aquí a
      // propósito, por el diseño compacto).
      //
      // Cambio 395/424 lo habían dejado con display:none permanente
      // ("el resaltado de acorde+letra... ya alcanza") -- se reactiva
      // acá: blanco (no el teal de antes, para distinguirlo de los
      // resaltados de acorde/letra) y con un área de agarre más ancha
      // (.s936-ch-cont-playhead, 14px invisibles) alrededor de la línea
      // fina real (.s936-ch-cont-playhead-line, 2px) para poder
      // arrastrarlo con el mouse/dedo sin tener que acertarle a 2px
      // exactos. position:absolute;top:0;bottom:0 (ya en el CSS) lo
      // extiende solo -- desde la fila de la reglera hasta la última
      // fila del bloque (el último canal/pista), sin tocar nada más.
      const playhead = document.createElement("div");
      playhead.className = "s936-ch-cont-playhead";
      const playheadHead = document.createElement("div");
      playheadHead.className = "s936-ch-cont-playhead-head";
      playhead.appendChild(playheadHead);
      const playheadLine = document.createElement("div");
      playheadLine.className = "s936-ch-cont-playhead-line";
      playhead.appendChild(playheadLine);
      scroller.appendChild(playhead);
      const where = document.createElement("div"); where.className = "s936-ch-cont-playhead-where"; playhead.appendChild(where);
      const colWidth = () => (window.Studio936TrackRecorder?.isLanesCollapsed?.() ? 56 : 248);
      // La línea y los segundos se traducen con los compases de verdad: entre parte y parte hay un espacio.
      const leftOf = (el) => el.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft;
      const entryAt = (sec) => flatTimeline.find((b) => sec >= b.startSec - 1e-6 && sec < b.endSec - 1e-6);
      function placeLine(sec) {
        const bar = entryAt(sec) || flatTimeline[sec > 0 ? flatTimeline.length - 1 : 0]; if (!bar) { playhead.style.display = "none"; return 0; }
        const t = Math.min(4, Math.max(0, bar.beatIndex + (sec - bar.startSec) / (secondsPerBar / 4))), x = leftOf(bar.chordCellEl) + bar.chordCellEl.getBoundingClientRect().width * t / 4;
        _currentPendulumSongSec = Math.max(0, sec); _lineBars = _currentPendulumSongSec / secondsPerBar;
        playhead.style.display = "block"; playhead.style.transform = "translateX(" + x + "px)"; playhead.style.visibility = x - scroller.scrollLeft < colWidth() - 1 ? "hidden" : "";
        const text = bar.label + " · compás " + (bar.barIndex + 1); if (where.textContent !== text) where.textContent = text;
        return x;
      }
      const secAt = (clientX) => {
        let best = 0; for (let i = 0; i < flatTimeline.length; i += 4) { const r = flatTimeline[i].chordCellEl.getBoundingClientRect(); if (clientX < r.left) break; best = flatTimeline[i].startSec + Math.min(.999, (clientX - r.left) / r.width) * secondsPerBar; }
        return best;
      };
      // Que la línea se vea: solo se corre la hoja si quedó por fuera.
      const showLine = (x) => { const left = scroller.scrollLeft + colWidth(), right = scroller.scrollLeft + scroller.clientWidth; if (x < left || x > right - 40) scroller.scrollLeft = Math.max(0, x - colWidth() - 60); };
      setTimeout(() => { if (_contPlayheadRAF || !playhead.isConnected) return; if (_contScroll) scroller.scrollLeft = _contScroll; placeLine(_lineBars * secondsPerBar); }, 0); // tras redibujar, sigue donde estaba
      scroller.addEventListener("scroll", () => { if (scroller.isConnected) _contScroll = scroller.scrollLeft; if (!_contPlayheadRAF) placeLine(_currentPendulumSongSec); }, { passive: true });
      // Si está sonando, sigue desde ahí; si no, el próximo ▶ arranca ahí.
      function goTo(sec) {
        const again = _chartRhythmTimer && _songRun; if (again) stopChartRhythmConsole({ stopAudio: true });
        showLine(placeLine(sec)); placeLine(sec); if (again) startChartRhythmConsole(getActiveChartPanel(), Object.assign({}, _songRun));
      }

      // Arrastrar la línea: la hoja solo se corre al llegar a los bordes.
      const seekFromClientX = (clientX) => {
        const r = scroller.getBoundingClientRect(); if (clientX > r.right - 30) scroller.scrollLeft += 24; else if (clientX < r.left + colWidth() + 20) scroller.scrollLeft -= 24;
        placeLine(secAt(Math.max(r.left + colWidth(), clientX)));
      };
      // Un toque en la regla, o en un canal grabado, pone la línea ahí.
      let press = null; scroller.addEventListener("pointerdown", (e) => { press = [e.clientX, e.clientY]; }, true);
      scroller.addEventListener("click", (e) => {
        if (!press || Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5 || !e.target.closest(".s936-ch-cont-rulercell,.s936tr-lanetrack") || e.target.closest("button")) return; goTo(secAt(e.clientX));
      }, true);
      const onLineTo = (e) => goTo((Number(e.detail?.bars) || 0) * secondsPerBar);
      const onColumns = () => requestAnimationFrame(() => { if (!_contPlayheadRAF && playhead.isConnected) placeLine(_currentPendulumSongSec); });
      const column = scroller.querySelector(".s936-ch-cont-headerspacer"); if (column) new ResizeObserver(onColumns).observe(column); // al colapsar la barra, la línea se queda en su compás

      let draggingPlayhead = false;
      playhead.addEventListener("mousedown", (e) => {
        draggingPlayhead = true;
        seekFromClientX(e.clientX);
        e.preventDefault();
      });
      // Owner: "posiciono el péndulo y no graba a partir de ahí" -- causa
      // real encontrada: si el mouseup se pierde alguna vez (el mouse se
      // suelta fuera de la ventana, un modal roba el foco, etc.),
      // draggingPlayhead se queda pegado en true PARA SIEMPRE -- después,
      // CUALQUIER movimiento del mouse en CUALQUIER parte de la página
      // (ej. moviéndose hacia el botón de Grabar) reposiciona el péndulo
      // solo, sin que el usuario esté arrastrando nada a propósito. Se
      // agrega una red de seguridad: si llega un mousemove con
      // e.buttons===0 (ningún botón apretado) mientras se creía que se
      // estaba arrastrando, es que el arrastre ya terminó de verdad (el
      // mouseup no llegó) -- se corta ahí, no se sigue moviendo el péndulo.
      window.addEventListener("mousemove", (e) => {
        if (!draggingPlayhead) return;
        if (e.buttons === 0) { draggingPlayhead = false; return; }
        seekFromClientX(e.clientX);
      });
      window.addEventListener("mouseup", () => { draggingPlayhead = false; });
      playhead.addEventListener("touchstart", (e) => {
        draggingPlayhead = true;
        if (e.touches[0]) seekFromClientX(e.touches[0].clientX);
      }, { passive: true });
      window.addEventListener("touchmove", (e) => {
        if (draggingPlayhead && e.touches[0]) seekFromClientX(e.touches[0].clientX);
      }, { passive: true });
      window.addEventListener("touchend", () => { draggingPlayhead = false; });

      // Limpiar cualquier oyente/animación de una vista continua anterior
      // antes de crear la nueva — evita que se acumulen oyentes duplicados
      // cada vez que se vuelve a renderizar.
      if (_contPlayheadCleanup) { try { _contPlayheadCleanup(); } catch(_) {} }
      if (_contPlayheadRAF) { try { cancelAnimationFrame(_contPlayheadRAF); } catch(_) {} _contPlayheadRAF = null; }

      let activeChordEl = null;
      let activeLyricEl = null;
      let activeBarEl = null; // Cambio 393: rastrea el COMPÁS (no el tiempo/segmento) para el auto-scroll
      function clearHighlight() {
        if (activeChordEl) { activeChordEl.classList.remove("is-playing"); activeChordEl = null; }
        if (activeLyricEl) { activeLyricEl.classList.remove("active-word"); activeLyricEl = null; }
      }

      function tick(anchorSec, wallStart) {
        // Cambio 428: toda la función envuelta en try/catch — Val
        // reportó que el auto-scroll se corta después de la primera
        // pantalla mientras el audio sigue sonando. Eso encaja
        // perfectamente con un error silencioso acá adentro: si tick()
        // tira una excepción en cualquier punto (por ejemplo, un
        // elemento que quedó "viejo" tras un re-render a mitad de
        // reproducción), el encadenado de requestAnimationFrame se corta
        // para siempre sin avisar — pero el audio (que corre aparte, con
        // su propio setInterval en startChartRhythmConsole) sigue de
        // largo, sin depender de esto. Ahora, si algo falla, se loguea y
        // se sigue programando el siguiente frame de todas formas, en
        // vez de morir en silencio.
        try {
        const ctx = window.__studio936AudioCtx;
        const nowSec = ctx ? ctx.currentTime : (Date.now() / 1000);
        const elapsed = nowSec - wallStart;
        const posSec = anchorSec + elapsed;
        const bar = flatTimeline.find(b => posSec >= b.startSec && posSec < b.endSec);
        if (bar) {
          // Cambio 388: resalta el SEGMENTO de acorde y la PALABRA de
          // letra del tiempo exacto (bar.chordSegEl / bar.lyricWordEl),
          // no la celda entera del compás — así, en un compás con varios
          // acordes/palabras, el resaltado avanza tiempo por tiempo
          // (karaoke real), en vez de iluminar los 4 de una sola vez.
          const nextChordEl = bar.chordSegEl || bar.chordCellEl;
          const nextLyricEl = bar.lyricWordEl;
          if (nextChordEl !== activeChordEl || nextLyricEl !== activeLyricEl) {
            clearHighlight();
            activeChordEl = nextChordEl;
            activeLyricEl = nextLyricEl;
            if (activeChordEl) activeChordEl.classList.add("is-playing");
            if (activeLyricEl) activeLyricEl.classList.add("active-word");
          }
          // La hoja corre pareja por debajo de la línea, que se mantiene en el centro de lo visible (sin contar la columna de canales).
          const x = placeLine(posSec); scroller.scrollLeft = Math.max(0, x - colWidth() - Math.max(0, scroller.clientWidth - colWidth()) / 2); playhead.style.visibility = "";
          if (bar.chordCellEl !== activeBarEl) {
            activeBarEl = bar.chordCellEl;
          }
          _contPlayheadRAF = requestAnimationFrame(() => tick(anchorSec, wallStart));
        } else {
          // Se acabó el reloj plano (llegó al final de la canción) — se
          // detiene solo, sin esperar el evento de stop.
          placeLine(0); // se acabó la canción: la línea vuelve al inicio
          clearHighlight();
          activeBarEl = null;
          _contPlayheadRAF = null;
        }
        } catch (tickError) {
          console.warn("Cambio 428: tick() falló, se reintenta en el próximo frame en vez de cortar el auto-scroll", tickError);
          _contPlayheadRAF = requestAnimationFrame(() => tick(anchorSec, wallStart));
        }
      }

      let lastStart = null;
      const onPracticeLoop = () => { if (lastStart) onPracticeStart({ detail: lastStart.again || lastStart }); }; // al repetir, la línea también vuelve
      function onPracticeStart(ev) {
        const ctx = window.__studio936AudioCtx;
        const wallStart = ctx ? ctx.currentTime : (Date.now() / 1000);
        const scope = ev?.detail?.scope;
        const sectionKey = ev?.detail?.section;
        const anchorSec = (scope !== "song" && sectionKey && sectionAnchors[sectionKey] != null)
          ? sectionAnchors[sectionKey] + (Number(ev.detail.bar) || 0) * secondsPerBar
          : 0;
        lastStart = ev?.detail || null;
        if (_contPlayheadRAF) cancelAnimationFrame(_contPlayheadRAF);
        tick(anchorSec, wallStart);
      }

      function onPracticeStop() {
        if (_contPlayheadRAF) { cancelAnimationFrame(_contPlayheadRAF); _contPlayheadRAF = null; }
        // Owner: el péndulo "debe viajar con el play" y "se puede mover
        // manualmente" -- se lo trata como un marcador de posición real,
        // no un indicador que aparece/desaparece: al pausar/detener
        // queda quieto donde iba (no se oculta), como el cabezal de una
        // grabadora real, listo para arrastrarse o para retomar en el
        // próximo Play.
        clearHighlight();
      }

      window.addEventListener("studio936:chart-practice-start", onPracticeStart);
      window.addEventListener("studio936:chart-practice-stop", onPracticeStop);
      window.addEventListener("studio936:chart-practice-loop", onPracticeLoop); window.addEventListener("studio936:line-to", onLineTo);
      // Cambio 261 (arreglo): el botón "Tocar Sección" del header usa un
      // motor de reproducción distinto (dentro de app.js, sin tocarlo)
      // que avisa con OTRO evento: studio936:main-transport-state. Se
      // escucha también aquí, adaptando su forma (active:true/false) a
      // las mismas funciones de arranque/parada de siempre.
      function onMainTransportState(ev) {
        if (ev?.detail?.active) {
          const scope = ev.detail.playAllMode ? "song" : "section";
          onPracticeStart({ detail: { section: ev.detail.section, scope } });
        } else {
          onPracticeStop();
        }
      }
      window.addEventListener("studio936:main-transport-state", onMainTransportState);
      _contPlayheadCleanup = () => {
        window.removeEventListener("studio936:chart-practice-start", onPracticeStart);
        window.removeEventListener("studio936:chart-practice-stop", onPracticeStop);
        window.removeEventListener("studio936:chart-practice-loop", onPracticeLoop); window.removeEventListener("studio936:line-to", onLineTo);
        window.removeEventListener("studio936:main-transport-state", onMainTransportState);
      };
    }

    if (_chartContinuousViewOn) {
      renderContinuousTimelineView(body);
    } else {
    body.classList.add("is-sheet");
    body.appendChild(buildSheetTools(arrangement));
    _lastSongSectionBoundaries = [];
    let sheetSec = 0;
    arrangement.forEach((item, arrIndex) => {
      const _itemInstanceKey = computeSectionInstanceKey(arrangement, arrIndex);
      let chords = sections[item.section] || [];
      const totalMeasures = sectionBars[item.section]
        || Number(item.bars)
        || chords.reduce((s, c) => s + (Number(c.bars) || 1), 0)
        || 4;
      if (!Array.isArray(chords) || !chords.length) {
        // Cambio 239: no generar acordes por defecto en canciones nuevas
        const _mainProj = JSON.parse(localStorage.getItem("studio936ComposerV25SongStructure") || "{}");
        if(!_mainProj.isNewSong) chords = defaultSectionChordsForChart(item.section, totalMeasures);
      }

      prepopulate(item.section, chords);
      let beatsData = getBeatsData(item.section);
      const rhythmData = getRhythmData(item.section);

      if (Object.keys(beatsData).length === 0 && chords.length > 0) {
        beatsData = {};
        chords.forEach((chord, idx) => {
          const bars = Math.max(1, Number(chord.bars) || 1);
          beatsData[idx + "_0"] = chord.name || "";
        });
        try {
          const d = JSON.parse(localStorage.getItem("s936_chart_beats_v1") || "{}");
          d[item.section] = beatsData;
          localStorage.setItem("s936_chart_beats_v1", JSON.stringify(d));
        } catch(_) {}
      }

      const barMap = {};
      let bi = 0;
      chords.forEach(chord => {
        const bars = Math.max(1, Number(chord.bars) || 1);
        for (let k = 0; k < bars; k++) {
          barMap[bi + k] = { chord, totalBars: bars, isFirst: k === 0 };
        }
        bi += bars;
      });

      const sec = document.createElement("div");
      sec.className = "s936-ch-sec";
      sec.dataset.instance = _itemInstanceKey;
      const secLen = totalMeasures * 240 / getSongBpm();
      _lastSongSectionBoundaries.push({ section: item.section, instanceKey: _itemInstanceKey, label: item.label || item.section, startSec: sheetSec, endSec: sheetSec += secLen, bars: totalMeasures });
      const sectionVisualType = String(item.type || item.section || "").toLowerCase();
      sec.dataset.partType = sectionVisualType;

      const hd = document.createElement("div");
      hd.className = "s936-ch-sec-hd";
      const badge = document.createElement("span");
      badge.className = "s936-ch-sec-badge";
      badge.dataset.partType = sectionVisualType;
      badge.textContent = item.label || item.section;
      badge.style.setProperty("--sec", SECTION_COLORS[sectionVisualType] || DEFAULT_SECTION_COLOR);
      if (Math.max(1, Number(item.repeat) || 1) > 1) {
        const repeatBadge = document.createElement("span");
        repeatBadge.className = "s936-ch-sec-repeat-badge";
        repeatBadge.textContent = "x" + Math.max(1, Number(item.repeat) || 1);
        repeatBadge.title = "Esta sección se repite " + Math.max(1, Number(item.repeat) || 1) + " veces";
        hd.appendChild(repeatBadge);
      }
      const navLabel = sectionNavLabel(item.navMark);
      if (navLabel) {
        const navBadge = document.createElement("span");
        navBadge.className = "s936-ch-sec-navmark-badge";
        navBadge.textContent = navLabel;
        navBadge.title = "Marca de navegación definida en Editar parte";
        hd.appendChild(navBadge);
      }
      const sinfo = document.createElement("span");
      sinfo.className = "s936-ch-sec-info";
      sinfo.textContent = chords.length + " acordes · " + totalMeasures + " comp.";
      hd.append(badge, sinfo, buildSectionPlay(item.section, _itemInstanceKey, item.label || item.section));
      sec.appendChild(hd);

      const secMarks = sectionMarks(item.section);
      if (secMarks.length) {
        const navLine = document.createElement("div");
        navLine.className = "s936-ch-section-navline";
        secMarks
          .slice()
          .sort((a, b) => Number(a.bar || 0) - Number(b.bar || 0))
          .forEach((mark) => {
            const info = navInfo(mark.type);
            const badgeMark = document.createElement("span");
            badgeMark.className = "s936-ch-nav-badge " + (info.cls || "");
            badgeMark.textContent = formatNavigationMark(mark);
            navLine.appendChild(badgeMark);
          });
        sec.appendChild(navLine);
      }

      const onRerender = () => render({ container, instrument: inst, onChordEdit });

      for (let i = 0; i < totalMeasures; i += COLS) {
        const row = document.createElement("div");
        row.className = "s936-ch-row";
        const line = document.createElement("div");
        line.className = "s936-ch-line";

        for (let j = 0; j < COLS; j++) {
          const barIndex = i + j;
          if (barIndex >= totalMeasures) {
            const empty = document.createElement("div");
            empty.className = "s936-ch-bar-none";
            line.appendChild(empty);
            continue;
          }
          const barInfo = barMap[barIndex];
          const barEl = renderBar({
            barIndex,
            sectionKey: item.section,
            beatsData,
            rhythmData,
            barInfo,
            inst,
            voicingLibrary,
            onRerender,
            navMarks: marksForBar(item.section, barIndex)
          });
          if (sheetMelody && lyricsInMelody(_itemInstanceKey)) barEl.querySelector(".s936-ch-lyric-line")?.remove();
          line.appendChild(barEl);
        }
        row.appendChild(line);
        sec.appendChild(row);
        if (sheetMelody) { try { window.Studio936Pentagram?.renderSheetLine?.(row, _itemInstanceKey, { from: i, bars: Math.min(COLS, totalMeasures - i), cols: COLS }); } catch(_) {} }
        try { const last = i + COLS >= totalMeasures, from = Math.floor(i / 4) * 4; if (last || (i + COLS) % 4 === 0) window.Studio936Bloques?.mount(row, { key: _itemInstanceKey, from, bars: Math.min(4, totalMeasures - from), cols: 4, label: item.label || item.section }); } catch(e) { console.warn("[Bloques]", e); }
      }

      sec.appendChild(Object.assign(document.createElement("div"), { className: "s936-ch-dblbar" }));
      body.appendChild(sec);
    });
    }

    container.appendChild(body);
    container.addEventListener("click", () => closePopups());

    // Cambio 102: si el redibujado apagó una sesión de práctica que estaba
    // activa (ej. el usuario cambió de instrumento mientras sonaba), la
    // retomamos automáticamente sobre el nuevo contenido ya renderizado —
    // antes esto dejaba el reproductor "frenado" en silencio, sin avisar.
    if (_lastPracticeStartOptions) {
      const resumeOptions = _lastPracticeStartOptions;
      setTimeout(() => { startChartRhythmConsole(container, resumeOptions); }, 0);
    }

    return { ok: true, version: VERSION };
  }

  // ─── HIGHLIGHT PLAYBACK ──────────────────────────────────────────────────

  // Cambio 51: resalta únicamente la palabra de letra que corresponde al tiempo activo,
  // tipo karaoke. Reutiliza las mismas coordenadas (sección/compás/tiempo) que ya usa
  // el resaltado de acordes; no agrega motor de audio nuevo.
  function syncActiveLyricWord(sectionKey, barIndex, beatIndex) {
    if (_activeLyricWordEl) {
      _activeLyricWordEl.classList.remove("active-word");
      _activeLyricWordEl = null;
    }
    if (sectionKey == null || barIndex == null || beatIndex == null) return;

    // Cambio 52: si el tiempo activo cae dentro de una palabra sostenida (2T/3T/4T),
    // hay que resaltar la celda "dueña" (donde vive el texto), no la celda vacía actual.
    const beatSelector = `.s936-ch-lyric-beat[data-section="${sectionKey}"][data-bar="${barIndex}"][data-beat="${beatIndex}"]`;
    const beatSpan = document.querySelector(beatSelector);
    const ownerBeat = beatSpan ? (beatSpan.dataset.owner ?? beatIndex) : beatIndex;

    const ownerSelector = `.s936-ch-lyric-beat[data-section="${sectionKey}"][data-bar="${barIndex}"][data-beat="${ownerBeat}"]`;
    const wordEl = document.querySelector(ownerSelector);
    if (wordEl) {
      wordEl.classList.add("active-word");
      _activeLyricWordEl = wordEl;
    }
  }

  function highlightBeat(sectionKey, barIndex, beatIndex) {
    if (_activeBeatEl) {
      _activeBeatEl.classList.remove("active-beat");
    }
    if (_activeBarEl) {
      _activeBarEl.classList.remove("s936-cb-active");
    }

    const selector = `.s936-ch-beat[data-section="${sectionKey}"][data-bar="${barIndex}"][data-beat="${beatIndex}"]`;
    const beatEl = document.querySelector(selector);
    
    if (beatEl) {
      beatEl.classList.add("active-beat");
      _activeBeatEl = beatEl;
      
      const barEl = beatEl.closest(".s936-ch-bar");
      if (barEl) {
        barEl.classList.add("s936-cb-active");
        _activeBarEl = barEl;
        barEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }

    syncActiveLyricWord(sectionKey, barIndex, beatIndex);
  }

  function highlightBar(sectionKey, barIndex) {
    if (_activeBarEl) _activeBarEl.classList.remove("s936-cb-active");
    const el = document.querySelector(`.s936-ch-bar[data-section="${sectionKey}"][data-bar="${barIndex}"]`);
    if (el) {
      el.classList.add("s936-cb-active");
      _activeBarEl = el;
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  // ─── PLAYBACK SYNC ──────────────────────────────────────────────────────
  function startPlaybackSync() {
    if (_playbackInterval) {
      clearInterval(_playbackInterval);
      _playbackInterval = null;
    }
    
    const player = window.Studio936Player || window.player || window._player;
    if (!player) {
      console.warn("Studio936: Player no encontrado para sync");
      return;
    }
    
    try {
      const pos = player.getCurrentPosition?.();
      if (pos) {
        _currentPlaybackPos = pos;
        const { section, bar, beat } = pos;
        if (section && bar !== undefined && beat !== undefined) {
          highlightBeat(section, bar, beat);
        }
      }
    } catch(e) {}
    
    _playbackInterval = setInterval(() => {
      try {
        const pos = player.getCurrentPosition?.();
        if (pos) {
          const { section, bar, beat } = pos;
          if (section && bar !== undefined && beat !== undefined) {
            if (!_currentPlaybackPos || 
                _currentPlaybackPos.section !== section ||
                _currentPlaybackPos.bar !== bar ||
                _currentPlaybackPos.beat !== beat) {
              _currentPlaybackPos = pos;
              highlightBeat(section, bar, beat);
            }
          }
        }
      } catch(e) {}
    }, 150);
  }

  function stopPlaybackSync() {
    if (_playbackInterval) {
      clearInterval(_playbackInterval);
      _playbackInterval = null;
    }
    _currentPlaybackPos = null;
  }

  // ─── MOUNT / UNMOUNT ─────────────────────────────────────────────────────
  let _savedFretDisplay = null;
  let _savedPianoDisplay = null;
  let _savedMainChildren = null;
  let _savedMainStyle = null;
  let _savedStatusBarState = null;
  let _savedStageSurfaces = null;
  let _chartActive = false;
  let _chartTransportCaptureHandler = null;

  const CHART_STAGE_SURFACE_SELECTORS = [
    "#pianoContainer",
    "#fretboardContainer",
    "#keyboardContainer",
    "#instrumentSurface",
    "#editorInstrumentSurface",
    "#stringSurfaceContainer",
    ".piano-container",
    ".fretboard-container",
    ".keyboard-container",
    ".instrument-surface",
    ".main-instrument-surface",
    ".s936-main-piano",
    ".s936-fretboard",
    ".editor-instrument-surface",
    "[data-s936-surface]"
  ];

  function getActiveChartPanel() {
    return document.getElementById("s936-chart-view-panel");
  }

  function setMainTransportChartState(on) {
    ["playBtn", "playSongBtn"].forEach((id) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.classList.toggle("s936-chart-transport-on", !!on);
      btn.setAttribute("data-s936-chart-controlled", on ? "1" : "0");
    });
  }

  // Cambio 152: el Chart siempre dispara la práctica de canción completa
  // (scope:"song") al interceptar el botón Play principal — por eso, cuando
  // SÍ arranca/detiene esa práctica, hay que usar el mismo par de clases que
  // app.js usa para el modo "canción" (btn-all / btn-all.btn-song-active),
  // así los 4 íconos de imagen (Play Sección, Pause Sección, Play Canción,
  // Pause Canción) cambian correctamente en vez de quedarse pegados en el
  // ícono equivocado o sin ninguno. Deliberadamente separado de
  // setMainTransportChartState(): esa otra función también se llama al
  // simplemente cerrar el panel del Chart (unbind), momento en el que NO se
  // debe tocar el ícono si no hubo un play/stop real.
  function setPlayIconChartState(on) {
    ["playBtn", "playSongBtn"].forEach((id) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.className = on ? "btn btn-all btn-song-active" : "btn btn-all";
    });
  }

  function bindMainTransportToChart() {
    if (_chartTransportCaptureHandler) return;
    _chartTransportCaptureHandler = (event) => {
      if (!_chartActive) return;
      const btn = event.target?.closest?.("#playBtn,#playSongBtn");
      if (!btn) return;

      const panel = getActiveChartPanel();
      if (!panel) return;

      // Cambio 27: cuando el Chart está abierto, los Play superiores disparan
      // la misma práctica de canción completa del Chart. La mini consola izquierda
      // queda para practicar la parte/sección.
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();

      const alreadyOn = !!_chartRhythmTimer;
      // Cambio 28: ambos Play superiores son el mismo mando de canción completa.
      // Si ya está corriendo, cualquiera de los dos detiene; si está detenido, cualquiera arranca.
      if (alreadyOn) {
        stopChartRhythmConsole({ stopAudio: true, stopBridge: true });
        setMainTransportChartState(false);
        setPlayIconChartState(false);
        return;
      }

      const ok = startChartRhythmConsole(panel, {
        withPulse: false,
        scope: "song",
        fromLine: true,
        sourceLabel: "Canción completa"
      });
      setMainTransportChartState(!!ok);
      setPlayIconChartState(!!ok);
    };
    document.addEventListener("click", _chartTransportCaptureHandler, true);
  }

  function unbindMainTransportToChart() {
    if (_chartTransportCaptureHandler) {
      document.removeEventListener("click", _chartTransportCaptureHandler, true);
      _chartTransportCaptureHandler = null;
    }
    setMainTransportChartState(false);
  }

  function startChartSongPractice(container, options = {}) {
    return startChartRhythmConsole(container || getActiveChartPanel(), Object.assign({ fromLine: true }, options, { scope: "song" }));
  }

  function startChartSectionPractice(container, section, options = {}) {
    return startChartRhythmConsole(container || getActiveChartPanel(), Object.assign({}, options, {
      scope: "section",
      section: section || getCurrentChartSectionKey()
    }));
  }

  function getCurrentChartSectionKey() {
    try {
      const sel = document.getElementById("sectionSelect");
      if (sel?.value) return sel.value;
    } catch(_) {}
    try {
      const ed = window.Studio936AppBridge?.getEditorState?.();
      if (ed?.section) return ed.section;
      if (ed?.selectedSection) return ed.selectedSection;
    } catch(_) {}
    try {
      const panel = getActiveChartPanel();
      const first = panel?.querySelector?.(".s936-ch-sec") || panel?.querySelector?.(".s936-ch-beat");
      return first?.dataset?.section || "";
    } catch(_) {}
    return "";
  }

  function hideOnlyMainVisualSurfaces(main) {
    const found = new Set();
    CHART_STAGE_SURFACE_SELECTORS.forEach((sel) => {
      try {
        document.querySelectorAll(sel).forEach((el) => {
          if (!el || el.id === "s936-chart-view-panel" || el.closest("#s936-chart-view-panel")) return;
          if (main && !main.contains(el)) return;
          const text = String(el.textContent || "").toLowerCase();
          const idc = String((el.id || "") + " " + (el.className || "")).toLowerCase();
          if (/start groove|escuchar canción|play full song|metronome|metrónomo|solo on|solo off|guardar local|save local/.test(text)) return;
          if (/button|toolbar|controls|transport|topbar/.test(idc) && !/piano|fret|keyboard|surface|string/.test(idc)) return;
          found.add(el);
        });
      } catch(_) {}
    });
    if (!_savedStageSurfaces) {
      _savedStageSurfaces = Array.from(found).map((el) => ({
        el,
        display: el.style.display,
        visibility: el.style.visibility,
        height: el.style.height,
        minHeight: el.style.minHeight,
        maxHeight: el.style.maxHeight,
        overflow: el.style.overflow,
        opacity: el.style.opacity,
        pointerEvents: el.style.pointerEvents
      }));
    }
    (_savedStageSurfaces || []).forEach((item) => {
      const el = item?.el;
      if (!el) return;
      el.classList.add("s936-chart-hidden-surface");
      el.style.display = "none";
      el.style.visibility = "hidden";
      el.style.height = "0px";
      el.style.minHeight = "0px";
      el.style.maxHeight = "0px";
      el.style.overflow = "hidden";
      el.style.opacity = "0";
      el.style.pointerEvents = "none";
    });
  }

  function restoreMainVisualSurfaces() {
    if (!_savedStageSurfaces) return;
    _savedStageSurfaces.forEach((item) => {
      const el = item?.el;
      if (!el) return;
      el.classList.remove("s936-chart-hidden-surface");
      el.style.display = item.display || "";
      el.style.visibility = item.visibility || "";
      el.style.height = item.height || "";
      el.style.minHeight = item.minHeight || "";
      el.style.maxHeight = item.maxHeight || "";
      el.style.overflow = item.overflow || "";
      el.style.opacity = item.opacity || "";
      el.style.pointerEvents = item.pointerEvents || "";
    });
    _savedStageSurfaces = null;
  }

  function mountInRightPanel({ onChordEdit } = {}) {
    const main = document.querySelector("main.main") || document.querySelector("main");
    if (!main) return { ok: false, reason: "main-not-found" };

    try { window.Studio936InstrumentSurfaceManager?.stopObserver?.(); } catch(_) {}

    // Cambio 5: el Chart entra dentro del panel grande derecho real, no dentro del panel izquierdo de Suite Pro.
    const prev = document.getElementById("s936-chart-view-panel");
    if (prev) {
      if (prev._resizeHandler) window.removeEventListener("resize", prev._resizeHandler);
      prev.remove();
    }

    if (!_savedMainStyle) {
      _savedMainStyle = {
        position: main.style.position,
        overflow: main.style.overflow,
        minHeight: main.style.minHeight
      };
    }

    // Cambio 23: NO escondemos los comandos Groove/Play/Metronomo del Main.
    // Solo retiramos visualmente la superficie grande del instrumento para que el Chart sea el escenario.
    document.body?.classList?.add("s936-chart-stage");
    hideOnlyMainVisualSurfaces(main);

    main.style.position = main.style.position || "relative";
    main.style.overflow = "auto";
    main.style.minHeight = main.style.minHeight || "620px";

    const chartEl = document.createElement("div");
    chartEl.id = "s936-chart-view-panel";
    chartEl.className = "s936-chart-main-panel";
    chartEl.style.isolation = "isolate";
    // Cambio 27: colocar el Chart al inicio del escenario main para eliminar
    // la banda visual vacía y subir los compases.
    main.insertBefore(chartEl, main.firstChild);

    const edState = window.Studio936AppBridge?.getEditorState?.() || {};
    render({
      container: chartEl,
      instrument: getMainSelectedChartInstrument() || edState.instrument || _chartInstrument || "piano",
      onChordEdit
    });

    _chartActive = true;
    bindMainTransportToChart();
    setTimeout(startPlaybackSync, 500);

    return { ok: true, version: VERSION, target: "main.main" };
  }

  function unmountFromRightPanel() {
    _chartActive = false;
    _activeBarEl = null;
    _activeBeatEl = null;
    _activeLyricWordEl = null; // Cambio 51
    stopPlaybackSync();
    unbindMainTransportToChart();

    try { window.Studio936InstrumentSurfaceManager?.startObserver?.(); } catch(_) {}

    const chartEl = document.getElementById("s936-chart-view-panel");
    if (chartEl) {
      if (chartEl._resizeHandler) window.removeEventListener("resize", chartEl._resizeHandler);
      chartEl.remove();
    }

    restoreMainVisualSurfaces();

    if (_savedMainChildren) {
      _savedMainChildren.forEach((item) => {
        if (item?.el) {
          item.el.style.display = item.display || "";
          item.el.style.visibility = item.visibility || "";
        }
      });
      _savedMainChildren = null;
    }

    const main = document.querySelector("main.main") || document.querySelector("main");
    if (main && _savedMainStyle) {
      main.style.position = _savedMainStyle.position || "";
      main.style.overflow = _savedMainStyle.overflow || "";
      main.style.minHeight = _savedMainStyle.minHeight || "";
      _savedMainStyle = null;
    }
    document.body?.classList?.remove("s936-chart-stage");

    const fc = document.getElementById("fretboardContainer");
    const pc = document.getElementById("pianoContainer");
    if (fc && _savedFretDisplay !== null) { fc.style.display = _savedFretDisplay; _savedFretDisplay = null; }
    if (pc && _savedPianoDisplay !== null) { pc.style.display = _savedPianoDisplay; _savedPianoDisplay = null; }
  }

  function downloadFile() {
    const content = document.getElementById("s936-chart-view-panel")?.outerHTML || "";
    const blob = new Blob([content], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "studio936-chart.html";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  window.highlightChartBeat = (section, bar, beat) => {
    const el = document.querySelector(
      `.s936-ch-beat[data-section="${section}"][data-bar="${bar}"][data-beat="${beat}"]`
    );
    if (el) {
      document.querySelectorAll('.s936-ch-beat.active-beat').forEach(b => b.classList.remove('active-beat'));
      el.classList.add('active-beat');
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    // Cambio 51: mismo puente, ahora también resalta la palabra de letra tipo karaoke.
    syncActiveLyricWord(section, bar, beat);
  };


  if (!window.__s936ChartLyricsCambio45Bound) {
    window.__s936ChartLyricsCambio45Bound = true;
    window.addEventListener("studio936:section-lyrics-updated", () => {
      try {
        const panel = document.getElementById("s936-chart-view-panel");
        if (panel) render({ container: panel, instrument: _chartInstrument });
      } catch(_) {}
    });
  }

  // Cambio 495: mismo patrón exacto que el de arriba (letras), pero para
  // tomas grabadas. Antes de esto, guardar una toma nueva la dejaba
  // bien guardada, pero la Vista Continua ya se había dibujado una sola
  // vez al cargar la página — nada le avisaba que había algo nuevo para
  // mostrar. Val lo reportó: "grabo, pero no agrega canal".
  if (!window.__s936ChartTakeSavedCambio495Bound) {
    window.__s936ChartTakeSavedCambio495Bound = true;
    window.addEventListener("studio936:take-saved", () => {
      try {
        const panel = document.getElementById("s936-chart-view-panel");
        if (panel) render({ container: panel, instrument: _chartInstrument });
      } catch(_) {}
    });
  }

  // Owner: mismo patrón -- "Auto-Acordes" (paso 2/3 del pentagrama) escribe
  // acordes nuevos en project.sections vía el bridge, pero la Vista Continua
  // ya estaba dibujada; sin este listener el acorde quedaba guardado pero
  // invisible hasta recargar la página.
  if (!window.__s936ChartPentagramChordsBound) {
    window.__s936ChartPentagramChordsBound = true;
    window.addEventListener("studio936:section-chords-updated", () => {
      try {
        const panel = document.getElementById("s936-chart-view-panel");
        if (panel) render({ container: panel, instrument: _chartInstrument });
      } catch(_) {}
    });
  }

  // Cambio 72: diagnóstico manual — compara las claves de sección guardadas
  // en localStorage contra las que el Chart está usando AHORA MISMO en
  // pantalla para dibujar los compases. Si no coinciden, ahí está el bug.
  // Se puede llamar desde la consola del navegador escribiendo:
  //   s936DebugLyrics()
  function debugLyrics() {
    const stored = readSectionLyricsStore();
    const domSections = new Set();
    document.querySelectorAll("[data-section]").forEach((el) => {
      if (el.dataset.section) domSections.add(el.dataset.section);
    });
    console.log("%c[S936 DEBUG] Letra guardada en localStorage (por sección):", "color:#0ff;font-weight:bold");
    console.log(stored);
    console.log("%c[S936 DEBUG] Claves de sección que el Chart usa AHORA en pantalla:", "color:#ff0;font-weight:bold");
    console.log(Array.from(domSections));
    console.log("%c[S936 DEBUG] ¿Coincide cada una con datos guardados?", "color:#0f0;font-weight:bold");
    domSections.forEach((sec) => {
      const hasData = !!(stored[sec] && (stored[sec].lines || stored[sec].beats));
      console.log(
        (hasData ? "✅ " : "❌ ") + JSON.stringify(sec) + " → " + (hasData ? "SÍ tiene letra guardada con esta clave exacta" : "NO se encontró letra guardada con esta clave exacta")
      );
    });
    return { stored, domSections: Array.from(domSections) };
  }
  window.s936DebugLyrics = debugLyrics;

  // ── Puente con la Melodía guía (js/acordes-guia.js) ──
  // Lee los compases como se ven, ofrece los mapas de siempre y guarda por el mismo camino del Chord Maker.
  const GUIDE_STORES = ["s936_chart_beats_v1", "s936_chart_rhythm_v1", "s936_chart_voicings_v1"];
  const readJson = (key) => { try { return JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch(_) { return {}; } };
  const guideInst = () => normalizeChartInstrumentId(_chartInstrument || "piano");
  const guideApi = {
    bars() {
      const draft = readStructureDraftSnapshot(), bridge = window.Studio936AppBridge, own = readJson("s936_suitepro_structure_v4")?.draft?.clones || {};
      const arrangement = decorateArrangementWithStructureMeta(draft?.arrangement || bridge?.getArrangement?.() || []), sections = draft?.edState?.sections || bridge?.getEditorState?.()?.sections || {};
      const total = getSectionBars(), rows = [], seen = {};
      arrangement.forEach((item, i) => {
        const key = computeSectionInstanceKey(arrangement, i), first = seen[item.section];
        if (first) { first.keys.push(key); return; }
        const chords = sections[item.section] || [], count = total[item.section] || Number(item.bars) || chords.reduce((n, c) => n + (Number(c.bars) || 1), 0) || 4;
        const mine = !draft || !!own[item.section]?.items?.length, beats = getBeatsData(item.section), base = {}, keys = seen[item.section] = { keys: [key] };
        let at = 0; chords.forEach((c) => { for (let k = 0; k < Math.max(1, Number(c.bars) || 1); k++) base[at++] = c.name || ""; });
        for (let bar = 0; bar < count; bar++) {
          const list = []; let name = null;
          for (let t = 0; t < 4; t++) { const v = t ? beats[bar + "_" + t] : beats[bar + "_0"] || base[bar] || ""; if (v !== undefined && v !== name) { name = v; if (v) list.push({ beat: t, name: v }); } }
          const typed = [0, 1, 2, 3].some((t) => beats[bar + "_" + t] && (t || beats[bar + "_0"] !== base[bar]));
          rows.push({ section: item.section, label: item.label || item.section, bar, chords: list, filler: !mine && !typed, get keys() { return keys.keys; } });
        }
      });
      return rows;
    },
    // Devuelve cómo estaba, para poder deshacer.
    set(section, bar, beat, name, voicing) {
      const before = { section, bar, beat, was: GUIDE_STORES.map((k) => readJson(k)[section]) }, inst = guideInst();
      const next = this.bars().find((b) => b.section === section && b.bar === bar + 1), rhythm = getRhythmData(section), beats = getBeatsData(section);
      // Un acorde de varios compases: el siguiente conserva el suyo.
      if (next?.chords[0] && next.chords[0].beat === 0 && !next.filler && ![0, 1, 2, 3].some((t) => beats[(bar + 1) + "_" + t] || rhythm[(bar + 1) + "_" + t])) saveBeat(section, bar + 1, 0, next.chords[0].name);
      saveBeat(section, bar, beat, name); saveBeatRhythm(section, bar, beat, "hit"); repairBarRhythmAfterChordSave(section, bar, beat, name, "hit");
      saveBeatVoicing(section, bar, beat, inst, voicing || null);
      return before;
    },
    restore(before) { GUIDE_STORES.forEach((key, i) => { const all = readJson(key); if (before.was[i]) all[before.section] = before.was[i]; else delete all[before.section]; try { localStorage.setItem(key, JSON.stringify(all)); } catch(_) {} }); },
    saved: (section, bar, beat) => getBeatVoicing(section, bar, beat, guideInst()),
    sound: () => { const id = getMainInstrumentSelect()?.value; return id && id !== "drums" ? id : guideInst(); },
    midis(name, voicing) { const inst = guideInst(); return (voicing && chordVoicingToMidis(voicing, inst)) || realChartChordMidis(name, undefined, undefined, undefined, inst) || chordNameToPreviewMidis(name); },
    draw(name, voicing) { return guideInst() === "piano" ? miniPiano(voicing, name) : miniFret(voicing || calcFretVoicing(name, guideInst())); },
    // Los mapas verificados del Chart, a distintas alturas. Primero los que llevan la nota cantada arriba.
    maps(name, topPc) {
      const inst = guideInst(), { root, qualRaw } = raizYCalidadCruda(name), out = [], seen = new Set();
      const add = (voicing, label) => { const m = chordVoicingToMidis(voicing, inst), id = JSON.stringify(voicing.frets || voicing.midis); if (!m || !m.length || seen.has(id)) return; seen.add(id); const top = Math.max(...m), dedos = (voicing.frets || []).filter((f) => Number(f) > 0 && f !== "X").map(Number); out.push({ voicing, label, top, at: voicing.frets ? (dedos.length ? Math.min(...dedos) : 0) : top, hit: topPc != null && top % 12 === topPc }); };
      if (inst === "piano") {
        ENTRADAS_LIBRERIA.forEach((en) => DROPS_LIBRERIA.forEach((dr) => { const g = notasEntradaDrop(root, qualRaw, en.valor, dr.valor); if (!g) return; let m = g.offsets.map((o) => 60 + PC[root] + o); while (Math.max(...m) > 76) m = m.map((n) => n - 12); add({ midis: [...m].sort((a, b) => a - b) }, en.label + " · " + dr.label); }));
      } else {
        const base = calcFretVoicing(name, inst); if (base) add({ frets: [...base.frets] }, "Posición base");
        if (inst === "guitar") ENTRADAS_LIBRERIA.forEach((en) => DROPS_LIBRERIA.forEach((dr) => ORDENES_LIBRERIA.forEach((or) => obtenerVariantesEntradaDrop(root, qualRaw, en.valor, dr.valor, or.valor).forEach((v) => add({ frets: [...v.resultado.frets] }, en.label + " · " + dr.label)))));
        (window.Studio936Mapas?.find(name, inst) || []).forEach((v) => add({ frets: v.frets }, v.label));
      }
      const first = inst === "piano" ? [] : out.splice(0, 1), hits = out.filter((m) => m.hit).sort((a, b) => a.at - b.at), rest = out.filter((m) => !m.hit).sort((a, b) => a.at - b.at);
      const spread = (list, n) => list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.round(i * (list.length - 1) / (n - 1))]);
      const near = spread(hits, 5); return [...near, ...first, ...spread(rest, 9 - near.length - first.length)];
    },
    // Abre el Chord Maker de siempre, ya con el acorde sugerido.
    maker(section, bar, beat, name, voicing, done) {
      const inst = guideInst(), cell = document.querySelector('[data-guide="' + CSS.escape(section + "/" + bar) + '"]') || document.getElementById("s936-chart-view-panel") || document.body, self = this;
      showBeatPop(cell, "Acorde · Compás " + (bar + 1) + (beat ? " · Tiempo " + (beat + 1) : ""), name || "", inst, "hit", (val, chosen, mode) => {
        const before = self.set(section, bar, beat, val, val ? chosen : null); if (mode && mode !== "hit") saveBeatRhythm(section, bar, beat, mode); done(before);
      }, (preview) => setTimeout(() => openVoicingEditor(cell, section, bar, beat, preview || name, inst, () => done(null)), 0), voicing || null);
    }
  };

  return { 
    version: VERSION, 
    render, 
    mountInRightPanel, 
    unmountFromRightPanel, 
    highlightBar,
    highlightBeat,
    isActive: () => _chartActive,
    downloadFile,
    startPlaybackSync,
    stopPlaybackSync,
    startChartRhythmConsole,
    startChartSongPractice,
    startChartSectionPractice,
    stopChartRhythmConsole,
    setFocusSection,
    clearFocusSection,
    openVoicingEditor,
    debugLyrics,
    // Owner: "un canal se graba donde se necesite... si pasa de sección
    // a sección debe empalmar" -- track-recorder.js usa esto para
    // partir una grabación larga en pedazos exactos por sección al
    // guardarla (sin hueco ni corte). Lista en el mismo orden del
    // arreglo real (soporta secciones repetidas, ej. "Pre-coro" y
    // "Pre-coro BIS" comparten section:"prechorus" pero son dos
    // entradas separadas con su propio tramo de segundos).
    getSongSectionBoundaries: () => _lastSongSectionBoundaries.map((b) => Object.assign({}, b, { startSec: b.startSec / _practiceRate, endSec: b.endSec / _practiceRate })),
    getCurrentChartBpm,
    // Para el modo de práctica (js/practica.js).
    practice: {
      steps: (instance) => { const panel = getActiveChartPanel(); return instance ? stepsOfInstance(panel, instance) : expandSectionRepeatsInSteps(collectChartRhythmSteps(panel)); },
      start: (instance, loop, range) => startChartRhythmConsole(getActiveChartPanel(), instance ? { scope: "section", instance, loop, range, sourceLabel: "Práctica" } : { scope: "song", loop, sourceLabel: "Práctica" }),
      rate(v) { if (v) _practiceRate = Math.max(.3, Math.min(1, v)); return _practiceRate; },
      // Qué se calla: tú (tu instrumento), banda (los demás músicos), bateria.
      quiet(v) { if (v) { _quiet = Object.assign({}, v); window.Studio936Orquesta?.hush(_quiet); } return Object.assign({}, _quiet); },
      lyric: lyricForBar
    },
    // Owner: "posiciono el péndulo y no graba a partir de ahí" --
    // track-recorder.js usa esto para que grabar arranque de verdad
    // desde donde está el péndulo (arrastrado a mano o avanzando solo
    // durante el play), en vez de siempre saltar al inicio de la
    // sección del selector de arriba.
    getCurrentPendulumSongSec: () => _currentPendulumSongSec,
    guide: guideApi
  };
})();