// Studio 936 Composer - Suite Pro Professional v3.11 Modular Core + Practice + Drums + Mixer + Recorder
// Product goal: professional composition cockpit, not a duplicate of the main app.
// Scope: this file only owns #s936SuitePro. It does not use #v18Suite and does not touch app legacy.
// Cambio 85 (autorizado explícitamente por el usuario): el panel se fijaba
// con top+bottom a la vez, forzando su altura a llenar casi toda la pantalla
// sin importar el contenido — dejaba un hueco vacío grande abajo cuando el
// dashboard de herramientas era corto. Ahora usa height:auto + max-height,
// ajustándose a su contenido real. El modo "MAX" (.is-max) sigue llenando
// la pantalla a propósito, ya que es su función explícita.
// Cambio 86: se agrega openStudioTool(toolName) — permite que otros módulos
// (ej. el dashboard de Zoom sección en structure.js) abran directamente una
// herramienta real de Studio, como "MIDI IN", sin tener que navegar
// manualmente por las pestañas.
// Cambio 87: en pantallas más chicas (laptop), el panel podía mostrar DOS
// barras de scroll casi pegadas dentro de sí mismo (el panel exterior y su
// contenido interno .s936-sp-content, ambos scrolleables a la vez). Se fuerza
// overflow:hidden en el panel exterior para que solo el contenido interno
// pueda scrollear — nunca el panel completo.
// Cambio 88: se agrega un badge de versión visible ("DOCK CAMBIO XX") junto
// al título "Suite Pro" — este archivo no tenía ningún indicador de versión,
// a diferencia de Ly Letra y el Chart, lo que hacía imposible confirmar de
// un vistazo si un cambio a este archivo específico ya estaba desplegado.
// Cambio 89 (HOTFIX): con el badge ya confirmado corriendo, se detectó que
// la doble barra de scroll seguía apareciendo porque structure.js trae
// reglas CSS viejas (Cambio 39/44) que ponen "#s936SuitePro{overflow-y:
// auto!important}" — eso le ganaba al overflow:hidden del Cambio 87 por no
// tener !important. Se agrega !important para que gane definitivamente.
// Cambio 90 (HOTFIX): la doble barra seguía en modo MAX específicamente —
// se le agregó overflow:hidden!important también a la regla .is-max (antes
// solo estaba en el estado normal). Además, se encontraron 4 reglas viejas
// en structure.js que fijaban el ANCHO del panel con !important sin excluir
// el modo MAX, impidiendo que se expandiera de verdad al maximizar.
// Cambio 92: barra de scroll con estilo propio de la consola (teal con
// brillo dorado sutil), en vez de la gris genérica del navegador.
// Cambio 95: el borde derecho redimensionable (que separa el dock del
// Chart) ahora tiene un brillo tipo consola (degradado teal/dorado con
// glow), en vez de una línea plana — visible solo en modo normal; en modo
// MAX se oculta, ya que ahí no hace falta redimensionar.
(function () {
  "use strict";

  const PANEL_ID = "s936SuitePro";
  const STYLE_ID = "s936SuiteProV3Styles";
  const ROOT_VARS_STYLE_ID = "s936DockGeometryVars";

  // Cambio 371: variables CSS — ÚNICA fuente de verdad para la geometría
  // real del rail colapsado y del panel Docker expandido. El Chart (en
  // suite-pro-chart-v260-cambio100.js) las usa con calc() para calcular
  // su margen como el COMPLEMENTO exacto, en vez de números fijos
  // adivinados. Esto se instala YA, apenas carga el archivo — NO puede
  // esperar a installStyles()/ensurePanel() (que solo corren cuando el
  // usuario abre Suite Pro por primera vez), porque el Chart necesita
  // estas variables desde el primer render de la página, con Suite Pro
  // todavía cerrado.
  function installDockGeometryVars() {
    if (document.getElementById(ROOT_VARS_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = ROOT_VARS_STYLE_ID;
    style.textContent = `
:root{
  --s936-rail-left: 12px;
  --s936-rail-w: 56px;
  --s936-rail-gap: 10px;   /* separación entre el borde del rail y el Chart, en reposo */
  --s936-dock-left: 76px;
  --s936-dock-w: min(430px, 92vw);  /* debe ser IDÉNTICO al width real de #s936SuitePro */
  --s936-dock-gap: 8px;    /* separación entre el borde del panel y el Chart, expandido */
}`;
    document.head.appendChild(style);
  }
  installDockGeometryVars();

  const NOTES_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const NOTES_FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const NOTE_INDEX = { C:0, "C#":1, Db:1, D:2, "D#":3, Eb:3, E:4, F:5, "F#":6, Gb:6, G:7, "G#":8, Ab:8, A:9, "A#":10, Bb:10, B:11 };
  const FLAT_KEYS = new Set(["F", "Bb", "Eb", "Ab", "Db", "Gb"]);
  const INTERVALS = {
    major: [0,2,4,5,7,9,11],
    naturalMinor: [0,2,3,5,7,8,10],
    minorPentatonic: [0,3,5,7,10],
    majorPentatonic: [0,2,4,7,9]
  };





  const state = {
    open: false,
    mode: localStorage.getItem("s936_suite_mode_v3") || "dock",
    area: "compose",
    harmonicView: localStorage.getItem("s936_suite_harmonic_view_v33") || localStorage.getItem("s936_suite_harmonic_view_v32") || "auto",
    fretPosition: localStorage.getItem("s936_suite_fret_position_v33") || "open",
    fretPositions: (() => {
      try { return JSON.parse(localStorage.getItem("s936_suite_fret_positions_v34") || "{}"); }
      catch (error) { return {}; }
    })(),
    composeTool: "templates",
    arrangeTool: "lead",
    studioTool: "drums",
    exportTool: "center",
    drum: { playing:false, timer:null, step:0, ctx:null, volume:0.55 }
  };

  function bridge() { return window.Studio936AppBridge || null; }
  function byId(id) { return document.getElementById(id); }
  function q(sel, root=document) { return root.querySelector(sel); }
  function qa(sel, root=document) { return Array.from(root.querySelectorAll(sel)); }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function safe(fn, fallback=null) {
    try { return fn(); } catch (error) { console.warn("Suite Pro safe call:", error); return fallback; }
  }

  function callBridge(method, fallback) {
    const api = bridge();
    if (api && typeof api[method] === "function") return safe(() => api[method](), false);
    if (typeof fallback === "function") return safe(fallback, false);
    return false;
  }

  function snapshot() {
    const api = bridge();
    if (api && typeof api.getSongSnapshot === "function") {
      const data = safe(() => api.getSongSnapshot(), null);
      if (data) return data;
    }
    return {
      title: byId("songTitle")?.value || "Canción sin título",
      author: byId("songAuthor")?.value || "",
      bpm: byId("bpmDisplay")?.textContent || byId("bpmSlider")?.value || "",
      style: byId("styleSelect")?.value || "",
      instrument: byId("instrumentSelect")?.value || "",
      key: byId("soloKey")?.value || "C",
      currentSection: byId("sectionSelect")?.value || "",
      currentSectionName: byId("sectionSelect")?.selectedOptions?.[0]?.textContent || "",
      currentPart: byId("currentPartTag")?.textContent || "",
      chordLabel: byId("chordLabel")?.textContent || "",
      arrangement: [],
      sections: {},
      lyrics: {},
      sectionSolos: {},
      project: {}
    };
  }

  function fullSongText() {
    const api = bridge();
    if (api && typeof api.getFullSongText === "function") {
      const text = safe(() => api.getFullSongText(), "");
      if (text) return text;
    }
    const s = snapshot();
    return [
      "Studio 936 Composer",
      "Canción: " + (s.title || ""),
      "Autor: " + (s.author || ""),
      "BPM: " + (s.bpm || ""),
      "Estilo: " + (s.style || ""),
      "Instrumento: " + (s.instrument || ""),
      "Tonalidad: " + (s.key || "C")
    ].join("\n");
  }

  function projectJson() {
    const api = bridge();
    if (api && typeof api.getProjectJson === "function") {
      const json = safe(() => api.getProjectJson(), "");
      if (json) return json;
    }
    const s = snapshot();
    return JSON.stringify(s.project || s, null, 2);
  }

  function normalizeKey(value) {
    const raw = String(value || "").trim();
    const match = raw.match(/^([A-Ga-g])([#b]?)/);
    if (!match) return "C";
    return match[1].toUpperCase() + (match[2] || "");
  }

  function preferFlats(key) {
    return String(key || "").includes("b") || FLAT_KEYS.has(key);
  }

  function scale(key, type="major") {
    const cleanKey = normalizeKey(key);
    const root = NOTE_INDEX[cleanKey];
    const intervals = INTERVALS[type] || INTERVALS.major;
    const names = preferFlats(cleanKey) ? NOTES_FLAT : NOTES_SHARP;
    if (root === undefined) return scale("C", type);
    return intervals.map((step) => names[(root + step) % 12]);
  }

  function majorChords(key) {
    const notes = scale(key, "major");
    const quality = ["", "m", "m", "", "", "m", "dim"];
    return notes.map((note, index) => note + quality[index]);
  }


  function allSectionItems(s=snapshot()) {
    const sections = s.sections || {};
    return Object.keys(sections).flatMap((key) => {
      const list = Array.isArray(sections[key]) ? sections[key] : [];
      return list.map((item) => ({ section:key, item }));
    });
  }

  function chordCount(s=snapshot()) {
    return allSectionItems(s).length;
  }

  function lyricCount(s=snapshot()) {
    const lyrics = s.lyrics || {};
    return Object.values(lyrics).filter((v) => String(v || "").trim().length > 0).length;
  }

  function soloCount(s=snapshot()) {
    const solos = s.sectionSolos || {};
    return Object.values(solos).filter((v) => String(v?.phrase || "").trim().length > 0).length;
  }

  function arrangementCount(s=snapshot()) {
    return Array.isArray(s.arrangement) ? s.arrangement.length : 0;
  }

  function currentChordNotes() {
    const raw = byId("chordNotes")?.value || "";
    const notes = raw.split(/\s+/).filter(Boolean).slice(0, 8);
    return notes.length ? notes : majorChords(snapshot().key || "C").slice(0, 3);
  }

  function currentChordName() {
    return byId("chordName")?.value || snapshot().chordLabel || "Acorde actual";
  }

function normalizeNoteName(value) {
    let text = String(value || "").trim();
    if (!text) return "";
    text = text
      .replace(/^Do/i, "C")
      .replace(/^Re/i, "D")
      .replace(/^Mi/i, "E")
      .replace(/^Fa/i, "F")
      .replace(/^Sol/i, "G")
      .replace(/^La/i, "A")
      .replace(/^Si/i, "B");
    const match = text.match(/^([A-Ga-g])([#b]?)/);
    if (!match) return "";
    return match[1].toUpperCase() + (match[2] || "");
  }

  function notePitchClass(value) {
    const note = normalizeNoteName(value);
    return NOTE_INDEX[note];
  }

  function chordRootName(name) {
    const match = String(name || "").trim().match(/^([A-Ga-g])([#b]?)/);
    if (!match) return normalizeKey(snapshot().key || "C");
    return match[1].toUpperCase() + (match[2] || "");
  }

  function chordPitchClassesFromName(name) {
    const rootName = chordRootName(name);
    const root = NOTE_INDEX[rootName];
    if (root === undefined) return [0, 4, 7];

    const lower = String(name || "").toLowerCase();
    let intervals = [0, 4, 7];

    if (/dim|°/.test(lower)) intervals = [0, 3, 6];
    else if (/aug|\+5/.test(lower)) intervals = [0, 4, 8];
    else if (/sus2/.test(lower)) intervals = [0, 2, 7];
    else if (/sus4|sus/.test(lower)) intervals = [0, 5, 7];
    else if (/(^|[^a-z])m(?!aj)|min|minor/.test(lower)) intervals = [0, 3, 7];

    if (/maj7|ma7|Δ/.test(lower)) intervals.push(11);
    else if (/(^|[^0-9])7|9|11|13/.test(lower)) intervals.push(10);
    if (/6|13/.test(lower)) intervals.push(9);
    if (/9/.test(lower)) intervals.push(2);
    if (/11/.test(lower)) intervals.push(5);

    return Array.from(new Set(intervals.map((n) => (root + n + 120) % 12)));
  }

  function notesFromChordName(name) {
    const root = chordRootName(name);
    const pcs = chordPitchClassesFromName(name);
    const noteNames = FLAT_KEYS.has(root) || root.includes("b") ? NOTES_FLAT : NOTES_SHARP;
    return pcs.map((pc) => noteNames[((pc % 12) + 12) % 12]);
  }
























  function downloadText(filename, text, type="text/plain;charset=utf-8") {
    const blob = new Blob([String(text || "")], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }


  function toast(message) {
    const panel = ensurePanel();
    let box = q(".s936-sp-toast", panel);
    if (!box) {
      box = el("div", "s936-sp-toast");
      panel.appendChild(box);
    }
    box.textContent = message;
    box.classList.add("show");
    clearTimeout(box._timer);
    box._timer = setTimeout(() => box.classList.remove("show"), 2200);
    const api = bridge();
    if (api && typeof api.flashStatus === "function") safe(() => api.flashStatus(message), null);
  }

  function installStyles() {
    if (byId(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
#${PANEL_ID} {
  position: fixed;
  /* Cambio 357: se corre de 12px a 76px — la barra de íconos con hover
     (Cambio 356) vive en left:12px con 56px de ancho; sin este ajuste,
     ambas se superponían. 76px = 12 (margen) + 56 (ancho de la barra) +
     8 (separación). Al expandirse con hover, la barra flota por encima
     del borde del panel un momento — aceptable, es el mismo patrón que
     un cajón/flyout normal.
     Cambio 371: ahora lee de la variable --s936-dock-left en vez de un
     78px suelto, para que sea la MISMA fuente que usa el cálculo del
     Chart (ver bloque :root arriba). */
  left: var(--s936-dock-left);
  /* Cambio 363: tercer ajuste fino (120px -> 108px). */
  top: 108px;
  /* Cambio 85: antes "bottom:12px" fijaba el panel entre top Y bottom a la
     vez, forzando su altura a llenar casi toda la pantalla sin importar
     cuánto contenido tuviera adentro — de ahí el hueco oscuro vacío al
     final. Ahora se ajusta con height:auto a su contenido real, con un
     tope máximo para no salirse nunca de la ventana. */
  height: auto;
  max-height: calc(100vh - 144px);  /* Cambio 87: el panel exterior NUNCA debe tener su propio scroll — solo el
     contenido interno (.s936-sp-content) debe scrollear. En pantallas más
     chicas (laptop), la combinación de height:auto + max-height podía dejar
     que el navegador también le pusiera scroll al panel exterior, dando dos
     barras casi pegadas dentro del mismo panel. overflow:hidden aquí lo
     evita por completo, sin depender de cómo lo interprete cada navegador.
     Cambio 89 (HOTFIX): se le agrega !important — se encontró que
     structure.js trae reglas viejas (Cambio 39/44) que ponen
     "#s936SuitePro{ overflow-y:auto!important }", y sin !important aquí,
     esas reglas viejas seguían ganando y devolvían la segunda barra. */
  overflow: hidden !important;
  /* Cambio 371: antes "min(430px, 92vw)" suelto acá Y otro número (600px)
     adivinado en el Chart para dejarle espacio — ahora ambos leen de
     --s936-dock-w, así son matemáticamente imposibles de desalinear. */
  width: var(--s936-dock-w);
  /* Cambio 95: borde derecho con brillo tipo consola (en vez de una línea
     plana/dura) — marca visualmente el límite redimensionable del panel de
     forma elegante. Solo se ve en modo normal; en modo MAX se oculta (ver
     regla .is-max más abajo), ya que ahí no hace falta redimensionar. */
  border-right: 2px solid transparent;
  border-image: linear-gradient(180deg,
    transparent, rgba(0,255,204,.55), rgba(255,224,102,.4), rgba(0,255,204,.55), transparent) 1;
  filter: drop-shadow(0 0 5px rgba(0,255,204,.35));
  z-index: 10060;
  display: none;
  color: #f7fbff;
  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
#${PANEL_ID}.is-open { display: block; }
/* Cambio 361: con is-open Y esta clase juntas, el Docker completo queda
   oculto — solo se ve mientras el mouse está sobre la barra de íconos o
   sobre el propio panel (ver showDockOnHover/scheduleHideDockOnHover).
   !important porque gana sobre ".is-open{display:block}" de arriba. */
#${PANEL_ID}.is-open.s936-dock-collapsed { display: none !important; }
#${PANEL_ID}.is-max {
  left: 18px;
  right: 18px;
  top: 72px;
  bottom: 18px;
  height: auto;
  max-height: none;
  width: auto;
  /* Cambio 90: el modo MAX usa top+bottom a la vez (igual patrón que el bug
     original del Cambio 85), y aunque el overflow:hidden del estado normal
     debería heredarse, se hace explícito aquí también para no depender de
     herencia entre selectores — así, ni en modo normal NI en modo MAX el
     panel exterior puede tener su propio scroll; solo .s936-sp-content. */
  overflow: hidden !important;
  /* Cambio 95: se oculta el brillo del borde redimensionable en modo MAX —
     ahí el panel no se redimensiona a mano, así que ese acento visual no
     aplica y se vería como un elemento decorativo sin función. */
  border-right: none;
  filter: none;
}
#${PANEL_ID} * { box-sizing: border-box; }
#${PANEL_ID} .s936-sp-shell {
  height: 100%;
  display: grid;
  /* Cambio 347: 2 filas en vez de 3 — el header (marca/SYNC/DOCK/CERRAR)
     se quitó del shell por completo. Si se deja "auto auto minmax(0,1fr)"
     con solo 2 hijos reales (tabs, contenido), el contenido cae en la fila
     "auto" en vez de la última "minmax(0,1fr)", y deja de expandirse para
     llenar el panel. */
  grid-template-rows: auto minmax(0, 1fr);
  background:
    radial-gradient(circle at 20% 0%, rgba(0,255,204,.14), transparent 26%),
    linear-gradient(180deg, rgba(13,18,28,.98), rgba(5,7,12,.97));
  border: 1px solid rgba(0,255,204,.34);
  border-radius: 22px;
  box-shadow: 0 30px 90px rgba(0,0,0,.72);
  overflow: hidden;
  backdrop-filter: blur(12px);
}
#${PANEL_ID} .s936-sp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 13px 14px;
  border-bottom: 1px solid rgba(255,255,255,.10);
}
#${PANEL_ID} .s936-sp-brand {
  min-width: 0;
}
#${PANEL_ID} .s936-sp-kicker {
  color: #00ffcc;
  font-size: .60rem;
  font-weight: 950;
  letter-spacing: 1.5px;
  text-transform: uppercase;
}
#${PANEL_ID} .s936-sp-title {
  margin: 2px 0 0;
  font-size: 1.05rem;
  line-height: 1.05;
  font-weight: 950;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
#${PANEL_ID} .s936-sp-version-badge {
  display: inline-block;
  margin-top: 4px;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid rgba(0,255,204,.35);
  background: rgba(0,255,204,.08);
  color: #7dffe0;
  font-size: .56rem;
  font-weight: 900;
  letter-spacing: .3px;
  text-transform: uppercase;
}
#${PANEL_ID} .s936-sp-header-actions {
  display: flex;
  gap: 6px;
  flex: 0 0 auto;
}
#${PANEL_ID} .s936-sp-icon {
  min-width: 42px;
  border: 1px solid rgba(255,255,255,.14);
  border-radius: 999px;
  padding: 8px 10px;
  background: rgba(255,255,255,.06);
  color: #eafdf8;
  font-size: .66rem;
  font-weight: 950;
  cursor: pointer;
}
#${PANEL_ID} .s936-sp-icon:hover {
  color: #00ffcc;
  border-color: rgba(0,255,204,.55);
  background: rgba(0,255,204,.10);
}
#${PANEL_ID} .s936-sp-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding: 10px;
  border-bottom: 1px solid rgba(255,255,255,.08);
}
#${PANEL_ID}.is-max .s936-sp-tabs {
  grid-template-columns: repeat(6, 1fr);
}
#${PANEL_ID} .s936-sp-tab {
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 12px;
  padding: 8px 6px;
  background: rgba(255,255,255,.05);
  color: rgba(255,255,255,.82);
  font-size: .64rem;
  font-weight: 950;
  letter-spacing: .5px;
  text-transform: uppercase;
  cursor: pointer;
}
#${PANEL_ID} .s936-sp-tab.active,
#${PANEL_ID} .s936-sp-tab:hover {
  border-color: rgba(0,255,204,.7);
  color: #00ffcc;
  background: rgba(0,255,204,.12);
}
#${PANEL_ID} .s936-sp-content {
  min-height: 0;
  overflow: auto;
  padding: 12px;
  /* Cambio 92: barra de scroll con look de consola en vez de la gris
     genérica del navegador (Firefox). El estilo real (con brillo) va abajo
     vía ::-webkit-scrollbar para Chrome/Edge/Safari. */
  scrollbar-width: thin;
  scrollbar-color: rgba(0,255,204,.55) rgba(255,255,255,.04);
}
#${PANEL_ID}.is-max .s936-sp-content {
  padding: 18px;
}
/* Cambio 92 · barra de scroll temática (Chrome/Edge/Safari) — teal con
   brillo dorado sutil, a tono con la consola, en vez del gris genérico. */
#${PANEL_ID} .s936-sp-content::-webkit-scrollbar,
#${PANEL_ID} .s936-struct-arrangement-full::-webkit-scrollbar {
  width: 9px;
}
#${PANEL_ID} .s936-sp-content::-webkit-scrollbar-track,
#${PANEL_ID} .s936-struct-arrangement-full::-webkit-scrollbar-track {
  background: rgba(255,255,255,.03);
  border-radius: 999px;
}
#${PANEL_ID} .s936-sp-content::-webkit-scrollbar-thumb,
#${PANEL_ID} .s936-struct-arrangement-full::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background:
    linear-gradient(180deg, rgba(0,255,204,.75), rgba(255,224,102,.55));
  box-shadow: 0 0 6px rgba(0,255,204,.45);
  border: 2px solid transparent;
  background-clip: padding-box;
}
#${PANEL_ID} .s936-sp-content::-webkit-scrollbar-thumb:hover,
#${PANEL_ID} .s936-struct-arrangement-full::-webkit-scrollbar-thumb:hover {
  background:
    linear-gradient(180deg, rgba(0,255,204,.95), rgba(255,224,102,.75));
  box-shadow: 0 0 10px rgba(0,255,204,.65);
}
#${PANEL_ID} .s936-sp-section-title {
  margin: 0 0 5px;
  color: #fff;
  font-size: 1.05rem;
  font-weight: 950;
}
#${PANEL_ID} .s936-sp-subtitle {
  margin: 0 0 12px;
  color: rgba(255,255,255,.68);
  line-height: 1.42;
  font-size: .78rem;
}
#${PANEL_ID} .s936-sp-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}
#${PANEL_ID}.is-max .s936-sp-grid.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
#${PANEL_ID}.is-max .s936-sp-grid.three {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
#${PANEL_ID} .s936-sp-card {
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 16px;
  padding: 12px;
  background: rgba(255,255,255,.045);
}
#${PANEL_ID} .s936-sp-card.important {
  border-color: rgba(255,216,77,.28);
  background: rgba(255,216,77,.055);
}
#${PANEL_ID} .s936-sp-card h4 {
  margin: 0 0 8px;
  font-size: .82rem;
  color: #8affff;
  text-transform: uppercase;
  letter-spacing: .7px;
}
#${PANEL_ID} .s936-sp-line {
  margin: 5px 0;
  color: rgba(255,255,255,.88);
  line-height: 1.42;
  font-size: .78rem;
}
#${PANEL_ID} .s936-sp-line strong { color: #ffe066; }
#${PANEL_ID} .s936-sp-muted {
  color: rgba(255,255,255,.66);
  line-height: 1.45;
  font-size: .76rem;
}
#${PANEL_ID} .s936-sp-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 10px;
}
#${PANEL_ID} .s936-sp-btn {
  border: 1px solid rgba(0,255,204,.35);
  border-radius: 999px;
  padding: 8px 11px;
  background: rgba(0,255,204,.08);
  color: #bfffee;
  font-size: .68rem;
  font-weight: 950;
  cursor: pointer;
}
#${PANEL_ID} .s936-sp-btn.secondary {
  border-color: rgba(255,255,255,.16);
  background: rgba(255,255,255,.055);
  color: rgba(255,255,255,.86);
}
#${PANEL_ID} .s936-sp-btn.warn {
  border-color: rgba(255,216,77,.55);
  background: rgba(255,216,77,.09);
  color: #ffe066;
}
#${PANEL_ID} .s936-sp-btn.gold {
  border-color: rgba(255,216,77,.75);
  background: linear-gradient(180deg, rgba(255,216,77,.18), rgba(255,216,77,.07));
  color: #ffe066;
  box-shadow: 0 0 16px rgba(255,216,77,.08);
}
#${PANEL_ID} .s936-sp-btn.danger {
  border-color: rgba(255,92,92,.55);
  background: rgba(255,92,92,.08);
  color: #ffadad;
}
#${PANEL_ID} .s936-sp-btn:disabled {
  opacity: .45;
  cursor: not-allowed;
}
#${PANEL_ID} .s936-sp-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.08);
}
#${PANEL_ID} .s936-sp-mini-nav {
  display: flex;
  gap: 7px;
  overflow-x: auto;
  padding-bottom: 8px;
  margin-bottom: 10px;
}
#${PANEL_ID} .s936-sp-mini-tab {
  flex: 0 0 auto;
  border: 1px solid rgba(255,255,255,.13);
  border-radius: 999px;
  padding: 7px 10px;
  background: rgba(255,255,255,.05);
  color: rgba(255,255,255,.8);
  font-size: .66rem;
  font-weight: 950;
  text-transform: uppercase;
  cursor: pointer;
}
#${PANEL_ID} .s936-sp-mini-tab.active {
  border-color: rgba(0,255,204,.65);
  background: rgba(0,255,204,.12);
  color: #00ffcc;
}
#${PANEL_ID} .s936-sp-health {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
#${PANEL_ID}.is-max .s936-sp-health {
  grid-template-columns: repeat(4, 1fr);
}
#${PANEL_ID} .s936-sp-health-item {
  border: 1px solid rgba(255,255,255,.10);
  border-radius: 14px;
  padding: 10px;
  background: rgba(0,0,0,.16);
}
#${PANEL_ID} .s936-sp-health-item b {
  display: block;
  font-size: 1.35rem;
  color: #fff;
}
#${PANEL_ID} .s936-sp-health-item span {
  display: block;
  margin-top: 3px;
  color: rgba(255,255,255,.62);
  font-size: .66rem;
  text-transform: uppercase;
  letter-spacing: .5px;
}
#${PANEL_ID} .s936-sp-preview {
  white-space: pre-wrap;
  max-height: 360px;
  overflow: auto;
  padding: 11px;
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 14px;
  background: rgba(0,0,0,.24);
  color: rgba(255,255,255,.87);
  line-height: 1.42;
  font-size: .76rem;
}
#${PANEL_ID} .s936-sp-select,
#${PANEL_ID} .s936-sp-textarea,
#${PANEL_ID} .s936-sp-input,
#${PANEL_ID} .s936-sp-range {
  width: 100%;
  margin: 6px 0 10px;
}
#${PANEL_ID} .s936-sp-select,
#${PANEL_ID} .s936-sp-textarea,
#${PANEL_ID} .s936-sp-input {
  border: 1px solid rgba(255,255,255,.16);
  border-radius: 12px;
  background: rgba(0,0,0,.26);
  color: #fff;
  padding: 9px 10px;
  font: inherit;
  font-size: .78rem;
}
#${PANEL_ID} .s936-sp-textarea {
  min-height: 96px;
  resize: vertical;
}
#${PANEL_ID} .s936-sp-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin: 8px 0;
}
#${PANEL_ID} .s936-sp-chip {
  border: 1px solid rgba(255,255,255,.14);
  border-radius: 999px;
  padding: 6px 9px;
  background: rgba(255,255,255,.06);
  color: #fff;
  font-size: .68rem;
  font-weight: 850;
}
#${PANEL_ID} .s936-sp-chip.root {
  border-color: rgba(255,216,77,.62);
  color: #ffe066;
}
#${PANEL_ID} .s936-sp-drum-grid {
  display: grid;
  grid-template-columns: repeat(16, 1fr);
  gap: 3px;
  margin: 10px 0;
}
#${PANEL_ID} .s936-sp-step {
  height: 22px;
  border-radius: 6px;
  border: 1px solid rgba(255,255,255,.10);
  background: rgba(255,255,255,.06);
}
#${PANEL_ID} .s936-sp-step.kick { background: rgba(0,255,204,.45); }
#${PANEL_ID} .s936-sp-step.snare { background: rgba(255,216,77,.48); }
#${PANEL_ID} .s936-sp-step.hat { box-shadow: inset 0 -4px 0 rgba(255,255,255,.34); }
#${PANEL_ID} .s936-sp-step.play { outline: 2px solid #fff; }
#${PANEL_ID} .s936-sp-toast {
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: 16px;
  pointer-events: none;
  opacity: 0;
  transform: translateY(8px);
  transition: .18s ease;
  border: 1px solid rgba(0,255,204,.38);
  border-radius: 14px;
  padding: 10px 12px;
  background: rgba(0,0,0,.82);
  color: #bfffee;
  font-size: .78rem;
  font-weight: 800;
}
#${PANEL_ID} .s936-sp-toast.show {
  opacity: 1;
  transform: translateY(0);
}
/* v3.1 Command Center visual song map */
#${PANEL_ID} .s936-sp-command-block {
  margin-top: 12px;
  border: 1px solid rgba(255,255,255,.11);
  border-radius: 18px;
  padding: 13px;
  background: rgba(255,255,255,.035);
}
#${PANEL_ID} .s936-sp-command-block h4 {
  margin: 0 0 5px;
  color: #fff;
  font-size: .88rem;
  letter-spacing: .7px;
  text-transform: uppercase;
}
#${PANEL_ID} .command-hero {
  overflow: hidden;
}
#${PANEL_ID} .s936-sp-timeline {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(150px, 1fr);
  gap: 10px;
  overflow-x: auto;
  padding: 6px 2px 4px;
  -webkit-overflow-scrolling: touch;
}
#${PANEL_ID}.is-max .s936-sp-timeline {
  grid-auto-columns: minmax(180px, 1fr);
}
#${PANEL_ID} .s936-sp-section-tile {
  min-height: 124px;
  border: 1px solid rgba(0,255,204,.22);
  border-radius: 16px;
  padding: 11px;
  background: linear-gradient(180deg, rgba(0,255,204,.075), rgba(255,255,255,.028));
}
#${PANEL_ID} .s936-sp-section-tile.warn {
  border-color: rgba(255,216,77,.32);
  background: linear-gradient(180deg, rgba(255,216,77,.075), rgba(255,255,255,.025));
}
#${PANEL_ID} .s936-sp-section-tile.empty {
  min-width: 260px;
}
#${PANEL_ID} .s936-sp-section-tile small {
  display: inline-flex;
  margin-bottom: 6px;
  color: #ffd84d;
  font-size: .58rem;
  font-weight: 950;
  letter-spacing: 1px;
}
#${PANEL_ID} .s936-sp-section-tile b {
  display: block;
  color: #fff;
  font-size: .82rem;
  line-height: 1.15;
  text-transform: uppercase;
}
#${PANEL_ID} .s936-sp-section-tile span {
  display: block;
  margin-top: 4px;
  color: rgba(255,255,255,.66);
  font-size: .68rem;
}
#${PANEL_ID} .s936-sp-section-chords {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 8px;
}
#${PANEL_ID} .s936-sp-section-chords em {
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 999px;
  padding: 4px 7px;
  background: rgba(0,0,0,.25);
  color: #bfffee;
  font-style: normal;
  font-size: .62rem;
  font-weight: 900;
}
#${PANEL_ID} .s936-sp-section-flags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 8px;
}
#${PANEL_ID} .s936-sp-section-flags i {
  border: 1px solid rgba(255,255,255,.10);
  border-radius: 999px;
  padding: 3px 6px;
  color: rgba(255,255,255,.48);
  font-style: normal;
  font-size: .56rem;
  font-weight: 800;
}
#${PANEL_ID} .s936-sp-section-flags i.ok {
  border-color: rgba(0,255,204,.35);
  color: #00ffcc;
}
#${PANEL_ID} .s936-sp-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 8px;
}
#${PANEL_ID} .s936-sp-chip {
  border: 1px solid rgba(0,255,204,.28);
  border-radius: 999px;
  padding: 7px 10px;
  background: rgba(0,255,204,.07);
  color: #bfffee;
  font-size: .72rem;
  font-weight: 950;
}
#${PANEL_ID} .s936-sp-keystrip {
  display: flex;
  gap: 5px;
  margin-top: 12px;
  padding: 8px;
  border: 1px solid rgba(255,255,255,.08);
  border-radius: 14px;
  background: rgba(0,0,0,.18);
}
#${PANEL_ID} .s936-sp-key {
  flex: 1;
  min-width: 26px;
  border: 1px solid rgba(255,255,255,.10);
  border-radius: 8px;
  padding: 9px 4px;
  background: rgba(255,255,255,.05);
  color: rgba(255,255,255,.48);
  text-align: center;
  font-size: .68rem;
  font-weight: 950;
}
#${PANEL_ID} .s936-sp-key.active {
  border-color: rgba(255,216,77,.55);
  background: rgba(255,216,77,.12);
  color: #ffd84d;
  box-shadow: 0 0 18px rgba(255,216,77,.08);
}


