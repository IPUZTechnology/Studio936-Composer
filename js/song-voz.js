// Studio 936 — Voz (melodía, letra, secciones) y los canales grabados viajan con la canción.
//
// Voz guarda sus notas y el arreglo en su propio lugar del navegador. Aquí se
// meten en la canción al guardarla (attach) y se vuelven a poner al abrirla
// (open). De los canales va la lista de tomas, no el audio: el audio queda en el
// navegador y, con sesión, en la nube (suite-pro-track-recorder.js). Se carga antes que Voz, Arreglo y app.js.
(() => {
  'use strict';
  const NOTES_KEY = 's936_section_pentagram_v1';
  const STRUCTURE_KEY = 's936_suitepro_structure_v4';
  const TAKES_KEY = 's936_section_tracks_v1';
  const LANES_KEY = 's936_suitepro_reserved_lanes_v1';
  const MIX_KEY = 's936_lane_mix_v1';
  const PROJECT_KEY = 'studio936ComposerV25SongStructure';

  // Acordes, ritmo y digitaciones ajustados en el Chart (Chord Maker).
  const CHART_KEYS = { beats: 's936_chart_beats_v1', rhythm: 's936_chart_rhythm_v1', voicings: 's936_chart_voicings_v1', heard: 's936_chart_heard_v1' };
  const CHART_SAFE = 's936_chart_guardado_v1', CHART_BACKUP = 's936_chart_respaldo_v1';

  const read = (key) => { try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (_) { return {}; } };
  const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

  // Solo lo que tiene notas; lo apartado por "Deshacer" no va en la canción.
  function cleanNotes(store) {
    const out = {};
    Object.keys(isObject(store) ? store : {}).sort().forEach((key) => {
      const notes = store[key] && store[key].notes;
      if (Array.isArray(notes) && notes.length && !key.includes('__quitada_')) out[key] = { notes };
    });
    return out;
  }

  // Mapa sección → lista, sin vacíos ni lo apartado por "Deshacer".
  function cleanLists(store) {
    const out = {};
    Object.keys(isObject(store) ? store : {}).sort().forEach((key) => {
      if (Array.isArray(store[key]) && store[key].length && !key.includes('__quitada_')) out[key] = store[key];
    });
    return out;
  }
  // Lo que cambia una grabación para quien la oye (no si ya subió a la nube).
  const takesPrint = (store) => JSON.stringify(Object.entries(cleanLists(store)).map(([key, list]) =>
    [key, list.map((t) => [t.id, t.label, t.clips || null, Math.round((Number(t.startSec) || 0) * 100)])]));

  const readChart = () => Object.fromEntries(Object.entries(CHART_KEYS).map(([k, key]) => [k, read(key)]));
  // Solo cuentan las secciones que alguien ajustó: el Chart copia solo los nombres al dibujarse.
  const chartPrint = (chart) => JSON.stringify(Object.keys((chart && chart.beats) || {}).sort().filter((s) => isObject(chart.rhythm && chart.rhythm[s]) || isObject(chart.voicings && chart.voicings[s])).map((s) => [s, ...Object.keys(CHART_KEYS).map((k) => Object.entries((chart[k] && chart[k][s]) || {}).sort(([a], [b]) => (a < b ? -1 : 1)))]));
  const putChart = (chart) => { Object.entries(CHART_KEYS).forEach(([k, key]) => localStorage.setItem(key, JSON.stringify(isObject(chart[k]) ? chart[k] : {}))); localStorage.setItem(CHART_SAFE, chartPrint(chart)); };
  // Una canción guardada antes de este cambio no trae sus acordes: los que hay en pantalla solo se
  // quitan si ya quedaron guardados en su propia canción (y aun así se deja un respaldo).
  function openChart(chart) {
    if (isObject(chart)) { putChart(chart); return; }
    const now = readChart(); if (chartPrint(now) !== localStorage.getItem(CHART_SAFE)) return;
    localStorage.setItem(CHART_BACKUP, JSON.stringify(now)); putChart({});
  }

  // La sala de producción: dónde quedó cada canal, su tono y el máster escogido.
  const ROOM = 's936_produccion_v1', room = () => { const r = read(ROOM); return isObject(r) && isObject(r.tracks) ? r : null; };
  const layers = () => { const l = read('s936_capas_v1'); return Array.isArray(l) ? l : []; };
  // Devuelve una copia de la canción con su Voz y sus canales adentro.
  function attach(project) {
    const draft = read(STRUCTURE_KEY).draft;
    const next = Object.assign({}, project, { voz: { version: 1, notes: cleanNotes(read(NOTES_KEY)) } });
    if (isObject(draft) && Array.isArray(draft.parts)) next.estructura = draft;
    const mix = window.Studio936TrackRecorder?.getMix?.() || read(MIX_KEY);
    next.chart = Object.assign({ version: 1 }, readChart());
    try { localStorage.setItem(CHART_SAFE, chartPrint(next.chart)); } catch (_) {}
    const band = window.Studio936Orquesta ? window.Studio936Orquesta.dump() : read('s936_orquesta_v1'); if (Object.keys(band).length) next.orquesta = band; else delete next.orquesta;
    const blocks = read('s936_bloques_v1'); if (Object.keys(blocks).length) next.bloques = blocks; else delete next.bloques;
    const capas = layers(); if (capas.length) next.capas = capas; else delete next.capas;
    const mezcla = room(); if (mezcla) next.produccion = mezcla; else delete next.produccion;
    next.canales = { version: 1, takes: cleanLists(read(TAKES_KEY)), lanes: cleanLists(read(LANES_KEY)), mix };
    return next;
  }

  // Pone la Voz y los canales de la canción que se abre (o los deja limpios si no trae) y
  // devuelve la canción sin esa parte: la copia viva está en Voz.
  function open(project) {
    const { voz, estructura, canales, chart, orquesta, bloques, capas, produccion, ...rest } = project || {};
    localStorage.setItem('s936_bloques_v1', JSON.stringify(isObject(bloques) ? bloques : {})); // instrumentos puestos en un bloque y aún sin grabar
    localStorage.setItem('s936_capas_v1', JSON.stringify(Array.isArray(capas) ? capas : [])); // capas de loop que aún no pasan a los canales
    localStorage.setItem(ROOM, JSON.stringify(isObject(produccion) ? produccion : {}));
    if (window.Studio936Orquesta) window.Studio936Orquesta.put(orquesta); else localStorage.setItem('s936_orquesta_v1', JSON.stringify(isObject(orquesta) ? orquesta : {}));
    openChart(chart);
    localStorage.setItem(NOTES_KEY, JSON.stringify(cleanNotes(voz && voz.notes)));
    const state = read(STRUCTURE_KEY);
    state.draft = isObject(estructura) && Array.isArray(estructura.parts) ? estructura : null;
    localStorage.setItem(STRUCTURE_KEY, JSON.stringify(state));
    localStorage.setItem(TAKES_KEY, JSON.stringify(cleanLists(canales && canales.takes)));
    localStorage.setItem(LANES_KEY, JSON.stringify(cleanLists(canales && canales.lanes)));
    const mix = isObject(canales && canales.mix) ? canales.mix : {};
    localStorage.setItem(MIX_KEY, JSON.stringify(mix));
    window.Studio936TrackRecorder?.setMix?.(mix);
    return rest;
  }

  // ¿Hay melodía o grabaciones que la canción guardada no tiene?
  function hasUnsaved(savedProject) {
    const takes = cleanLists(read(TAKES_KEY));
    if (Object.keys(takes).length && takesPrint(takes) !== takesPrint(savedProject && savedProject.canales && savedProject.canales.takes)) return true;
    if (layers().some((l) => !((savedProject && savedProject.capas) || []).some((x) => x.id === l.id))) return true;
    if (room() && JSON.stringify(room()) !== JSON.stringify((savedProject && savedProject.produccion) || null)) return true;
    const band = (mix) => JSON.stringify(Object.entries((mix && mix['*']) || {}).filter(([id, l]) => /^musico\d*$/.test(id) && l && l.inst).map(([id, l]) => [id, l.inst, l.papel || '', l.en || {}, l.name || '']).sort()); // los instrumentos que toca el estudio en su canal
    if (band(window.Studio936TrackRecorder?.getMix?.() || read(MIX_KEY)) !== band(savedProject && savedProject.canales && savedProject.canales.mix)) return true;
    const chart = chartPrint(readChart());
    if (chart !== '[]' && chart !== chartPrint(savedProject && savedProject.chart)) return true;
    const now = cleanNotes(read(NOTES_KEY));
    if (!Object.keys(now).length) return false;
    return JSON.stringify(now) !== JSON.stringify(cleanNotes(savedProject && savedProject.voz && savedProject.voz.notes));
  }

  // Una canción que quedó lista para abrirse al recargar la página.
  try {
    const pending = read(PROJECT_KEY);
    if (pending.voz || pending.estructura || pending.canales || pending.chart || pending.orquesta || pending.bloques || pending.capas || pending.produccion) localStorage.setItem(PROJECT_KEY, JSON.stringify(open(pending)));
  } catch (_) {}

  // «Canción nueva»: se limpia solo lo de la canción. Lo de la persona y su equipo (pedales guardados, la medida de su tarjeta, sus loops, la consola)
  // se queda. Es una lista de lo que se borra, y no de lo que se salva: si alguien olvida anotar algo aquí, no se pierde nada.
  // pruebas/cancion-nueva.prueba.js exige que todo nombre nuevo esté anotado de un lado o del otro.
  const SONG_KEYS = [NOTES_KEY, STRUCTURE_KEY, TAKES_KEY, LANES_KEY, MIX_KEY, ...Object.values(CHART_KEYS), CHART_SAFE, CHART_BACKUP, ROOM, 's936_orquesta_v1', 's936_bloques_v1', 's936_capas_v1',
    's936_section_lyrics_v1', 's936_suitepro_compose_v1', 's936_chart_inst_v1', 's936_chart_focus_section_v1', 's936_chart_navigation_v1', 's936_acordes_revisados_v1', 's936_secciones_ocultas_v1', 's936_tambores_v1', 's936_caja_v1'];
  const clear = () => SONG_KEYS.forEach((k) => localStorage.removeItem(k));

  window.Studio936SongVoz = { attach, open, hasUnsaved, clear, SONG_KEYS };
})();
