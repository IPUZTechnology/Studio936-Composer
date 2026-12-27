// Studio 936 — la melodía, la letra y las secciones de Voz viajan con la canción.
//
// Voz guarda sus notas y el arreglo en su propio lugar del navegador. Aquí se
// meten en la canción al guardarla (attach) y se vuelven a poner al abrirla
// (open). Se carga antes que Voz, Arreglo y app.js.
(() => {
  'use strict';
  const NOTES_KEY = 's936_section_pentagram_v1';
  const STRUCTURE_KEY = 's936_suitepro_structure_v4';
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

  // Devuelve una copia de la canción con su Voz adentro.
  function attach(project) {
    const draft = read(STRUCTURE_KEY).draft;
    const next = Object.assign({}, project, { voz: { version: 1, notes: cleanNotes(read(NOTES_KEY)) } });
    if (isObject(draft) && Array.isArray(draft.parts)) next.estructura = draft;
    return next;
  }

  // Pone la Voz de la canción que se abre (o la deja limpia si no trae) y
  // devuelve la canción sin esa parte: la copia viva está en Voz.
  function open(project) {
    const { voz, estructura, ...rest } = project || {};
    localStorage.setItem(NOTES_KEY, JSON.stringify(cleanNotes(voz && voz.notes)));
    const state = read(STRUCTURE_KEY);
    state.draft = isObject(estructura) && Array.isArray(estructura.parts) ? estructura : null;
    localStorage.setItem(STRUCTURE_KEY, JSON.stringify(state));
    return rest;
  }

  // ¿Hay melodía en Voz que la canción guardada no tiene?
  function hasUnsaved(savedProject) {
    const now = cleanNotes(read(NOTES_KEY));
    if (!Object.keys(now).length) return false;
    return JSON.stringify(now) !== JSON.stringify(cleanNotes(savedProject && savedProject.voz && savedProject.voz.notes));
  }

  // Una canción que quedó lista para abrirse al recargar la página.
  try {
    const pending = read(PROJECT_KEY);
    if (pending.voz || pending.estructura) localStorage.setItem(PROJECT_KEY, JSON.stringify(open(pending)));
  } catch (_) {}

  window.Studio936SongVoz = { attach, open, hasUnsaved };
})();
