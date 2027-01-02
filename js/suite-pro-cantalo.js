// Studio 936 — Cántalo dentro del estudio.
// Abre cantalo/ encima del estudio y le presta la canción actual (nombre, tempo, secciones y las
// notas de la Melodía guía). La guía solo se escribe cuando la persona lo pide desde Cántalo.
(function () {
  'use strict';
  const STRUCTURE_KEY = 's936_suitepro_structure_v4';
  let box = null, frame = null, wanted = null;

  function sections() {
    let parts = [];
    try { const raw = JSON.parse(localStorage.getItem(STRUCTURE_KEY) || '{}'); parts = (raw.draft && Array.isArray(raw.draft.parts)) ? raw.draft.parts : []; } catch (_) {}
    const seen = {};
    if (!parts.length) return window.Studio936Pentagram.parts().map((p) => ({ ...p, notes: voz(p.key).length })); // canción que no ha pasado por Estructura
    return parts.filter((p) => p && p.section).map((p) => {
      const n = seen[p.section] = (seen[p.section] || 0) + 1;            // misma llave que usa Voz
      const key = n === 1 ? p.section : p.section + '__occ' + (n - 1);
      return { key, label: String(p.label || p.section), bars: Math.max(1, Number(p.bars) || 4), notes: voz(key).length };
    });
  }
  function voz(key) { try { return window.Studio936Pentagram.getNotes(key) || []; } catch (_) { return []; } }
  function setVoz(key, notes) {
    window.Studio936Pentagram.setNotes(key, notes);
    try { window.dispatchEvent(new CustomEvent('studio936:section-chords-updated', { detail: { full: true } })); } catch (_) {}
  }
  function song() {
    const b = window.Studio936AppBridge || {};
    return { title: (b.getTitle && b.getTitle()) || 'Sin nombre', bpm: Number(b.getBpm && b.getBpm()) || 95, compas: window.Studio936Compas?.ahora() || null, sections: sections() };
  }

  const tell = (what) => { try { frame.contentWindow.postMessage({ cantalo: what }, location.origin); } catch (_) {} };
  const TR = () => window.Studio936TrackRecorder;
  // Guarda el resultado como una toma normal del canal: misma onda, volumen, mute, tijera y nube.
  function deliver(o) {
    const marks = (window.Studio936SuiteProChart && window.Studio936SuiteProChart.getSongSectionBoundaries && window.Studio936SuiteProChart.getSongSectionBoundaries()) || [];
    const m = marks.find((b) => (b.instanceKey || b.section) === o.key); let start = m ? m.startSec : 0;
    if (!m) { const bar = (window.Studio936Compas?.n?.() || 4) * 60 / song().bpm; for (const s of sections()) { if (s.key === o.key) break; start += s.bars * bar; } }
    return TR().addRenderedTake(o.key, o.lane, o.audio, start + (o.bar || 0) * (window.Studio936Compas?.n?.() || 4) * 60 / song().bpm, o.name, o.replace, o.bar, o.original, o.tune);
  }
  // La voz con la que se cantó, en un canal de voz. Nunca encima de una voz que ya estaba ahí: si lo está, va en otro canal. tune: cómo se afinó, para seguir en Afinar mi voz.
  async function deliverVoice(o) {
    const voices = TR().lanesOfSong().filter((id) => /^voz\d*$/.test(id)), all = sections(), empty = voices.find((id) => all.every((s) => !(TR().blockParts(s.key, 0, s.bars)[id] || []).length));
    const mine = o.old && voices.includes(o.old.lane) && TR().takeBar(o.key, o.old.take) != null ? o.old : null, free = voices.find((id) => !(TR().blockParts(o.key, o.bar, o.bars)[id] || []).length && all.every((s) => (TR().blockParts(s.key, 0, s.bars)[id] || []).every((x) => /Mi voz/.test(x.take.label))));
    const lane = mine ? mine.lane : free || empty || TR().nextVoice(), r = await deliver({ lane, key: o.key, bar: o.bar, original: o.original, audio: o.audio, name: 'Mi voz', replace: mine && mine.take, tune: o.tune }); return { ...r, lane };
  }
  // La letra automática: true, o por qué no se puede.
  async function canHear() { const s = await window.Studio936IA.state().catch(() => null); return !s ? 'red' : (s.ready && (s.tasks || []).includes('letra')) || (s.off?.includes('letra') ? 'apagada' : s.reason || 'sin_plan'); }
  // El auxiliar pasa por la IA del estudio (js/ia.js). Solo viajan las notas y el pedido escrito.
  const ai = (prompt) => window.Studio936IA.ask('melodia', prompt);
  // where: { lane, key } cuando se entra desde un canal.
  function open(where) {
    wanted = where || null; if (where && where.panel) dock(false);
    if (!box) {
      box = document.createElement('div'); box.id = 's936Cantalo';
      box.style.cssText = 'position:fixed;inset:0;z-index:100000;background:#050505;display:flex;border-top:1px solid #333';
      frame = document.createElement('iframe'); frame.title = 'Cántalo'; frame.allow = 'microphone; midi; autoplay';
      frame.src = 'cantalo/index.html?estudio=1&v=17'; frame.style.cssText = 'flex:1;border:0;width:100%;height:100%';
      box.appendChild(frame); document.body.appendChild(box);
    } else { box.style.display = 'flex'; dock(abajo); tell('abrir'); }
    try { frame.focus(); } catch (_) {}
  }
  // Se esconde en vez de borrarse, para no perder las grabaciones de la sesión.
  function close() { if (!box) return; tell('cerrar'); box.style.display = 'none'; dock(abajo); }
  // Abajo, como consola: los canales quedan a la vista y se pueden mover mientras se canta.
  let abajo = false;
  function dock(on) {
    abajo = !!on; if (!box) return; const h = 'max(360px,50vh)';
    if (abajo) box.dataset.abajo = '1'; else delete box.dataset.abajo;
    box.style.top = abajo ? 'auto' : '0'; box.style.height = abajo ? h : ''; box.style.zIndex = abajo ? '99990' : '100000';
    document.body.style.paddingBottom = abajo && box.style.display !== 'none' ? h : '';
    // Que se vea el canal en el que se está trabajando, no la cabecera.
    const main = document.querySelector('.main'), row = document.querySelector('.s936tr-lanerow.is-selected') || document.querySelector('.s936tr-lanerow');
    if (main) { main.style.overflowY = abajo && box.style.display !== 'none' ? 'auto' : ''; if (!main.style.overflowY) main.scrollTop = 0; else if (row) main.scrollTop += row.getBoundingClientRect().top - main.getBoundingClientRect().top - 60; }
  }

  // Con la batería hecha desde su panel (js/tambores.js), los golpes vuelven allá en vez de ir al canal.
  const toPanel = (o) => { close(); window.Studio936Tambores.receive(o); };
  window.Studio936Cantalo = { toPanel, open, close, dock, free: (lane, key) => TR().freeBar(key, lane), where: (key, id) => TR().takeBar(key, id), drop: (key, id) => TR().dropTake(key, id), song, voz, setVoz, deliver, deliverVoice, canHear, hear: (wav, lang) => window.Studio936IA.lyrics(wav, lang, '', true), ai, lanes: () => [{ id: 'guia', label: 'Letra y melodía' }, ...TR().listInstruments()], guide: () => TR().guideInstrument(), want: () => { const w = wanted; wanted = null; return w; } };
})();