#${PANEL_ID} .s936-sp-view-toggle {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 10px 0 8px;
}
#${PANEL_ID} .s936-sp-view-toggle button {
  border: 1px solid rgba(255,255,255,.16);
  background: rgba(255,255,255,.055);
  color: rgba(255,255,255,.76);
  border-radius: 999px;
  padding: 7px 10px;
  font-size: .66rem;
  font-weight: 900;
  text-transform: uppercase;
  cursor: pointer;
}
#${PANEL_ID} .s936-sp-view-toggle button.active,
#${PANEL_ID} .s936-sp-view-toggle button:hover {
  border-color: rgba(0,255,204,.75);
  background: rgba(0,255,204,.13);
  color: #00ffcc;
}
#${PANEL_ID} .s936-sp-harmony-gallery {
  display: grid;
  gap: 12px;
  margin-top: 12px;
}
#${PANEL_ID} .s936-sp-harmony-gallery.fret {
  grid-template-columns: repeat(auto-fit, minmax(136px, 1fr));
}
#${PANEL_ID} .s936-sp-harmony-gallery.piano {
  grid-template-columns: repeat(auto-fit, minmax(185px, 1fr));
}
#${PANEL_ID} .s936-sp-harmony-card {
  border: 1px solid rgba(255,255,255,.13);
  border-radius: 16px;
  padding: 12px;
  background: rgba(0,0,0,.18);
  min-width: 0;
}
#${PANEL_ID} .s936-sp-harmony-card h5 {
  margin: 0 0 9px;
  color: #fff;
  font-size: .78rem;
  letter-spacing: .5px;
  text-transform: uppercase;
}
#${PANEL_ID} .s936-sp-harmony-card small {
  display: block;
  margin-top: 8px;
  color: rgba(255,255,255,.66);
  font-size: .65rem;
  line-height: 1.35;
}
#${PANEL_ID} .s936-sp-piano-mini {
  position: relative;
  display: grid;
  grid-template-columns: repeat(12, minmax(16px, 1fr));
  gap: 3px;
  align-items: end;
  min-height: 70px;
  padding: 8px;
  border-radius: 12px;
  background: rgba(0,0,0,.26);
  border: 1px solid rgba(255,255,255,.10);
}
#${PANEL_ID} .s936-sp-piano-key {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  min-height: 56px;
  padding: 4px 0;
  border-radius: 0 0 7px 7px;
  background: rgba(245,245,245,.88);
  color: #111;
  font-size: .52rem;
  font-weight: 950;
}
#${PANEL_ID} .s936-sp-piano-key.black {
  min-height: 38px;
  background: #101010;
  color: rgba(255,255,255,.75);
  border: 1px solid rgba(255,255,255,.20);
}
#${PANEL_ID} .s936-sp-piano-key.active {
  background: #00ffcc;
  color: #00110d;
  box-shadow: 0 0 16px rgba(0,255,204,.36);
}
#${PANEL_ID} .s936-sp-piano-key.root {
  background: #ff4dff;
  color: #fff;
  box-shadow: 0 0 18px rgba(255,77,255,.42);
}
#${PANEL_ID} .s936-sp-fret-mini {
  position: relative;
  height: 124px;
  border-radius: 13px;
  background:
    linear-gradient(90deg, rgba(255,255,255,.055), rgba(255,255,255,0)),
    linear-gradient(180deg, rgba(70,45,24,.62), rgba(14,10,8,.95));
  border: 1px solid rgba(255,216,77,.22);
  overflow: hidden;
}
#${PANEL_ID} .s936-sp-fret-mini .string-line {
  position: absolute;
  top: 8%;
  bottom: 10%;
  width: 1px;
  background: rgba(255,255,255,.43);
  transform: translateX(-50%);
}
#${PANEL_ID} .s936-sp-fret-mini .fret-line {
  position: absolute;
  left: 6%;
  right: 6%;
  height: 1px;
  background: rgba(255,255,255,.22);
}
#${PANEL_ID} .s936-sp-fret-mini .fret-line:first-child {
  height: 3px;
  background: rgba(255,240,210,.86);
}
#${PANEL_ID} .s936-sp-fret-mini .note-dot {
  position: absolute;
  width: 19px;
  height: 19px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  background: #00ffcc;
  color: #00110d;
  font-size: .58rem;
  font-weight: 950;
  box-shadow: 0 0 14px rgba(0,255,204,.36);
}
#${PANEL_ID} .s936-sp-fret-mini .note-dot.root {
  background: #ff4dff;
  color: #fff;
  box-shadow: 0 0 15px rgba(255,77,255,.44);
}
#${PANEL_ID} .s936-sp-fret-mini .mute-x {
  position: absolute;
  top: 2px;
  color: #ff6b6b;
  font-size: .74rem;
  font-weight: 950;
  transform: translateX(-50%);
}
#${PANEL_ID} .s936-sp-fret-labels {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 2px;
  margin-top: 5px;
  color: rgba(255,255,255,.56);
  font-size: .58rem;
  font-weight: 800;
  text-align: center;
}
#${PANEL_ID} .s936-sp-fret-mini.ukulele + .s936-sp-fret-labels {
  grid-template-columns: repeat(4, 1fr);
}


