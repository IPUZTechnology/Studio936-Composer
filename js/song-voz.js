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

  // Devuelve una copia de la canción con su Voz y sus canales adentro.
  function attach(project) {
    const draft = read(STRUCTURE_KEY).draft;
    const next = Object.assign({}, project, { voz: { version: 1, notes: cleanNotes(read(NOTES_KEY)) } });
    if (isObject(draft) && Array.isArray(draft.parts)) next.estructura = draft;
    const mix = window.Studio936TrackRecorder?.getMix?.() || read(MIX_KEY);
    next.canales = { version: 1, takes: cleanLists(read(TAKES_KEY)), lanes: cleanLists(read(LANES_KEY)), mix };
    return next;
  }

  // Pone la Voz y los canales de la canción que se abre (o los deja limpios si no trae) y
  // devuelve la canción sin esa parte: la copia viva está en Voz.
  function open(project) {
    const { voz, estructura, canales, ...rest } = project || {};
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
    const now = cleanNotes(read(NOTES_KEY));
    if (!Object.keys(now).length) return false;
    return JSON.stringify(now) !== JSON.stringify(cleanNotes(savedProject && savedProject.voz && savedProject.voz.notes));
  }

  // Una canción que quedó lista para abrirse al recargar la página.
  try {
    const pending = read(PROJECT_KEY);
    if (pending.voz || pending.estructura || pending.canales) localStorage.setItem(PROJECT_KEY, JSON.stringify(open(pending)));
  } catch (_) {}

  window.Studio936SongVoz = { attach, open, hasUnsaved };
})();