#${PANEL_ID} .s936-sp-subhead {
  margin: 12px 0 8px;
  color: #8affff;
  font-size: .70rem;
  letter-spacing: 1px;
  text-transform: uppercase;
}
#${PANEL_ID} .s936-sp-song-ribbon {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 8px 0 2px;
  scrollbar-width: thin;
}
#${PANEL_ID} .s936-sp-song-node {
  flex: 0 0 118px;
  min-height: 72px;
  border: 1px solid rgba(0,255,204,.28);
  border-radius: 15px;
  background: linear-gradient(180deg, rgba(0,255,204,.10), rgba(0,0,0,.22));
  color: #eafffb;
  padding: 9px;
  text-align: left;
  cursor: pointer;
}
#${PANEL_ID} .s936-sp-song-node small {
  display: block;
  color: #ffd84d;
  font-size: .58rem;
  font-weight: 950;
}
#${PANEL_ID} .s936-sp-song-node b {
  display: block;
  margin-top: 5px;
  font-size: .72rem;
  text-transform: uppercase;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
#${PANEL_ID} .s936-sp-song-node span {
  display: block;
  margin-top: 5px;
  color: rgba(255,255,255,.68);
  font-size: .61rem;
  font-weight: 800;
}
#${PANEL_ID} .s936-sp-song-ribbon .more,
#${PANEL_ID} .s936-sp-song-ribbon .empty {
  align-self: stretch;
  display: inline-flex;
  align-items: center;
  border: 1px dashed rgba(255,255,255,.18);
  border-radius: 14px;
  padding: 10px 12px;
  color: rgba(255,255,255,.68);
  font-size: .70rem;
  font-weight: 800;
}
#${PANEL_ID} .s936-sp-piano-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 8px 0 10px;
  color: rgba(255,255,255,.76);
  font-size: .66rem;
  font-weight: 800;
}
#${PANEL_ID} .s936-sp-piano-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
#${PANEL_ID} .s936-sp-piano-legend i {
  display: inline-block;
  width: 11px;
  height: 11px;
  border-radius: 999px;
  background: #00ffcc;
}
#${PANEL_ID} .s936-sp-piano-legend i.root { background: #ff4dff; }
#${PANEL_ID} .s936-sp-piano-legend i.tension { background: #ffd84d; }
#${PANEL_ID} .s936-sp-piano-key.tension {
  background: #ffd84d !important;
  color: #1b1300 !important;
  box-shadow: 0 0 10px rgba(255,216,77,.35);
}
#${PANEL_ID} .s936-sp-fret-position {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin: 10px 0;
}
#${PANEL_ID} .s936-sp-fret-position span {
  color: #ffd84d;
  font-size: .64rem;
  font-weight: 950;
  text-transform: uppercase;
  letter-spacing: .8px;
}
#${PANEL_ID} .s936-sp-fret-position button {
  border: 1px solid rgba(255,255,255,.14);
  border-radius: 999px;
  background: rgba(255,255,255,.055);
  color: rgba(255,255,255,.78);
  padding: 6px 9px;
  font-size: .62rem;
  font-weight: 900;
  cursor: pointer;
}
#${PANEL_ID} .s936-sp-fret-position button.active,
#${PANEL_ID} .s936-sp-fret-position button:hover {
  border-color: rgba(0,255,204,.62);
  color: #00ffcc;
  background: rgba(0,255,204,.10);
}
#${PANEL_ID} .s936-sp-fret-mini .base-fret {
  position: absolute;
  left: 0;
  top: 20%;
  transform: translateX(-105%);
  color: #ffd84d;
  font-size: .58rem;
  font-weight: 950;
}
#${PANEL_ID} .s936-sp-fret-mini .note-dot.tension {
  background: #ffd84d !important;
  color: #1b1300 !important;
  box-shadow: 0 0 12px rgba(255,216,77,.38);
}
#${PANEL_ID} .s936-sp-card-position {
  width: 100%;
  margin-top: 7px;
  border: 1px solid rgba(255,255,255,.13);
  border-radius: 10px;
  background: rgba(0,0,0,.28);
  color: rgba(255,255,255,.82);
  padding: 6px 7px;
  font-size: .64rem;
  font-weight: 800;
}

/* v3.4 Mapa Maestro refinado */
#${PANEL_ID} .s936-sp-health {
  gap: 6px;
  margin-bottom: 10px;
}
#${PANEL_ID}.is-max .s936-sp-health {
  grid-template-columns: repeat(6, minmax(0, 1fr));
}
#${PANEL_ID} .s936-sp-health-item {
  border-radius: 12px;
  padding: 7px 9px;
}
#${PANEL_ID} .s936-sp-health-item b {
  font-size: .98rem;
  line-height: 1.05;
}
#${PANEL_ID} .s936-sp-health-item span {
  margin-top: 2px;
  font-size: .54rem;
}
#${PANEL_ID} .command-hero {
  padding: 14px;
}
#${PANEL_ID}.is-max .command-hero {
  min-height: 260px;
}
#${PANEL_ID} .s936-sp-song-ribbon.lyric-map {
  gap: 10px;
  padding: 10px 0 4px;
}
#${PANEL_ID} .s936-sp-song-ribbon.lyric-map .s936-sp-song-node {
  flex: 0 0 218px;
  min-height: 154px;
  display: flex;
  flex-direction: column;
}
#${PANEL_ID}.is-max .s936-sp-song-ribbon.lyric-map .s936-sp-song-node {
  flex-basis: 245px;
}
#${PANEL_ID} .s936-sp-song-node .meta {
  display: block;
  margin-top: 4px;
  color: rgba(255,255,255,.68);
  font-size: .61rem;
  font-weight: 800;
}
#${PANEL_ID} .s936-sp-song-lyric {
  flex: 1;
  margin: 8px 0 8px;
  padding: 8px;
  border-radius: 11px;
  background: rgba(255,255,255,.065);
  border: 1px solid rgba(255,255,255,.10);
  color: #f4fbff;
  font-size: .72rem;
  line-height: 1.35;
  text-transform: none;
  overflow: hidden;
}
#${PANEL_ID} .s936-sp-song-lyric.empty {
  color: rgba(255,255,255,.45);
  font-style: italic;
}
#${PANEL_ID} .s936-sp-song-mini-chords {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin-top: auto;
}
#${PANEL_ID} .s936-sp-song-mini-chords em {
  border: 1px solid rgba(0,255,204,.24);
  border-radius: 999px;
  padding: 3px 6px;
  background: rgba(0,0,0,.25);
  color: #bfffee;
  font-size: .56rem;
  font-style: normal;
  font-weight: 900;
}
#${PANEL_ID} .s936-sp-actions-card {
  margin-top: 12px;
}
#${PANEL_ID} .s936-sp-card-position-wrap {
  display: block;
  margin-top: 8px;
}
#${PANEL_ID} .s936-sp-card-position-wrap span {
  display: block;
  margin-bottom: 4px;
  color: rgba(255,216,77,.82);
  font-size: .56rem;
  font-weight: 950;
  text-transform: uppercase;
  letter-spacing: .6px;
}

/* v3.5 Mapa Maestro limpio */
#${PANEL_ID} .command-hero-v35 {
  padding: 12px 14px 14px;
}
#${PANEL_ID}.is-max .command-hero-v35 {
  min-height: 0;
}
#${PANEL_ID} .command-hero-v35 h4 {
  margin: 0;
  text-align: center;
  color: #8affff;
  font-size: 1.02rem;
  letter-spacing: .8px;
  text-transform: uppercase;
}
#${PANEL_ID} .s936-sp-master-meta {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 2px 7px;
  margin: 8px auto 4px;
  color: rgba(255,255,255,.78);
  font-size: .70rem;
  line-height: 1.35;
  text-align: center;
}
#${PANEL_ID} .s936-sp-master-meta strong {
  color: #ffd84d;
}
#${PANEL_ID} .command-hero-v35 .s936-sp-subhead {
  text-align: center;
  margin-top: 12px;
}
#${PANEL_ID} .command-hero-v35 .s936-sp-song-ribbon.lyric-map .s936-sp-song-node {
  flex-basis: 240px;
  min-height: 162px;
}
#${PANEL_ID}.is-max .command-hero-v35 .s936-sp-song-ribbon.lyric-map .s936-sp-song-node {
  flex-basis: 276px;
}
#${PANEL_ID} .s936-sp-song-mini-chords em.repeat {
  border-color: rgba(255,216,77,.28);
  color: #ffe066;
  background: rgba(255,216,77,.08);
}
#${PANEL_ID} .command-harmony-v35 {
  margin-top: 14px;
}

@media(max-width: 760px) {
  #${PANEL_ID} {
    left: 8px;
    right: 8px;
    top: 8px;
    bottom: 8px;
    width: auto;
  }
  #${PANEL_ID} .s936-sp-tabs {
    grid-template-columns: repeat(2, 1fr);
  }
}
`;
    document.head.appendChild(style);
  }

  function ensurePanel() {
    installStyles();
    let panel = byId(PANEL_ID);
    if (!panel) {
      panel = el("aside", "");
      panel.id = PANEL_ID;
      panel.setAttribute("aria-label", "Suite Pro");
      document.body.appendChild(panel);
      // Cambio 361: el panel también debe "mantenerse abierto" mientras
      // el mouse está sobre él — si solo escucháramos hover en la barra
      // de íconos, mover el cursor desde la barra hacia adentro del
      // Docker lo cerraría a mitad de camino.
      panel.addEventListener("mouseenter", showDockOnHover);
      panel.addEventListener("mouseleave", scheduleHideDockOnHover);
    }
    if (!panel.dataset.ready) buildShell(panel);
    applyMode(panel);
    return panel;
  }

  function buildShell(panel) {
    panel.textContent = "";
    panel.dataset.ready = "1";

    const shell = el("div", "s936-sp-shell");
    // Cambio 347: Val pidió quitar el header completo (marca "Studio 936
    // / Suite Pro", badge de versión, y los botones SYNC/DOCK/CERRAR) —
    // era el panel flotante con controles de "ventana" que no encajaba
    // con la idea de barra lateral fija. Se confirmó que es seguro
    // quitarlo: app.js YA tiene su propio botón independiente
    // (v19ToolsToggle) que llama a window.Studio936SuitePro.toggle()/
    // .close() directamente — no depende del botón CERRAR de aquí adentro
    // para poder cerrar el panel. Las funciones close()/toggle()/
    // applyMode() se dejan intactas (no se borraron), solo se dejó de
    // construir los botones que las disparaban desde este header.

    const content = el("section", "s936-sp-content");
    content.id = "s936SuiteProContent";

    shell.append(content);
    panel.appendChild(shell);
    render();
  }

  function applyMode(panel=ensurePanel()) {
    panel.classList.toggle("is-max", state.mode === "max");
    const btn = q("[data-role='mode']", panel);
    if (btn) btn.textContent = state.mode === "max" ? "DOCK" : "MAX";
    // v0.8.6: reubicar chart cuando cambia el modo MAX/DOCK
    // Dos intentos: 80ms para que el CSS .is-max ya esté computado, 300ms para el layout final
    const chartEl = document.getElementById("s936-chart-view-panel");
    if (chartEl && chartEl._resizeHandler) {
      setTimeout(chartEl._resizeHandler, 80);
      setTimeout(chartEl._resizeHandler, 300);
    }
  }

  function setArea(area) {
    state.area = area;
    localStorage.setItem("s936_suite_area_v3", area);
    render();
  }

  function content() {
    return q("#s936SuiteProContent", ensurePanel());
  }

  function clearContent() {
    const c = content();
    c.textContent = "";
    qa(".s936-sp-tab", ensurePanel()).forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.area === state.area);
    });
    return c;
  }

  function title(c, heading, subtitle) {
    c.appendChild(el("h3", "s936-sp-section-title", heading));
    if (subtitle) c.appendChild(el("p", "s936-sp-subtitle", subtitle));
  }

  function line(parent, label, value) {
    const p = el("p", "s936-sp-line");
    p.appendChild(el("strong", "", label + ":"));
    p.appendChild(document.createTextNode(" " + (value ?? "")));
    parent.appendChild(p);
  }

  function action(parent, label, fn, className="s936-sp-btn") {
    const btn = el("button", className, label);
    btn.type = "button";
    btn.onclick = fn;
    parent.appendChild(btn);
    return btn;
  }

  function actions(parent) {
    const box = el("div", "s936-sp-actions");
    parent.appendChild(box);
    return box;
  }

  function render() {
    renderCompose();
  }

































  function toolNav(tools, active, setter) {
    const nav = el("div", "s936-sp-mini-nav");
    tools.forEach(([key, label]) => {
      const btn = el("button", "s936-sp-mini-tab", label);
      btn.type = "button";
      btn.classList.toggle("active", key === active);
      btn.onclick = () => { setter(key); render(); };
      nav.appendChild(btn);
    });
    return nav;
  }

  function renderCompose() {
    const mod = window.Studio936SuiteProModules?.compose || window.Studio936SuiteProCompose;
    if (mod && typeof mod.render === "function") {
      return mod.render(createModuleContext());
    }

  }













  function createModuleContext() {
    return {
      version: "3.14",
      state,
      clearContent,
      title,
      el,
      line,
      action,
      actions,
      byId,
      q,
      qa,
      bridge,
      callBridge,
      snapshot,
      fullSongText,
      projectJson,
      currentChordName,
      currentChordNotes,
      normalizeKey,
      normalizeNoteName,
      chordRootName,
      notesFromChordName,
      notePitchClass,
      majorChords,
      allSectionItems,
      chordCount,
      lyricCount,
      soloCount,
      arrangementCount,
      downloadText,
      setArea,
      render,
      toolNav
    };
  }





























  // Cambio 109: el selector de instrumento (#instrumentSelect) es COMPARTIDO
  // entre Main y el Chart — si cambias de instrumento mientras editas en el
  // Chart, ese cambio se queda pegado en Main incluso después de cerrar
  // Suite Pro (porque es el mismo control, no hay uno "del Chart" aparte).
  // Se captura el instrumento activo al abrir, y se restaura al cerrar —
  // así "entrar a editar" nunca deja un efecto secundario permanente en Main.
  let _instrumentBeforeSuitePro = null;

  function open() {
    const panel = ensurePanel();
    if (!state.open) {
      try { _instrumentBeforeSuitePro = document.getElementById("instrumentSelect")?.value || null; } catch(_) { _instrumentBeforeSuitePro = null; }
    }
    state.open = true;
    panel.classList.add("is-open");
    // Cambio 361: por defecto arranca colapsado (solo la barra de íconos
    // visible) — se muestra completo únicamente con el hover sobre la
    // barra o sobre el propio panel (showDockOnHover).
    panel.classList.add("s936-dock-collapsed");
    // Cambio 371: defensivo — si el atributo quedó pegado en "on" de una
    // apertura/cierre anterior, al reabrir (que siempre arranca
    // colapsado) hay que limpiarlo, si no el Chart nace corrido.
    clearChartDockFlex();
    render();
    // Cambio 356 (mostraba la "doble barra" de íconos junto al panel,
    // "mientras se decide qué hacer con la principal") -- Owner, con
    // captura real marcando el bug: "remover esa barra que sale a la
    // izquierda". Ya se decidió: la barra principal del header (Compose/
    // Chart/Play/Rec/etc, unificada junto al logo y el tempo) cubre lo
    // mismo -- esta segunda barra flotante quedó redundante y, con el
    // header nuevo más bajo, se superponía visualmente encima del logo.
    // ensureHoverRail()/showDockOnHover()/scheduleHideDockOnHover seguen
    // existiendo (por si se necesita reactivar), simplemente no se
    // muestran más acá.
    return panel;
  }

  // Cambio 371: helper único para sacarle al Chart el atributo que lo
  // corre a la derecha. Antes esto SOLO pasaba dentro de
  // scheduleHideDockOnHover() (el camino "sacar el mouse despacito").
  // Si el panel se cerraba por cualquier otro camino (ej. close() de
  // abajo, disparado por un botón), el atributo se quedaba pegado en
  // "on" para siempre y el Chart quedaba corrido aunque el panel ya no
  // se viera — este era el bug real que reportó Val (captura con la
  // barra colapsada pero el Chart lejos, como si el panel siguiera
  // expandido). Ahora TODOS los caminos que puedan ocultar el panel
  // pasan por acá.
  function clearChartDockFlex() {
    const chartPanel = document.getElementById("s936-chart-view-panel") || document.querySelector(".s936-chart-main-panel");
    if (chartPanel) chartPanel.removeAttribute("data-s936-dock-flex");
  }

  function close() {
    const panel = byId(PANEL_ID);
    if (!state.open && !panel?.classList.contains("is-open")) return; // Escape sin estar abierta no debe quitar el Chart
    state.open = false;
    if (panel) panel.classList.remove("is-open");
    // Cambio 371: ver comentario en clearChartDockFlex() — sin esta
    // línea, cerrar Suite Pro con el mouse todavía sobre el panel
    // dejaba el Chart corrido para siempre.
    clearChartDockFlex();
    // v0.8.5: desmontar chart al cerrar Suite Pro
    try { window.Studio936SuiteProChart?.unmountFromRightPanel?.(); } catch(_) {}
    // Cambio 109: restaurar el instrumento que estaba activo antes de entrar.
    if (_instrumentBeforeSuitePro) {
      try { window.Studio936AppBridge?.setInstrument?.(_instrumentBeforeSuitePro); } catch(_) {}
      _instrumentBeforeSuitePro = null;
    }
    // Al cerrar se vuelve a donde se estaba: la entrada o el Chart.
    window.s936Home?.();
    // Cambio 356: ocultar la barra de íconos junto con el panel.
    const rail = document.getElementById("s936HoverRail");
    if (rail) rail.style.display = "none";
    // Cambio 374: sacar la marca del padding — con Suite Pro cerrado del
    // todo (ej. al entrar por "Play Score"), no hay barra tapando nada,
    // así que el contenido no necesita el padding extra.
    document.body.classList.remove("s936-rail-visible");
    // Cambio 361: limpiar cualquier temporizador de ocultar pendiente —
    // si no, podría dispararse después de cerrar y afectar la próxima
    // apertura.
    if (_hoverHideTimer) { clearTimeout(_hoverHideTimer); _hoverHideTimer = null; }
  }

  // Cambio 356: barra de íconos con hover-expandir — Val la pidió como
  // pieza ADICIONAL, coexistiendo con las pestañas COMPOSE/Mapa Maestro
  // actuales (no las reemplaza todavía). Reutiliza setArea(), la misma
  // función que ya usan esas pestañas — así, elegir "Compose" aquí hace
  // exactamente lo mismo que tocar la pestaña de arriba, sin lógica
  // duplicada. Vive como elemento propio en <body> (no dentro del grid
  // del panel) para no tocar en absoluto el layout existente.
  //
  // Cambio 361: CORRECCIÓN — antes, al pasar el mouse, solo la barrita se
  // ensanchaba un poco y quedaba ENCIMA del panel grande (2 piezas
  // compitiendo por espacio). Val aclaró que quería lo contrario: con el
  // mouse afuera, se ve SOLO el ícono (todo lo demás oculto, dejando ver
  // la canción completa detrás); al pasar el mouse sobre el ícono, se
  // muestra el Docker COMPLETO (panel entero, no solo la barra). Se usa
  // un pequeño retraso (250ms) al salir del hover para que mover el mouse
  // de la barra hacia el panel grande no lo cierre de golpe.
  let _hoverHideTimer = null;




  function showDockOnHover() {
    if (_hoverHideTimer) { clearTimeout(_hoverHideTimer); _hoverHideTimer = null; }
    const panel = ensurePanel();
    panel.classList.remove("s936-dock-collapsed");
    // Cambio 370: correr el Chart hacia la derecha para dejarle espacio
    // real al Docker — completa la pieza que el Cambio 40 dejó a medias
    // (la regla CSS ya existía, pero nadie la activaba nunca).
    const chartPanel = document.getElementById("s936-chart-view-panel") || document.querySelector(".s936-chart-main-panel");
    if (chartPanel) chartPanel.setAttribute("data-s936-dock-flex", "on");
  }

  function scheduleHideDockOnHover() {
    if (_hoverHideTimer) clearTimeout(_hoverHideTimer);
    _hoverHideTimer = setTimeout(() => {
      const panel = byId(PANEL_ID);
      if (panel) panel.classList.add("s936-dock-collapsed");
      // Cambio 370/371: correr el Chart de vuelta hacia la izquierda al
      // ocultarse el Docker, para ocupar el espacio que queda libre.
      clearChartDockFlex();
      _hoverHideTimer = null;
    }, 250);
  }

  function toggle() {
    const panel = ensurePanel();
    if (panel.classList.contains("is-open")) close(); else open();
    return panel;
  }

  // Cambio 86: permite que OTROS módulos (ej. el dashboard de la consola de
  // Zoom sección, en structure.js) abran directamente una herramienta real
  // de Studio — por ahora usada para "MIDI / Teclado", que ya existe de
  // verdad en js/suite-pro-midi.js (Studio > MIDI IN). No inventa audio/MIDI
  // nuevo: solo navega hacia el módulo real que ya funciona.

  // Cambio 112: abre Suite Pro directo en un área específica (compose,
  // studio, command) — usada por los íconos nuevos del Main que
  // reemplazan al botón genérico "Suite Pro".
  function openArea(area) {
    state.area = area;
    try { localStorage.setItem("s936_suite_area_v3", area); } catch(_) {}
    open();
  }

  window.Studio936SuitePro = {
    version: "professional-v3.14-cambio-361-dock-hover-completo",
    open,
    close,
    toggle,
    openArea,
    ensurePanel
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensurePanel);
  } else {
    ensurePanel();
  }
})();
