// Studio 936 — Grabador de Pistas por Sección (Cambio 251)
// Cambio 506: getCurrentSectionKey() nunca devuelve "__song__".
(function () {
  'use strict';

  const META_KEY = 's936_section_tracks_v1';
  const S936_API_BASE = 'https://studio936-escenario-api.ripuz.workers.dev';
  const BACKING_CHANNELS = ['drums', 'bass', 'chord', 'solo', 'piano', 'organ', 'ukulele', 'sax', 'violin', 'trumpet', 'cello', 'banjo'];
  let muteBackingWhileRec = true;
  let mutedChannelsBeforeRec = null;
  const INSTRUMENTS = [
    { id: 'voz', label: 'Voz' },
    { id: 'guitarra', label: 'Guitarra' },
    { id: 'piano', label: 'Piano' },
    { id: 'bateria', label: 'Batería' },
    { id: 'tecladomidi', label: 'MIDI' },
    { id: 'sintetizador', label: 'Sintetizador' },
    { id: 'setelectronico', label: 'Electro' },
    { id: 'saxo', label: 'Saxo' },
    { id: 'violin', label: 'Violín' },
    { id: 'bajo', label: 'Bajo' },
    { id: 'otro', label: 'Otro instrumento' }
  ];

  let panelEl = null;
  // Owner: llave forzada por el clic-para-editar sobre una barra
  // grabada (ver buildLaneRow) -- garantiza que el panel abra en la
  // sección/instancia EXACTA en la que se hizo clic, sin depender de
  // dónde esté el péndulo en ese momento (getCurrentSectionKey() ahora
  // prioriza al péndulo, lo cual es correcto para Grabar, pero NO para
  // "quiero editar ESTA toma puntual"). Se limpia cada vez que el panel
  // se abre por cualquier otro camino (ícono de mic, atajo, etc.) para
  // no quedar pegada.
  let _panelForcedSectionKey = null;
  let mediaStream = null;
  let tape = null;      // lo que se está grabando (js/grabar.js): { rec, lane, late, marks, plan }. plan: qué entrada va a cada canal, si se dijo en «Conectar mi equipo»
  let opening = false;  // mientras se abre la entrada
  let keeping = false;  // mientras se guarda la toma que acaba de parar
  // Owner: "un canal se graba donde se necesite... si pasa de sección a
  // sección debe empalmar" -- posición absoluta (en segundos de LA
  // CANCIÓN completa, no de la sección) donde arrancó ESTA grabación.
  // Se captura en startRecording() y se usa al guardar para partir el
  // audio en pedazos exactos por sección (ver saveTape()).
  let recordStartSongSec = 0;

  function getPlaybackAudioCtx() { return window.__studio936AudioCtx || null; }
  const decodedBuffersById = {};
  const instrumentAudioNodes = {};
  let recordAnchorCtxTime = null;
  let recordTimerHandle = null;
  let recordSeconds = 0;
  let currentInstrument = 'voz';
  const objectUrlsById = {};
  // Owner: portapapeles real para "Cortar/Copiar/Pegar" del menú
  // contextual sobre una pista grabada (ver openClipContextMenu) --
  // guarda una copia de los METADATOS de la toma; el audio real se
  // vuelve a traer con ensureTakePlayable() al pegar, nunca se comparte
  // el mismo object URL entre dos tomas (revocar uno rompería al otro).
  let _clipClipboard = null;
  // Owner: "la grabación no se ve en el canal, sino hasta cuando uno
  // termina -- tiene que irse viendo ahí" -- nodo análisis en vivo
  // sobre el stream del mic, para dibujar una forma de onda real
  // MIENTRAS se graba (ver startLiveWaveform/stopLiveWaveform), no solo
  // un contador de texto.
  let _liveWaveformRAF = null;
  let _liveWaveformAnalyser = null;

  function getMainAudioCtx() { return window.__studio936AudioCtx || null; }

  function getCurrentSectionKey() {
    // Intento 0: dónde está el péndulo AHORA MISMO, de verdad, contra
    // los límites reales de Vista Continua -- Owner: Val explicó que
    // Coro/Coro BIS (o Pre-coro/Pre-coro BIS) comparten acordes y letra
    // A PROPÓSITO (así diseñó la composición: compone una vez, la
    // repetición hereda todo), pero una GRABACIÓN DE VOZ no debe
    // heredarse igual -- cada "BIS" necesita su propia toma. Los límites
    // de sección ya traen instanceKey (ver computeSectionInstanceKey en
    // el Chart) que distingue una ocurrencia de otra sin tocar en
    // absoluto el acorde/letra compartidos. Este intento va primero
    // porque es el único que sabe, con el péndulo real, EN CUÁL
    // ocurrencia estás parado ahora -- los intentos de abajo (selector
    // viejo, primera sección con acordes) no distinguen repeticiones.
    try {
      const chart = window.Studio936SuiteProChart;
      const pendulumSec = chart?.getCurrentPendulumSongSec?.();
      const boundaries = chart?.getSongSectionBoundaries?.() || [];
      if (typeof pendulumSec === 'number' && pendulumSec >= 0 && boundaries.length) {
        const hit = boundaries.find(b => pendulumSec >= b.startSec - 0.05 && pendulumSec < b.endSec + 0.05);
        if (hit) return hit.instanceKey || hit.section;
      }
    } catch (_) {}
    // Intento 1: el Bridge real (app.js)
    try {
      const real = window.Studio936AppBridge?.getCurrentSectionKeyReal?.();
      if (real && real !== '__song__') return real;
    } catch (_) {}
    // Intento 2: el <select>, si NO está en "Canción completa"
    try {
      const sel = document.getElementById('sectionSelect');
      if (sel && sel.value && sel.value !== '__song__') return sel.value;
    } catch (_) {}
    // Intento 3: primera sección con acordes reales
    try {
      const song = window.currentSong || window.song || null;
      if (song && song.sections) {
        const keys = Object.keys(song.sections);
        const withChords = keys.find(k => Array.isArray(song.sections[k]?.chords) && song.sections[k].chords.length > 0);
        if (withChords) return withChords;
        if (keys.length) return keys[0];
      }
    } catch (_) {}
    // Intento 4: cualquier opción del select que no sea "__song__"
    try {
      const opt = document.querySelector('#sectionSelect option[value]:not([value="__song__"])');
      if (opt && opt.value) return opt.value;
    } catch (_) {}
    return null;
  }

  function getCurrentSectionLabel(forSectionKey) {
    // Owner: si se pide la etiqueta de una llave puntual (ej. al abrir
    // el panel con clic-para-editar sobre "Coro BIS"), se busca su
    // etiqueta real en los límites de Vista Continua -- el <select>
    // viejo no tiene una opción por cada REPETICIÓN, solo por tipo, así
    // que para "chorus__occ1" mostraría "Coro" a secas (confuso, se
    // vería igual que la primera ocurrencia).
    if (forSectionKey) {
      try {
        const boundaries = window.Studio936SuiteProChart?.getSongSectionBoundaries?.() || [];
        const hit = boundaries.find(b => (b.instanceKey || b.section) === forSectionKey);
        if (hit && hit.label) return hit.label;
      } catch (_) {}
    }
    try {
      const sel = document.getElementById('sectionSelect');
      const opt = sel && sel.options[sel.selectedIndex];
      if (opt && opt.textContent) return opt.textContent.trim();
    } catch (_) {}
    return 'Sección actual';
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }
  function uid() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function toast(msg) {
    try { if (window.s936CloudToast) { window.s936CloudToast(msg, true); return; } } catch (_) {}
    console.log('[Track Recorder]', msg);
  }

  // Si el navegador está lleno, lo anotado se queda en la memoria y se insiste hasta que quepa: una grabación nunca queda sin su ficha.
  let _held = null, _heldTimer = 0;
  function readMetaStore() { if (_held) return JSON.parse(_held); try { return JSON.parse(localStorage.getItem(META_KEY) || '{}'); } catch (_) { return {}; } }
  function writeMetaStore(store) {
    const text = JSON.stringify(store), put = () => { try { localStorage.setItem(META_KEY, text); return true; } catch (_) { return false; } }; clearTimeout(_heldTimer);
    if (put() || (window.Studio936Library?.respaldo?.makeRoom?.() && put())) { if (_held) setTimeout(() => window.dispatchEvent(new CustomEvent('studio936:take-saved', { detail: {} })), 50); _held = null; return; }
    if (!_held) toast('⚠️ Este navegador está lleno. No cierres el estudio: estoy haciendo espacio para tu grabación.');
    _held = text; _heldTimer = setTimeout(() => { if (_held) writeMetaStore(JSON.parse(_held)); }, 1500);
  }
  // La cuenta se borró: lo que se está trabajando ya no está en ninguna nube.
  function forgetCloud() { const s = readMetaStore(); JSON.stringify(s, (k, v) => { if (v && typeof v === 'object' && v.cloudFileUrl) { v.savedToCloud = false; v.cloudTrackId = v.cloudFileUrl = null; delete v.exact; } return v; }); writeMetaStore(s); }
  function listTakesForSection(sectionKey) { const store = readMetaStore(); return store[sectionKey] || []; }
  function saveTakeMeta(sectionKey, take) {
    const store = readMetaStore();
    if (!store[sectionKey]) store[sectionKey] = [];
    store[sectionKey].push(take);
    writeMetaStore(store);
  }
  function deleteTakeMeta(sectionKey, takeId) {
    const store = readMetaStore();
    if (!store[sectionKey]) return;
    store[sectionKey] = store[sectionKey].filter(t => t.id !== takeId);
    writeMetaStore(store);
  }

  // Al mover, duplicar o quitar secciones: cada una se lleva sus tomas, sus
  // canales y su mezcla. shifts = segundos que se corrió el inicio de cada una.
  function remapSections(remap, shifts, copies) {
    playersOf().forEach((id) => { const st = getLaneState('', id), was = st.en || {}, en = remap(was); (copies || []).forEach(([from, to]) => { if (was[from]) en[to] = JSON.parse(JSON.stringify(was[from])); }); st.en = en; }); saveMix();
    const meta = remap(readMetaStore());
    Object.keys(meta).forEach((key) => {
      if (!Array.isArray(meta[key])) return;
      const delta = (shifts && shifts[key]) || 0;
      meta[key].forEach((t) => {
        if (t.section !== undefined) t.section = key;
        if (delta && t.startSec != null) t.startSec = Math.max(0, (Number(t.startSec) || 0) + delta);
      });
    });
    writeMetaStore(meta);
    writeReservedStore(remap(readReservedStore()));
    window.Studio936Bloques?.remap(remap);
  }

  // Estas grabaciones se creían en la nube y no estaban: se les quita la marca, para que suban otra vez.
  function unsure(ids) { const store = readMetaStore(); Object.values(store).flat().forEach((t) => [t, t && t.original].forEach((a) => { if (a && ids.has(a.id)) { a.savedToCloud = false; a.cloudTrackId = a.cloudFileUrl = null; } })); writeMetaStore(store); }

  function getCurrentPlaybackSection(){ return currentPlaybackSection; }
  function listRecordedInstruments(sectionKey){
    try { return Object.keys(groupTakesByInstrument(sectionKey || currentPlaybackSection || '')); }
    catch(_) { return []; }
  }
  function getLaneStateExternal(sectionKey, instrumentId){
    try { const s = getLaneState(sectionKey, instrumentId); return { muted:!sounds(instrumentId), solo:!!s.solo, pan:s.pan||0, volume:s.volume!=null?s.volume:0.8 }; }
    catch(_) { return { muted:false, solo:false, pan:0, volume:0.8 }; }
  }
  function setLaneVolume(sectionKey, instrumentId, value){
    try { getLaneState(sectionKey, instrumentId).volume = Math.max(0, Math.min(1, Number(value))); refreshLivePlaybackGains(sectionKey); return true; } catch(_) { return false; }
  }
  function setLaneMute(sectionKey, instrumentId, muted){
    try { setMuted(instrumentId, !!muted); return true; } catch(_) { return false; }
  }
  function setLanePan(sectionKey, instrumentId, value){
    try { getLaneState(sectionKey, instrumentId).pan = Math.max(-1, Math.min(1, Number(value))); refreshLivePlaybackGains(sectionKey); return true; } catch(_) { return false; }
  }

  const RESERVED_KEY = 's936_suitepro_reserved_lanes_v1';
  function readReservedStore() { try { return JSON.parse(localStorage.getItem(RESERVED_KEY) || '{}'); } catch (_) { return {}; } }
  function writeReservedStore(store) { try { localStorage.setItem(RESERVED_KEY, JSON.stringify(store)); } catch (_) {} }
  function reserveInstrumentLane(sectionKey, instrumentId) {
    const store = readReservedStore();
    if (!store[sectionKey]) store[sectionKey] = [];
    if (!store[sectionKey].includes(instrumentId)) store[sectionKey].push(instrumentId);
    writeReservedStore(store);
  }
  function listReservedInstruments(sectionKey) { const store = readReservedStore(); return store[sectionKey] || []; }

  function updateTakeClips(sectionKey, takeId, clips) {
    const store = readMetaStore();
    const list = store[sectionKey];
    if (!list) return;
    const take = list.find(t => t.id === takeId);
    if (!take) return;
    take.clips = clips;
    writeMetaStore(store);
  }
  function getEffectiveClips(take) {
    if (Array.isArray(take.clips) && take.clips.length) return take.clips;
    return [{ id: 'full', startSec: 0, endSec: Number(take.durationSec) || 0, deleted: false }];
  }
  function splitClipsAt(clips, cutSec) {
    const result = [];
    clips.forEach(clip => {
      if (cutSec > clip.startSec + 0.05 && cutSec < clip.endSec - 0.05) {
        result.push({ ...clip, id: uid(), endSec: cutSec });
        result.push({ id: uid(), startSec: cutSec, endSec: clip.endSec, deleted: clip.deleted, ...(clip.bar != null ? { bar: clip.bar + (cutSec - clip.startSec) / barSec() } : {}) });
      } else { result.push(clip); }
    });
    return result.sort((a, b) => a.startSec - b.startSec);
  }

  // Owner: "un canal se graba donde se necesite... si pasa de sección a
  // sección debe empalmar" -- una grabación larga (que cruza de una
  // sección a la siguiente) se guarda como VARIAS tomas independientes,
  // una por sección real, cada una recortada del audio original con
  // AudioBuffer (sample-accurate) y re-codificada a WAV -- así cada
  // pedazo es un archivo normal y corriente, compatible con TODO lo que
  // ya existe (reproducción, tijera/editor, descarga, nube) sin tocar
  // ese código. No se usa MediaRecorder por pedazo (cortaría con un
  // click audible) -- se graba UNA sola toma continua de punta a punta
  // y se corta en software, en el sample exacto del límite real de
  // cada sección, así el empalme queda sin hueco ni corte.
  function sliceAudioBuffer(ctx, buffer, startSec, endSec) {
    const sampleRate = buffer.sampleRate;
    const startSample = Math.max(0, Math.floor(startSec * sampleRate));
    const endSample = Math.min(buffer.length, Math.ceil(endSec * sampleRate));
    const frameCount = Math.max(1, endSample - startSample);
    const sliced = ctx.createBuffer(buffer.numberOfChannels, frameCount, sampleRate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const src = buffer.getChannelData(ch).subarray(startSample, startSample + frameCount);
      sliced.copyToChannel(src, ch);
    }
    return sliced;
  }

  function audioBufferToWavBlob(buffer) {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const frameCount = buffer.length;
    const bytesPerSample = 2; // 16-bit PCM
    const blockAlign = numChannels * bytesPerSample;
    const dataSize = frameCount * blockAlign;
    const bufferArr = new ArrayBuffer(44 + dataSize);
    const view = new DataView(bufferArr);
    function writeStr(offset, str) { for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i)); }
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bytesPerSample * 8, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);
    const channels = [];
    for (let ch = 0; ch < numChannels; ch++) channels.push(buffer.getChannelData(ch));
    let offset = 44;
    for (let i = 0; i < frameCount; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        const sample = Math.max(-1, Math.min(1, channels[ch][i]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }
    return new Blob([bufferArr], { type: 'audio/wav' });
  }

  function drawWaveform(canvas, buffer, clips) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const g = canvas.getContext('2d');
    g.scale(dpr, dpr);
    g.clearRect(0, 0, w, h);
    const data = buffer.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / w));
    g.fillStyle = 'rgba(0,255,204,.55)';
    for (let x = 0; x < w; x++) {
      let min = 1, max = -1;
      const start = x * step;
      for (let i = 0; i < step && start + i < data.length; i++) {
        const v = data[start + i];
        if (v < min) min = v;
        if (v > max) max = v;
      }
      const yMin = (1 - (max + 1) / 2) * h;
      const yMax = (1 - (min + 1) / 2) * h;
      g.fillRect(x, yMin, 1, Math.max(1, yMax - yMin));
    }
    const dur = buffer.duration || 1;
    clips.filter(c => c.deleted).forEach(c => {
      const x0 = (c.startSec / dur) * w, x1 = (c.endSec / dur) * w;
      g.fillStyle = 'rgba(226,75,74,.35)';
      g.fillRect(x0, 0, Math.max(1, x1 - x0), h);
    });
    // Owner: "achicarlo de una punta y de la otra" -- recortar desde un
    // borde (ver attachTrimHandles) no crea un pedazo "borrado" explícito,
    // solo achica el startSec/endSec del primer/último clip -- lo que
    // queda AFUERA de todos los clips (los huecos en las puntas) también
    // se tiene que ver apagado, igual que un pedazo borrado a mano.
    const covered = clips.filter(c => !c.deleted).map(c => [c.startSec, c.endSec]).sort((a, b) => a[0] - b[0]);
    let cursor = 0;
    g.fillStyle = 'rgba(5,7,10,.62)';
    covered.forEach(([s, e]) => {
      if (s > cursor + 0.02) g.fillRect((cursor / dur) * w, 0, Math.max(1, ((s - cursor) / dur) * w), h);
      cursor = Math.max(cursor, e);
    });
    if (cursor < dur - 0.02) g.fillRect((cursor / dur) * w, 0, Math.max(1, w - (cursor / dur) * w), h);
  }

  // ── Dónde va cada pedazo ──
  // Una toma tiene uno o varios pedazos (clips): startSec/endSec dicen qué parte del audio usan y
  // `bar` en qué compás de su sección empiezan. Se guarda en compases para que, si cambia el tempo,
  // el pedazo siga en su lugar. Sin `bar` va donde se grabó.
  const chartApi = () => window.Studio936SuiteProChart || {};
  const N = () => window.Studio936Compas?.n?.() || 4; // negras por compás
  function barSec() { return N() * 60 / (Number(chartApi().getCurrentChartBpm?.()) || Number(window.Studio936AppBridge?.getBpm?.()) || 95); }
  function songMarks() {
    const marks = (chartApi().getSongSectionBoundaries?.() || []).map(b => ({ key: b.instanceKey || b.section, type: b.section, at: b.startSec, dur: b.endSec - b.startSec }));
    if (marks.length) return marks;
    let parts = [];
    try { parts = JSON.parse(localStorage.getItem('s936_suitepro_structure_v4') || '{}').draft.parts || []; } catch (_) {}
    const seen = {}; let at = 0;
    return parts.filter(p => p && p.section).map(p => {
      const n = seen[p.section] = (seen[p.section] || 0) + 1, dur = Math.max(1, Number(p.bars) || 4) * barSec();
      const mark = { key: n === 1 ? p.section : p.section + '__occ' + (n - 1), type: p.section, at, dur };
      at += dur; return mark;
    });
  }
  const markOf = (key) => songMarks().find(m => m.key === key) || null;
  const visibleClips = (take) => getEffectiveClips(take).filter(c => !c.deleted && c.endSec > c.startSec);
  function clipPos(take, clip, spb, sectionStart) {
    if (clip.bar != null) return clip.bar * spb;
    const base = take.bar != null ? take.bar * spb : Math.max(0, (Number(take.startSec) || 0) - (sectionStart || 0));
    return base + clip.startSec;
  }
  const takeInstrument = (t) => t.instrument || 'otro';
  // Voces: Voz, Voz 2, Voz 3… tantas como hagan falta. A cada una se le puede poner nombre («Coros»).
  // Igual cualquier instrumento: guitarra, guitarra2… (la rítmica y la solista de un karaoke, cada una en su canal).
  const isVoice = (id) => /^voz\d*$/.test(id || ''), kindOf = (id) => String(id || '').replace(/\d+$/, ''), isCopy = (id) => /\d$/.test(id || '') && INSTRUMENTS.some(i => i.id === kindOf(id));
  // Un músico: un canal que toca el estudio, con el instrumento y el papel que se le den (js/papeles.js). Su ficha vive en la mezcla y viaja con la canción.
  const R = () => window.Studio936Papeles, isPlayer = (id) => !!R()?.isPlayer(id), playersOf = () => Object.keys(laneMuteSolo['*'] || {}).filter((id) => isPlayer(id) && laneMuteSolo['*'][id].inst);
  const infoOf = (id) => {
    if (isPlayer(id)) { const st = (laneMuteSolo['*'] || {})[id] || {}; return { id, label: st.name || soundName(st.inst || 'piano') }; }
    const base = INSTRUMENTS.find(i => i.id === kindOf(id)) || INSTRUMENTS[INSTRUMENTS.length - 1], name = laneMuteSolo['*'] && laneMuteSolo['*'][id] && laneMuteSolo['*'][id].name, n = isCopy(id) ? id.slice(kindOf(id).length) : '';
    return !name && !n ? base : { ...base, id, label: name || base.label + ' ' + n };
  };
  const nextVoice = () => { const on = lanesOfSong().filter(isVoice); if (!on.includes('voz')) return 'voz'; let n = 2; while (on.includes('voz' + n)) n++; return 'voz' + n; };

  const _decoding = {};
  // Varias tomas pueden usar pedazos de un mismo audio (un canal entero de un karaoke, js/karaoke-daw.js): take.audio dice cuál.
  const audioOf = (take) => take.audio || take.id;
  function getTakeBuffer(take) {
    if (decodedBuffersById[audioOf(take)]) return Promise.resolve(decodedBuffersById[audioOf(take)]);
    if (!_decoding[audioOf(take)]) _decoding[audioOf(take)] = (async () => {
      try {
        const url = await ensureTakePlayable(take);
        if (!url) return null;
        const ctx = getMainAudioCtx() || new (window.AudioContext || window.webkitAudioContext)();
        return (decodedBuffersById[audioOf(take)] = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()));
      } catch (_) { return null; } finally { delete _decoding[audioOf(take)]; }
    })();
    return _decoding[audioOf(take)];
  }

  // ── El original ──
  // Lo que la persona cantó o tocó, sin tocarle nada, con su fecha y su huella SHA-256. Es el
  // respaldo de que la idea salió de ella. Va con la toma y con todo pedazo que salga de ella.
  async function keepOriginal(original) {
    const blob = audioBufferToWavBlob(original.audio), print = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    const sha256 = [...new Uint8Array(print)].map(b => b.toString(16).padStart(2, '0')).join(''), id = 'original_' + sha256.slice(0, 32);
    if (!await loadLocalAudio(id) && !await saveLocalAudio(id, blob)) return null;
    return { id, sha256, source: original.source, recordedAt: original.recordedAt, durationSec: original.audio.duration };
  }
  const originalAsTake = (take) => ({ ...take.original, instrument: 'original', label: 'Original de ' + (take.label || 'la toma') });
  async function playOriginal(take) {
    const url = await ensureTakePlayable(originalAsTake(take));
    if (!url) { toast('⚠️ No encontré el audio original en este equipo.'); return; }
    stopSyncedPlayback(); if (_originalPlayer) _originalPlayer.pause();
    _originalPlayer = new Audio(url); _originalPlayer.play().catch(() => {}); toast('Suena tu original, del ' + new Date(take.original.recordedAt).toLocaleString() + '.');
  }
  async function downloadOriginal(take) {
    const url = await ensureTakePlayable(originalAsTake(take));
    if (!url) { toast('⚠️ No encontré el audio original en este equipo.'); return; }
    const a = document.createElement('a'), title = window.Studio936AppBridge?.getTitle?.() || 'cancion';
    const blob = await fetch(url).then(r => r.blob()).catch(() => null); if (!blob) { toast('⚠️ No pude bajar el original.'); return; }
    const local = URL.createObjectURL(blob); setTimeout(() => URL.revokeObjectURL(local), 60000);
    a.href = local; a.download = 'original-' + (title + '-' + take.instrument + '-' + new Date(take.original.recordedAt).toISOString().slice(0, 16)).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_') + '.wav'; a.click();
  }
  let _originalPlayer = null;

  // ── Deshacer ──
  const undoStack = [];
  const tracksState = () => ({ takes: readMetaStore(), lanes: readReservedStore() });
  const full = (o) => Object.entries(o).filter(([, l]) => Array.isArray(l) && l.length).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const tracksPrint = (s) => JSON.stringify([full(s.takes).map(([k, l]) => [k, l.map(t => [t.id, t.instrument, t.bar, t.clips || 0])]), full(s.lanes)]);
  function pushUndo(before, more) { undoStack.push({ before, more, after: tracksPrint(tracksState()) }); if (undoStack.length > 40) undoStack.shift(); }
  function undoTracks() {
    const u = undoStack.pop(), now = tracksState();
    if (!u) { toast('No hay nada que deshacer en los canales.'); return; }
    // Si la canción cambió por otro lado (se abrió otra, se movió una sección), no se pisa.
    if (tracksPrint(now) !== u.after) { undoStack.length = 0; toast('Los canales cambiaron desde entonces; ya no se puede deshacer.'); return; }
    const live = new Map(Object.values(now.takes).flat().map(t => [t.id, t])), old = new Set(takeIdsIn(u.before.takes));
    Object.values(u.before.takes).flat().forEach(t => { const l = live.get(t.id); if (l && l.savedToCloud) Object.assign(t, { savedToCloud: true, cloudTrackId: l.cloudTrackId, cloudFileUrl: l.cloudFileUrl }); if (l && l.original) t.original = l.original; });
    live.forEach(t => { if (!old.has(t.id)) trashTake(t); });
    writeMetaStore(u.before.takes); writeReservedStore(u.before.lanes); u.more?.();
    refreshTracks(true); toast('↶ Deshecho.');
  }
  function trashTake(take) {
    const gone = [take, take.original].filter(Boolean);
    writeTrash(readTrash().filter(t => !gone.some(q => audioOf(q) === t.id)).concat(gone.map(q => ({ id: audioOf(q), cloudTrackId: q.cloudTrackId || null }))));
  }

  // Redibuja solo los carriles, para no cortar lo que está sonando. all = cambió la lista de canales.
  function refreshTracks(all) {
    if (all && document.getElementById('s936-chart-view-panel') && !playRun) {
      try { window.dispatchEvent(new CustomEvent('studio936:take-saved', { detail: { edited: true } })); } catch (_) {}
    } else document.querySelectorAll('.s936tr-lanetrack').forEach(t => { if (t._fill) t._fill(); });
    if (playRun) schedulePlayback();
  }

  // ── Operaciones ──
  function editTake(key, takeId, change) {
    const before = tracksState(), store = readMetaStore(), take = (store[key] || []).find(t => t.id === takeId);
    if (!take) return;
    take.clips = getEffectiveClips(take).map(c => ({ ...c }));
    change(take); finishTake(store, key, take);
    writeMetaStore(store); pushUndo(before); refreshTracks();
  }
  // Una toma sin pedazos se va, pero su canal se queda.
  function finishTake(store, key, take) {
    if (take.clips.some(c => !c.deleted)) return;
    store[key] = store[key].filter(t => t.id !== take.id); trashTake(take);
    reserveInstrumentLane(key, takeInstrument(take));
  }
  const removeClip = (s) => editTake(s.key, s.take.id, t => { t.clips = t.clips.filter(c => c.id !== s.clip.id); });
  function splitClip(s, cutSec) {
    if (cutSec < s.clip.startSec + 0.05 || cutSec > s.clip.endSec - 0.05) { toast('Muy cerca del borde para partir ahí.'); return; }
    editTake(s.key, s.take.id, t => { t.clips = t.clips.flatMap(c => c.id !== s.clip.id ? [c] : splitClipsAt([c], cutSec)); });
  }
  // Pone un pedazo en un canal y una sección. remove: lo quita de donde estaba (mover).
  async function placeClip(s, to, pos, remove) {
    const mark = markOf(to.key), spb = barSec(), bar = Math.max(0, mark ? Math.min(pos, mark.dur - 0.1) : pos) / spb;
    const before = tracksState(); let store = readMetaStore(), take = (store[s.key] || []).find(t => t.id === s.take.id);
    const sameLane = take && s.key === to.key && takeInstrument(take) === to.instrument;
    let id = uid(), takeId = s.take.id;
    if (sameLane) {
      const clips = getEffectiveClips(take).map(c => ({ ...c }));
      if (remove) { id = s.clip.id; const c = clips.find(k => k.id === id); if (!c) return; c.bar = bar; }
      else clips.push({ id, startSec: s.clip.startSec, endSec: s.clip.endSec, deleted: false, bar });
      take.clips = clips; writeMetaStore(store);
    } else if (take && remove && getEffectiveClips(take).length === 1) {
      const from = infoOf(takeInstrument(take)).label, info = infoOf(to.instrument); id = s.clip.id;
      store[s.key] = store[s.key].filter(t => t.id !== take.id);
      Object.assign(take, { section: to.key, instrument: to.instrument, instrumentLabel: info.label, label: String(take.label || '').replace(from, info.label), startSec: (mark ? mark.at : 0) + bar * spb, bar, clips: [{ ...s.clip, bar }] });
      (store[to.key] = store[to.key] || []).push(take); writeMetaStore(store); reserveInstrumentLane(s.key, takeInstrument(s.take));
    } else {
      const buffer = s.buffer || await getTakeBuffer(s.take);
      if (!buffer) { toast('⚠️ El audio de este pedazo ya no está disponible.'); return; }
      const piece = sliceAudioBuffer(getMainAudioCtx(), buffer, s.clip.startSec, s.clip.endSec);
      await new Promise((saved, failed) => {
        saveOneSegmentTake(to.key, audioBufferToWavBlob(piece), (mark ? mark.at : 0) + bar * spb, piece.duration, '', null, 0, 1, { instrument: to.instrument, bar, original: s.take.original, onSaved: (t) => { takeId = t.id; id = 'full'; decodedBuffersById[t.id] = piece; saved(); } }).catch(failed);
      });
      if (remove && take) {
        store = readMetaStore(); take = (store[s.key] || []).find(t => t.id === s.take.id);
        if (take) { take.clips = getEffectiveClips(take).filter(c => c.id !== s.clip.id); finishTake(store, s.key, take); writeMetaStore(store); }
      }
    }
    pushUndo(before); picked = { key: to.key, takeId, clipId: id }; refreshTracks(!lanesOfSong().includes(to.instrument));
  }
  const clipHolder = async (s) => ({ key: s.key, take: JSON.parse(JSON.stringify(s.take)), clip: { ...s.clip }, buffer: await getTakeBuffer(s.take) });
  async function copyClip(s, cut) {
    const held = await clipHolder(s);
    if (!held.buffer) { toast('⚠️ El audio de este pedazo ya no está disponible.'); return; }
    _clipClipboard = held; if (cut) removeClip(s);
    toast(cut ? '✂️ Cortado. Haz clic derecho donde lo quieras y elige «Pegar aquí».' : '📋 Copiado. Haz clic derecho donde lo quieras y elige «Pegar aquí».');
  }
  function pasteClip(to, pos) { if (_clipClipboard) return placeClip(_clipClipboard, to, pos, false); }
  // Un tiempo de la canción → sección y segundo dentro de ella.
  function spotInSong(sec) {
    const m = songMarks().find(k => sec >= k.at - 0.02 && sec < k.at + k.dur - 0.05);
    return m ? { key: m.key, pos: Math.max(0, sec - m.at) } : null;
  }
  function duplicateClip(s) {
    const mark = markOf(s.key), beat = barSec() / N(), end = clipPos(s.take, s.clip, barSec(), mark && mark.at) + s.clip.endSec - s.clip.startSec;
    const next = Math.ceil(end / beat - 0.12) * beat, spot = mark ? spotInSong(mark.at + next) : { key: s.key, pos: next };
    if (!spot) { toast('No cabe otra copia: ahí termina la canción.'); return; }
    return placeClip(s, { key: spot.key, instrument: takeInstrument(s.take) }, spot.pos, false);
  }

  // ── El canal en pantalla ──
  let picked = null, playRun = null;
  const isPicked = (key, take, clip) => !!picked && picked.key === key && picked.takeId === take.id && picked.clipId === clip.id;
  function pickedClip() {
    if (!picked) return null;
    const take = listTakesForSection(picked.key).find(t => t.id === picked.takeId), clip = take && visibleClips(take).find(c => c.id === picked.clipId);
    return clip ? { key: picked.key, take, clip } : null;
  }
  function pickClip(key, take, clip) {
    picked = clip ? { key, takeId: take.id, clipId: clip.id } : null;
    document.querySelectorAll('.s936tr-clipbox').forEach(b => b.classList.toggle('is-picked', !!b._clip && isPicked(b._clip.key, b._clip.take, b._clip.clip)));
  }
  function selectLane(instrumentId) {
    currentInstrument = instrumentId;
    document.querySelectorAll('.s936tr-lanerow').forEach(r => r.classList.toggle('is-selected', r.dataset.instrument === instrumentId));
  }
  const trackInfo = (track) => {
    const [key, instrument] = track.dataset.laneKey.split('::'), own = Number(track.dataset.secondsPerBar) || 0;
    return { key, instrument, px: own ? 320 / own : 32, spb: own || barSec(), start: Number(track.dataset.sectionStartSec) || 0, max: Number(track.dataset.maxWidthPx) || 0 };
  };
  const laneOpacity = (st, id) => !sounds(id) ? 0.2 : 0.45 + (st.volume != null ? st.volume : 0.8) * 0.55;

  function drawSlice(canvas, buffer, clip, w) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), h = 54;
    canvas.width = Math.min(16000, Math.max(1, Math.round(w * dpr))); canvas.height = h * dpr;
    canvas.style.width = w + 'px'; canvas.style.height = '100%';
    const g = canvas.getContext('2d'), x = buffer.getChannelData(0), a = clip.startSec * buffer.sampleRate, k = (clip.endSec - clip.startSec) * buffer.sampleRate / w;
    g.scale(canvas.width / w, dpr); g.fillStyle = 'rgba(255,255,255,.88)';
    for (let i = 0; i < w; i++) {
      let lo = 0, hi = 0;
      for (let j = Math.floor(a + i * k), end = Math.min(x.length, a + (i + 1) * k); j < end; j++) { if (x[j] < lo) lo = x[j]; if (x[j] > hi) hi = x[j]; }
      g.fillRect(i, (1 - Math.min(1, hi)) * h / 2, 1, Math.max(1, (Math.min(1, hi) - Math.max(-1, lo)) * h / 2));
    }
  }

  // Las partes se dibujan una por una, y cada una cree ser la última hasta que llega la que sigue: al terminar se corrige.
  let lastWait = 0;
  const lastSoon = () => { if (!lastWait) lastWait = setTimeout(() => { lastWait = 0; document.querySelectorAll('.s936tr-lanetrack').forEach(t => { const i = trackInfo(t); if (t.classList.contains('is-last') !== (i.max > 0 && restOf(i.key) > 0)) fillTrack(t); }); }, 0); };
  function fillTrack(track) {
    const i = trackInfo(track), takes = listTakesForSection(i.key).filter(t => takeInstrument(t) === i.instrument);
    track.classList.toggle('is-last', i.max > 0 && restOf(i.key) > 0); lastSoon();
    track.querySelectorAll('.s936tr-clipbox:not(.is-recording-live)').forEach(b => b.remove());
    if (isPlayer(i.instrument)) { drawPlayer(track, i, takes); if (i.max > 0) { track.style.setProperty('width', i.max + 'px', 'important'); track.style.flexShrink = '0'; } return; }
    const live = track.querySelector('.is-recording-live'), empty = !takes.some(t => visibleClips(t).length) && !live;
    if (empty) track.textContent = isVoice(i.instrument) ? 'Graba, o haz clic derecho para pegar' : 'Graba, cántalo o haz clic derecho para pegar';
    else if (track.classList.contains('is-empty')) track.textContent = '';
    track.classList.toggle('is-empty', empty);
    let right = 0;
    takes.forEach(take => visibleClips(take).forEach(clip => { const b = buildClipBox(track, i, take, clip); track.appendChild(b); right = Math.max(right, parseFloat(b.style.left) + parseFloat(b.style.width)); }));
    if (i.max > 0) { track.style.setProperty('width', i.max + 'px', 'important'); track.style.flexShrink = '0'; }
    else if (!empty) { track.style.width = right + 'px'; track.style.flexShrink = '0'; }
  }

  // Lo que toca un músico en esta parte, para verlo: su papel arriba y sus notas debajo, más altas las más agudas. Un clic abre qué toca ahí.
  function drawPlayer(track, i, takes) {
    track.classList.add('is-player'); track.querySelector('.s936tr-player')?.remove(); const st = getLaneState('', i.instrument), { p, off } = R().at(st, i.key), box = el('button', 's936tr-player' + (p ? ' is-' + p : ' is-quiet')), w = i.max || 320, n = window.Studio936Compas?.n?.() || 4, notes = p ? R().lane(st, i.instrument, i.key) : [], why = !p ? '' : notes.length ? '' : p === 'mias' ? 'sin notas todavía' : p === 'acordes' ? 'sin acordes aquí' : 'no hay melodía escrita aquí';
    box.type = 'button'; box.setAttribute('aria-label', infoOf(i.instrument).label + ': ' + (p ? R().nameOf(p, st.inst) + (why ? ', ' + why : '') : 'callado') + '. Cambiar qué toca aquí'); box.title = 'Cambiar qué toca aquí'; box.style.opacity = laneOpacity(st, i.instrument);
    box.append(el('b', '', p ? R().nameOf(p, st.inst) + (why ? ' · ' + why : '') : 'Callado')); box.onclick = (e) => { e.stopPropagation(); askRole(i.instrument, box, i.key); };
    if (notes.length || off.length) {
      const c = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1), h = 54, g = c.getContext('2d'), lo = Math.min(...notes.map(q => q.midi)) - 1, hi = Math.max(...notes.map(q => q.midi)) + 1; c.width = Math.min(16000, w * dpr); c.height = h * dpr; g.scale(c.width / w, dpr);
      if (p) off.forEach(b => { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(b * 320, 0, 320, h); }); g.fillStyle = ({ melodia: '#ffc65c', segunda: '#b79bff', mias: '#ff8f7a' })[p] || '#26e8e0'; notes.forEach(q => { const x = (q.bar * n + q.beat) * 320 / n, y = 22 + (1 - (q.midi - lo) / (hi - lo)) * 24; g.beginPath(); g.roundRect(x, y, Math.max(4, q.duration * 320 / n - 2), 4, 2); g.fill(); }); box.append(c);
    }
    track.append(box); takes.forEach(take => visibleClips(take).forEach(clip => track.append(buildClipBox(track, i, take, clip))));
  }
  // Las ventanas son React (escoger/src/papel.jsx).
  const quietNow = () => (window.Studio936TrackRecorder.isRecordingActive() ? false : void (chartApi().mandos?.playing() && chartApi().mandos.stop()));
  const partsNow = () => (window.Studio936Pentagram?.parts() || []).map(({ key, label, bars }) => ({ key, label, bars, color: window.Studio936Secciones?.color?.(key) || '#8FB3AC' }));
  function askRole(id, from, key) {
    const st = () => getLaneState('', id), own = (k) => (window.Studio936Pentagram?.getNotes(R().keyOf(k, id)) || []).length;
    window.Studio936Escoger?.role(from, { name: () => infoOf(id).label, inst: () => st().inst, parts: partsNow, focus: key, get: (k) => R().at(st(), k), own, hasTune: R().hasTune, wrote: (k) => (window.Studio936Pentagram?.getNotes(k) || []).length > 0,
      set: (en, papel) => setPlayer(id, papel === undefined ? { en: { ...st().en, ...en } } : { papel, en }), play: (k, by) => window.Studio936Teclado.open({ key: k, lane: id, by }), look: (p, i, k) => R().look(p, i, k, id), taste: (p, i, l) => R().taste(p, i, l, id), beats: (b) => b * N(), neck: (i) => !!window.Studio936Tiple?.is(i), halt: quietNow,
      copy: (k, how) => { const s = R().song(), list = R().part(how, st().inst, k, id).map(({ v, off, ...q }) => ({ ...q, midi: q.midi - (R().drum(st().inst) ? 0 : s.tone), syllable: '' })); window.Studio936Pentagram.setNotes(R().keyOf(k, id), list); }, tune: tuneWays() });
  }
  // Una canción sin melodía: las maneras de hacerla.
  const tuneWays = () => ({ play: () => window.Studio936Teclado?.open(), sing: () => { const p = partsNow(); if (p.length) window.Studio936Cantalo?.open({ lane: 'guia', key: p[0].key }); }, write: () => window.Studio936Pentagram?.openBigEditor(null, 0, null) });
  // El «+»: un instrumento que toca el estudio, con su papel y las partes donde entra.
  function askPlayer(from) {
    window.Studio936Escoger?.player(from, { parts: partsNow, hasTune: R().hasTune, look: R().look, taste: R().taste, beats: (b) => b * N(), neck: (i) => !!window.Studio936Tiple?.is(i), tune: tuneWays(), halt: quietNow, pick: (inst, papel, keys, by) => {
      const all = partsNow(), where = keys.length === all.length || !keys.length ? { papel, en: {} } : { papel: '', en: Object.fromEntries(keys.map(k => [k, { p: papel }])) }, id = addPlayer({ inst, ...where });
      toast(infoOf(id).label + ' ya tiene su canal: ' + R().nameOf(papel, inst).toLowerCase() + (where.papel ? ' en toda la canción.' : ' en ' + keys.map(k => all.find(p => p.key === k)?.label).join(', ') + '.')); if (papel === 'mias') window.Studio936Teclado.open({ key: keys[0] || all[0]?.key, lane: id, by });
    } });
  }
  function buildClipBox(track, i, take, clip) {
    const box = document.createElement('div'), canvas = document.createElement('canvas'), s = { key: i.key, take, clip }, dur = clip.endSec - clip.startSec;
    let pos = clipPos(take, clip, i.spb, i.start);
    box.className = 's936tr-clipbox' + (isPicked(i.key, take, clip) ? ' is-picked' : '');
    box._clip = s; box.style.backgroundColor = LANE_COLORS[kindOf(i.instrument)] || LANE_COLORS.otro;
    box.style.opacity = laneOpacity(getLaneState(i.key, i.instrument), i.instrument);
    box.title = 'Arrastra para mover · Doble clic para partir · Clic derecho para cortar, copiar y pegar';
    const most = track.classList.contains('is-last') ? i.max / i.px + REST : Infinity, lay = (p, d) => { box.style.left = Math.round(p * i.px) + 'px'; box.style.width = Math.max(8, Math.round(Math.min(d, most - p) * i.px)) + 'px'; }; // se ve hasta donde suena
    lay(pos, dur); canvas.className = 's936tr-clip-wave'; box.appendChild(canvas);
    let buffer = null;
    const paint = (c) => { if (buffer) drawSlice(canvas, buffer, c, Math.max(8, Math.round((c.endSec - c.startSec) * i.px))); };
    getTakeBuffer(take).then(b => { buffer = b; if (b) paint(clip); else { box.classList.add('no-audio'); box.append('Sin audio'); } });
    const cutAt = (e) => clip.startSec + (e.clientX - box.getBoundingClientRect().left) / i.px;
    ['left', 'right'].forEach(side => {
      const h = document.createElement('div');
      h.className = 's936tr-trimhandle ' + side; h.title = side === 'left' ? 'Arrastra para recortar el inicio' : 'Arrastra para recortar el final';
      h.addEventListener('pointerdown', (e) => {
        if (e.button) return; e.stopPropagation(); e.preventDefault(); pickClip(i.key, take, clip);
        const x0 = e.clientX, all = buffer ? buffer.duration : Number(take.durationSec) || clip.endSec; let next = null;
        const edge = side === 'left' ? pos : Math.min(pos + dur, most), over = pos + dur - edge;
        followPointer(e, (ev) => {
          const d = snap(track, (edge * i.px) + ev.clientX - x0, box) / i.px - edge;
          next = { ...clip };
          if (side === 'left') { const m = Math.max(-clip.startSec, -pos, Math.min(dur - 0.1, d)); next.startSec = clip.startSec + m; next.bar = (pos + m) / i.spb; lay(pos + m, dur - m); }
          else { next.endSec = Math.max(clip.startSec + 0.1, Math.min(all, clip.endSec - over + d)); lay(pos, next.endSec - clip.startSec); }
          paint(next);
        }, () => { if (next) editTake(i.key, take.id, t => { t.clips = t.clips.map(c => c.id === clip.id ? next : c); }); });
      });
      box.appendChild(h);
    });
    box.addEventListener('pointerdown', (e) => {
      if (e.button || e.target.closest('.s936tr-trimhandle')) return;
      e.stopPropagation(); selectLane(i.instrument); pickClip(i.key, take, clip); dragClip(e, box, track, s);
    });
    ['mousedown', 'click'].forEach(n => box.addEventListener(n, e => e.stopPropagation()));
    box.addEventListener('dblclick', (e) => { e.stopPropagation(); if (!e.target.closest('.s936tr-trimhandle')) splitClip(s, cutAt(e)); });
    box.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); selectLane(i.instrument); pickClip(i.key, take, clip); openTrackMenu(e.clientX, e.clientY, track, { s, cut: cutAt(e), pos: (e.clientX - track.getBoundingClientRect().left) / i.px }); });
    return box;
  }

  function followPointer(e, onMove, onEnd) {
    const move = (ev) => { if (ev.pointerId === e.pointerId) onMove(ev); };
    const end = (ev) => { if (ev.pointerId !== e.pointerId) return; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); onEnd(ev); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  }
  // Imán: se pega al tiempo del compás o al borde de otro pedazo si está cerca.
  function snap(track, x, skip, width) {
    const marks = [Math.round(x / 80) * 80];
    track.querySelectorAll('.s936tr-clipbox').forEach(b => { if (b === skip) return; const l = parseFloat(b.style.left), r = l + parseFloat(b.style.width); marks.push(l, r); if (width) marks.push(l - width); });
    const best = marks.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);
    return Math.abs(best - x) <= 14 ? best : x;
  }
  function dragClip(e, box, track, s) {
    const r0 = box.getBoundingClientRect(), grab = e.clientX - r0.left, x0 = e.clientX, y0 = e.clientY; let ghost = null, spot = null;
    const trackAt = (x, y) => document.elementsFromPoint(x, y).map(n => n.closest && n.closest('.s936tr-lanetrack')).find(Boolean);
    followPointer(e, (ev) => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
        ghost = box.cloneNode(false); ghost.className = 's936tr-clipbox is-ghost'; ghost.style.width = r0.width + 'px'; ghost.style.height = r0.height + 'px';
        const c = document.createElement('canvas'), w = box.querySelector('canvas'); c.className = 's936tr-clip-wave'; c.width = w.width; c.height = w.height; c.style.cssText = w.style.cssText; try { c.getContext('2d').drawImage(w, 0, 0); } catch (_) {}
        ghost.appendChild(c); document.body.appendChild(ghost); box.classList.add('is-moving');
      }
      const scroller = track.closest('.s936-ch-cont-scroller');
      if (scroller) { const r = scroller.getBoundingClientRect(); if (ev.clientX > r.right - 40) scroller.scrollLeft += 14; else if (ev.clientX < r.left + 340) scroller.scrollLeft -= 14; }
      const left = ev.clientX - grab, over = trackAt(left + 2, ev.clientY) || trackAt(ev.clientX, ev.clientY) || (spot && spot.track) || track;
      const r = over.getBoundingClientRect(), x = Math.max(0, snap(over, left - r.left, box, r0.width));
      spot = { track: over, x }; ghost.style.left = r.left + x + 'px'; ghost.style.top = r.top + 'px';
      ghost.classList.toggle('is-copy', ev.altKey || ev.ctrlKey || ev.metaKey);
    }, (ev) => {
      if (!ghost) return; ghost.remove(); box.classList.remove('is-moving');
      if (ev.type === 'pointercancel' || !spot) return;
      const to = trackInfo(spot.track); placeClip(s, to, spot.x / to.px, !(ev.altKey || ev.ctrlKey || ev.metaKey));
    });
  }

  // Un menú con botones y perillas; lo usan los canales y la Melodía guía.
  function fillMenu(menu, instrument) {
    const close = () => { menu.remove(); document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', esc, true); };
    const away = (e) => { if (!menu.contains(e.target) && !(menu._from && menu._from.contains(e.target))) close(); }, esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    menu._close = close;
    const item = (label, run, opts) => { const b = el('button', 's936tr-clipmenubtn' + (opts && opts.danger ? ' danger' : ''), label); b.type = 'button'; b.disabled = !!(opts && opts.off); if (opts && opts.keys) b.appendChild(el('span', 's936tr-clipmenu-key', opts.keys)); b.onclick = (e) => { e.stopPropagation(); close(); run(); }; menu.appendChild(b); };
    const sep = () => menu.appendChild(el('div', 's936tr-clipmenu-sep'));
    const slide = (label, low, high, value, set) => { const r = el('label', 's936tr-lanemenu-row', label), n = document.createElement('input'); n.type = 'range'; n.min = low; n.max = high; n.step = '0.01'; n.value = value; n.setAttribute('aria-label', label); n.oninput = () => { set(Number(n.value)); refreshLivePlaybackGains(); paintLaneState(instrument); }; r.appendChild(n); menu.appendChild(r); };
    menu._open = (x, y) => {
      document.body.appendChild(menu);
      menu.style.left = Math.max(6, Math.min(x, window.innerWidth - menu.offsetWidth - 8)) + 'px';
      menu.style.top = Math.max(6, Math.min(y, window.innerHeight - menu.offsetHeight - 8)) + 'px';
      document.addEventListener('keydown', esc, true); setTimeout(() => { if (menu.isConnected) document.addEventListener('pointerdown', away, true); }, 0);
      return menu;
    };
    return { item, sep, slide };
  }
  // ── Menú del canal (clic derecho o ⋮) ──
  function openTrackMenu(x, y, track, at) {
    document.querySelectorAll('.s936tr-clipmenu').forEach(m => m._close ? m._close() : m.remove());
    const i = trackInfo(track), s = at && at.s, menu = el('div', 's936tr-clipmenu'), state = getLaneState(i.key, i.instrument), to = { key: i.key, instrument: i.instrument };
    const { item, sep, slide } = fillMenu(menu, i.instrument);
    if (s) {
      item('Partir aquí', () => splitClip(s, at.cut), { keys: 'Doble clic' });
      item('Cortar', () => copyClip(s, true), { keys: 'Ctrl X' });
      item('Copiar', () => copyClip(s), { keys: 'Ctrl C' });
    }
    if (at) item('Pegar aquí', () => pasteClip(to, snap(track, at.pos * i.px) / i.px), { off: !_clipClipboard, keys: s ? '' : 'Ctrl V' });
    if (s) {
      item('Duplicar al lado', () => duplicateClip(s), { keys: 'Ctrl D' });
      item('Borrar este pedazo', () => removeClip(s), { danger: true, keys: 'Supr' });
      sep();
const whole = Number(s.take.durationSec) || s.clip.endSec;
      // Lo que no cabe antes del compás 1 sigue escondido: correrlo lo dejaría a destiempo.
      if (s.clip.startSec > 0.02 || s.clip.endSec < whole - 0.02) item('Recuperar lo recortado', () => editTake(s.key, s.take.id, t => { t.clips = t.clips.map(c => { if (c.id !== s.clip.id) return c; const pos = clipPos(t, c, i.spb, i.start), back = Math.min(pos, c.startSec); return { ...c, startSec: c.startSec - back, endSec: whole, bar: (pos - back) / i.spb }; }); }));
      if (s.take.original) { item('Oír mi original', () => playOriginal(s.take)); item('Bajar mi original', () => downloadOriginal(s.take)); }
      item('Cambiar nombre', () => { const next = window.prompt('Nombre de la toma:', s.take.label || ''); if (next && next.trim()) { updateTakeMeta(s.key, s.take.id, { label: next.trim() }); refreshTracks(); } });
    }
    if (isPlayer(i.instrument)) { item('Qué toca y en qué partes', () => askRole(i.instrument, track.querySelector('.s936tr-player') || track, at ? i.key : undefined)); item('Tocar sus notas en mi teclado', () => { if (!R().at(state, i.key).p || R().at(state, i.key).p !== 'mias') setPlayer(i.instrument, { en: { ...state.en, [i.key]: { p: 'mias' } } }); window.Studio936Teclado.open({ key: i.key, lane: i.instrument }); }); if (!at) item('Pedales y efectos', () => window.Studio936Pedales?.open(i.instrument)); sep(); }
    if (at && panelOf(i.instrument)) item(s && s.take.drums ? 'Cambiar esta batería' : 'Hacer la batería de esta parte', () => { selectLane(i.instrument); window.Studio936Tambores.open({ key: i.key, take: s && s.take.drums ? s.take : null }); });
    else if (at && canSing(i.instrument)) item('Cántalo aquí', () => { selectLane(i.instrument); window.Studio936Cantalo.open({ lane: i.instrument, key: i.key, bar: Math.floor(at.pos / i.spb + 0.02) }); });
    if (!at) { if (!isVoice(i.instrument) || hasTakes(i.instrument, '', [])) item('Escoger por dónde entra el sonido', () => chooseInput(i.instrument)); item('Traer un archivo (audio o MIDI)', () => window.Studio936Traer?.open({ key: i.key })); item('Pegar al comienzo de la parte', () => pasteClip(to, 0), { off: !_clipClipboard }); }
    item('Deshacer', undoTracks, { off: !undoStack.length, keys: 'Ctrl Z' });
    sep();
    if (at) slide('Volumen', 0, 1, state.volume != null ? state.volume : 0.8, v => { state.volume = v; }); // en el ⋮ no: ya está a la vista en el canal
    slide('L / R', -1, 1, state.pan || 0, v => { state.pan = v; });
    sep();
    if (isVoice(i.instrument) || isCopy(i.instrument) || isPlayer(i.instrument) || state.name) item('Cambiar nombre del canal', () => { const next = window.prompt(isVoice(i.instrument) ? 'Nombre de esta voz (por ejemplo, Coros):' : 'Nombre de este canal:', infoOf(i.instrument).label); if (next == null) return; if (next.trim()) state.name = next.trim().slice(0, 24); else delete state.name; refreshTracks(true); });
    item('Borrar todo el canal ' + infoOf(i.instrument).label, () => clearLane(i.instrument, i.max > 0 ? null : i.key), { danger: true });
    return menu._open(x, y);
  }
  function clearLane(instrument, onlyKey) {
    const before = tracksState(), store = readMetaStore(), lanes = readReservedStore(), mine = (k) => (onlyKey ? k === onlyKey : !k.includes('__quitada_'));
    Object.keys(store).filter(mine).forEach(k => { store[k] = store[k].filter(t => { if (takeInstrument(t) !== instrument) return true; trashTake(t); return false; }); });
    Object.keys(lanes).filter(mine).forEach(k => { lanes[k] = lanes[k].filter(id => id !== instrument); });
    const name = infoOf(instrument).label, back = isPlayer(instrument) ? dropPlayer(instrument) : null; writeMetaStore(store); writeReservedStore(lanes); pushUndo(before, back); stopSyncedPlayback(); refreshTracks(true);
    toast('Canal ' + name + ' borrado. Ctrl Z para deshacer.');
  }
  // Mute y volumen valen para el canal en toda la canción.
  function paintLaneState(instrument) {
    const op = laneOpacity(getLaneState('', instrument), instrument);
    document.querySelectorAll('.s936tr-lanetrack').forEach(t => { if (trackInfo(t).instrument === instrument) t.querySelectorAll('.s936tr-clipbox,.s936tr-player').forEach(b => { b.style.opacity = op; }); });
    document.querySelectorAll('.s936tr-vol').forEach(n => { if (n.dataset.vol === instrument && document.activeElement !== n) { n.value = getLaneState('', instrument).volume ?? 0.8; } if (n.dataset.vol === instrument) n._fill(); });
  }
  // ── Bloques: lo que suena en unos compases de una parte (js/bloques.js) ──
  // Todo en compases de la canción: la velocidad de práctica no mueve nada.
  const songScale = (key) => { const rate = chartApi().practice?.rate() || 1, m = markOf(key); return { spb: barSec() * rate, at: m ? m.at * rate : 0 }; };
  function blockParts(key, from, bars) {
    const { spb, at } = songScale(key), out = {};
    listTakesForSection(key).forEach(take => visibleClips(take).forEach(clip => {
      const pos = clipPos(take, clip, spb, at) / spb, a = Math.max(pos, from), b = Math.min(pos + (clip.endSec - clip.startSec) / spb, from + bars);
      if (b - a > 0.02) (out[takeInstrument(take)] = out[takeInstrument(take)] || []).push({ take, at: a - from, len: b - a, startSec: clip.startSec + (a - pos) * spb, endSec: clip.startSec + (b - pos) * spb });
    }));
    return out;
  }
  // Quita de esos compases lo del instrumento; lo que la toma tenga antes o después se queda en su lugar.
  function cutFrom(store, key, instrument, from, bars, keep) {
    const { spb, at } = songScale(key);
    (store[key] || []).filter(t => takeInstrument(t) === instrument && t.id !== keep).forEach(take => {
      let touched = false;
      const clips = getEffectiveClips(take).flatMap(c => {
        const pos = clipPos(take, c, spb, at) / spb, end = pos + (c.endSec - c.startSec) / spb;
        if (c.deleted || end <= from + 0.02 || pos >= from + bars - 0.02) return [{ ...c }];
        touched = true; const out = [], x = c.startSec + (from - pos) * spb, y = c.startSec + (from + bars - pos) * spb;
        if (x > c.startSec + 0.05) out.push({ ...c, id: uid(), endSec: x, bar: pos });
        if (y < c.endSec - 0.05) out.push({ ...c, id: uid(), startSec: y, bar: from + bars });
        return out;
      });
      if (touched) { take.clips = clips; finishTake(store, key, take); }
    });
  }
  function cutBlock(key, instrument, from, bars) {
    const before = tracksState(), store = readMetaStore(); cutFrom(store, key, instrument, from, bars); writeMetaStore(store); pushUndo(before); refreshTracks(true);
  }
  // Una grabación hecha en un bloque: queda en su compás y reemplaza lo que había ahí de ese instrumento.
  function addBlockTake(key, instrument, buffer, from, bars) {
    const before = tracksState(), { spb, at } = songScale(key); recordAnchorCtxTime = null;
    return new Promise((done, fail) => saveOneSegmentTake(key, audioBufferToWavBlob(buffer), at + from * spb, buffer.duration, 'compases ' + (from + 1) + ' a ' + (from + bars), null, 0, 1, { instrument, bar: from, onSaved: (t) => {
      const store = readMetaStore(); cutFrom(store, key, instrument, from, bars, t.id); writeMetaStore(store); pushUndo(before);
      try { window.dispatchEvent(new CustomEvent('studio936:take-saved', { detail: { sectionKey: key, instrument } })); } catch (_) {}
      done(t);
    } }).catch(fail));
  }
  // Traer archivos (js/traer.js): varias tomas que entran juntas y se deshacen de una vez. Suben a la nube al guardar la canción.
  function beginImport() {
    const before = tracksState(); let any = false; recordAnchorCtxTime = null;
    return {
      async add(instrument, p, buffer, from, name, over, more) { // over: encima de lo que ya hay, sin quitarlo
        const { spb, at } = songScale(p.key), store = readMetaStore(); if (!over) { cutFrom(store, p.key, instrument, p.from, p.bars); writeMetaStore(store); } any = true;
        const piece = sliceAudioBuffer(getMainAudioCtx(), buffer, from, from + p.bars * spb); let loud = false;
        for (let c = 0; c < piece.numberOfChannels && !loud; c++) loud = piece.getChannelData(c).some(v => v > .001 || v < -.001);
        if (!loud) return;
        const take = await saveOneSegmentTake(p.key, audioBufferToWavBlob(piece), at + p.from * spb, piece.duration, name, null, 0, 1, { instrument, bar: p.from, later: true, original: more && more.original, tune: more && more.tune, onSaved: () => {} });
        if (!(readMetaStore()[p.key] || []).some(t => t.id === take.id && t.savedLocal)) throw new Error('No se guardó');
      },
      end() { if (any) { pushUndo(before); try { window.dispatchEvent(new CustomEvent('studio936:take-saved', { detail: { edited: true } })); } catch (_) {} } return any; }
    };
  }
  // ── Afinar (js/afinar.js) ── Las tomas de un canal, parte por parte, con el sonido como se cantó y dónde cae cada pedazo.
  function laneTakes(id) {
    return songMarks().flatMap((m) => listTakesForSection(m.key).filter((t) => takeInstrument(t) === id && visibleClips(t).length).map((take) => ({ key: m.key, take, clips: visibleClips(take).map((c) => ({ startSec: c.startSec, endSec: c.endSec, pos: clipPos(take, c, barSec(), m.at) })) })));
  }
  const rawBuffer = (take) => (take.tune && take.original ? getTakeBuffer(originalAsTake(take)) : getTakeBuffer(take));
  // Cambia el sonido de unas tomas por el afinado, sin mover ni cortar nada. list: [{ key, id, from, raw, out, tune }]; from: dónde empieza raw dentro del audio de la toma; out vacío: vuelve a como se cantó.
  // Lo que se cantó queda guardado como «original» de la toma. Todo se deshace de una vez.
  async function retune(list) {
    const before = tracksState(), ctx = getMainAudioCtx(), ready = [];
    const asBuffer = (ch) => { const b = ctx.createBuffer(ch.length, ch[0].length, ctx.sampleRate); ch.forEach((x, i) => b.copyToChannel(x, i)); return b; };
    for (const p of list) {
      const was = (before.takes[p.key] || []).find((t) => t.id === p.id); if (!was) continue; const old = was.original && !was.tune ? was.original : null, id = uid(), sound = asBuffer(p.out || p.raw), blob = audioBufferToWavBlob(sound);
      const original = old || (p.out ? (was.tune && was.original) || await keepOriginal({ audio: asBuffer(p.raw), source: 'voz', recordedAt: was.createdAt || Date.now() }) : null); if (p.out && !original) throw new Error('No se guardó');
      if (!await saveLocalAudio(id, blob)) throw new Error('No se guardó'); objectUrlsById[id] = URL.createObjectURL(blob); decodedBuffersById[id] = sound;
      ready.push([p, { ...was, id, audio: undefined, fileName: null, savedToDisk: false, savedLocal: true, savedToCloud: false, cloudTrackId: null, cloudFileUrl: null, durationSec: sound.duration, startSec: (Number(was.startSec) || 0) + p.from, bar: was.bar != null ? was.bar + p.from / barSec() : undefined, clips: getEffectiveClips(was).map((c) => ({ ...c, bar: clipPos(was, c, barSec(), markOf(p.key)?.at) / barSec(), startSec: Math.max(0, c.startSec - p.from), endSec: Math.min(sound.duration, c.endSec - p.from) })).filter((c) => c.endSec > c.startSec), original: original || undefined, tune: p.out && !old ? p.tune : undefined }]);
    }
    if (!ready.length) return false; const store = readMetaStore();
    ready.forEach(([p, t]) => { const l = store[p.key] || [], i = l.findIndex((x) => x.id === p.id); if (i >= 0) { trashTake(p.out ? { ...l[i], original: undefined } : l[i]); l[i] = t; } });
    writeMetaStore(store); pushUndo(before); refreshTracks(true); try { window.dispatchEvent(new CustomEvent('studio936:take-saved', { detail: { edited: true } })); } catch (_) {} return true;
  }
  // El panel de batería (js/tambores.js): una toma por parte, con su ritmo adentro para volver a abrirla. Todo se deshace de una vez.
  // items: [{ key, bars, buffer }]. original: lo que se hizo con la boca, ya guardado.
  async function addDrums(items, pattern, name, original) {
    if (isRecordingActiveNow()) throw new Error('Canal no disponible');
    const before = tracksState(); recordAnchorCtxTime = null;
    for (const p of items) {
      const take = await saveOneSegmentTake(p.key, audioBufferToWavBlob(p.buffer), songScale(p.key).at, p.buffer.duration, name, null, 0, 1, { instrument: 'bateria', bar: 0, original: original || undefined, drums: p.drums || pattern, later: true, onSaved: () => {} });
      if (!(readMetaStore()[p.key] || []).some(t => t.id === take.id && (t.savedLocal || t.savedToDisk))) { dropQuiet(p.key, take); throw new Error('No se guardó'); }
      const store = readMetaStore(); cutFrom(store, p.key, 'bateria', 0, p.bars, take.id); writeMetaStore(store);
    }
    covered.at = 0; pushUndo(before); selectLane('bateria');
    try { window.dispatchEvent(new CustomEvent('studio936:take-saved', { detail: { sectionKey: items[0].key, instrument: 'bateria' } })); } catch (_) {}
  }
  function dropQuiet(key, take) { const store = readMetaStore(); store[key] = (store[key] || []).filter(t => t.id !== take.id); writeMetaStore(store); }
  const drumTakes = (key) => listTakesForSection(key).filter(t => t.drums && takeInstrument(t) === 'bateria' && visibleClips(t).length);
  // ¿Aquí ya suena una batería del panel? Entonces la automática se calla. pos: compás con decimales dentro de la parte.
  const covered = { at: 0, map: {} };
  function hasDrums(key, pos) {
    if ((chartApi().practice?.rate() || 1) < 1) return false; // en práctica lenta lo grabado no suena
    if (Date.now() - covered.at > 250) { covered.at = Date.now(); covered.map = {}; }
    const l = covered.map[key] = covered.map[key] || drumTakes(key).flatMap(t => { const { spb, at } = songScale(key); return visibleClips(t).map(c => { const a = clipPos(t, c, spb, at) / spb; return [a, a + (c.endSec - c.startSec) / spb]; }); });
    return l.some(([a, b]) => pos >= a - .01 && pos < b - .01);
  }
  // ── Exportar (js/exportar.js) ── Cada canal con lo suyo, puesto en el tiempo y con el volumen, el lado y los silencios de la mezcla.
  // spans: las partes en orden, { key, at, dur }. Quien arma el audio pide cada grabación con getTakeBuffer.
  // rest: lo que pasa del final de la canción también sale (REST). everything: también los que están en silencio, parejos (para oírlos y sacar los acordes).
  function songLanes(spans, everything, rest) {
    const was = [only, practiceMix]; only = practiceMix = null;
    try {
      const end = rest && spans[spans.length - 1], spb = barSec(), level = (id) => ({ gain: everything ? 1 : computeRealGain('', id), pan: Number(getLaneState('', id).pan) || 0 }), out = [];
      lanesOfSong().forEach((id) => {
        const { gain, pan } = level(id), hits = !(gain > 0) ? [] : spans.flatMap((s) => listTakesForSection(s.key).filter((t) => takeInstrument(t) === id).flatMap((take) => visibleClips(take).map((c) => { const pos = clipPos(take, c, spb, markOf(s.key)?.at ?? s.at); const len = c.endSec - c.startSec, most = s.dur - pos + (s === end ? REST : 0); return { take, at: s.at + pos, from: c.startSec, dur: Math.min(len, most), fade: s === end && len > most ? FADE : 0 }; }))).filter((h) => h.dur > .01);
        joinSeams(hits.map((h) => Object.assign(h, { a: h.at, z: h.at + h.dur, in: seamOf(h.take, h.from).from, src: seamOf(h.take, 0).src }))); if (hits.length) out.push({ id, label: infoOf(id).label, gain, pan, hits, fx: getLaneState('', id).fx });
      });
      const beat = spb / N(), P = window.Studio936Pentagram, words = !P ? [] : spans.flatMap((s) => P.getNotes(s.key).map((n) => ({ midi: n.midi, at: s.at + (n.bar * N() + n.beat) * beat, dur: n.duration * beat, end: s.at + s.dur, word: n.syllable || '' })).filter((n) => n.at < n.end - .01)).sort((a, b) => a.at - b.at);
      const c = chartState();
      return { lanes: out, players: playersOf().map((id) => { const { gain, pan } = level(id), st = getLaneState('', id); return { id, label: infoOf(id).label, inst: st.inst, gain, pan, fx: st.fx, notes: gain > 0 ? R().plain(() => playerNotes(id, spans)) : [] }; }).filter((l) => l.notes.length), chart: { on: chartAudible(), gain: (c.volume ?? .8) / .8, pan: Number(c.pan) || 0 }, melody: { notes: words, inst: guideState().inst || 'piano', ...level(GUIA) } };
    } finally { [only, practiceMix] = was; }
  }
  // Una sola canción en un solo archivo: el audio de cada toma y de su original.
  const songAudio = async (takes) => { const out = []; for (const t of Object.values(takes || {}).flat()) for (const a of [t, t.original && originalAsTake(t)]) if (a && !out.some((o) => o.id === audioOf(a))) { const url = await ensureTakePlayable(a), blob = url ? await fetch(url).then((r) => r.blob()).catch(() => null) : null; out.push({ id: audioOf(a), label: a.audio ? infoOf(takeInstrument(a)).label : a.label, blob }); } return out; };
  const keepAudio = async (id, blob) => !!(await loadLocalAudio(id)) || saveLocalAudio(id, blob);

  const laneInfo = (id) => ({ id, label: infoOf(id).label, icon: LANE_ICONS[kindOf(id)] || LANE_ICONS.otro, color: colorOf(id), voice: isVoice(id), sing: canSing(id), art: artOf(id), player: isPlayer(id) });
  const colorOf = (id) => (isPlayer(id) ? '#26b8b0' : LANE_COLORS[kindOf(id)] || LANE_COLORS.otro), artOf = (id) => (isPlayer(id) ? (laneMuteSolo['*'] || {})[id]?.inst || 'otro' : id);
  const panelOf = (instrument) => instrument === 'bateria' && !!window.Studio936Tambores;
  const canSing = (instrument) => !!window.Studio936Cantalo && !isVoice(instrument) && !isCopy(instrument) && !isPlayer(instrument);
  // Las voces primero y después los instrumentos; los repetidos, juntos y en orden.
  function sortLanes(ids) {
    const order = INSTRUMENTS.map(i => i.id), at = (id) => (isVoice(id) ? -1 : isPlayer(id) ? 99 : order.indexOf(kindOf(id))) * 1000 + (Number(id.slice(kindOf(id).length)) || 1);
    return ids.filter(id => isPlayer(id) || order.includes(kindOf(id))).sort((a, b) => at(a) - at(b));
  }
  function lanesOfSong() {
    const on = new Set();
    full(readMetaStore()).forEach(([k, l]) => { if (!k.includes('__quitada_')) l.forEach(t => on.add(takeInstrument(t))); });
    full(readReservedStore()).forEach(([k, l]) => { if (!k.includes('__quitada_')) l.forEach(id => on.add(id)); });
    playersOf().forEach(id => on.add(id));
    return sortLanes([...on]);
  }
  function freeBar(key, instrument) {
    const m = markOf(key), spb = barSec(), ends = listTakesForSection(key).filter(t => takeInstrument(t) === instrument).flatMap(t => visibleClips(t).map(c => clipPos(t, c, spb, m && m.at) + c.endSec - c.startSec));
    return ends.length ? Math.ceil(Math.max(...ends) / spb - 0.4) : 0;
  }
  function dropTake(key, id) { const before = tracksState(), store = readMetaStore(), take = (store[key] || []).find(t => t.id === id); if (!take) return; store[key] = store[key].filter(t => t.id !== id); trashTake(take); reserveInstrumentLane(key, takeInstrument(take)); writeMetaStore(store); pushUndo(before); refreshTracks(); }
  function takeBar(key, id) {
    const m = markOf(key), t = listTakesForSection(key).find(k => k.id === id), c = t && visibleClips(t)[0];
    return c ? Math.round((clipPos(t, c, barSec(), m && m.at) - c.startSec) / barSec() * 100) / 100 : null;
  }

  document.addEventListener('keydown', (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable || !document.querySelector('.s936tr-lanetrack,.s936bl')) return;
    const cantalo = document.getElementById('s936Cantalo'); if (cantalo && cantalo.style.display !== 'none' && !cantalo.dataset.abajo) return;
    const s = pickedClip(), mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    let run = null;
    if (mod && k === 'z' && undoStack.length) run = undoTracks;
    else if (s && !mod && (k === 'delete' || k === 'backspace')) run = () => removeClip(s);
    else if (s && mod && k === 'c' && !String(window.getSelection())) run = () => copyClip(s);
    else if (s && mod && k === 'x') run = () => copyClip(s, true);
    else if (s && mod && k === 'd') run = () => duplicateClip(s);
    else if (mod && k === 'v' && _clipClipboard) run = () => { const spot = spotInSong(Math.max(0, chartApi().getCurrentPendulumSongSec?.() || 0)); if (spot) pasteClip({ key: spot.key, instrument: currentInstrument }, spot.pos); };
    if (run) { e.preventDefault(); e.stopPropagation(); run(); }
  });
  document.addEventListener('pointerdown', (e) => { if (picked && !e.target.closest('.s936tr-clipbox,.s936tr-clipmenu')) pickClip(); });

  function buildScissorsEditor(sectionKey, take, audioUrl) {
    const wrap = el('div', 's936tr-scissors');
    const status = el('div', 's936tr-scissors-status', 'Cargando forma de onda…');
    wrap.appendChild(status);
    const ctx = getMainAudioCtx();
    fetch(audioUrl).then(r => r.arrayBuffer()).then(buf => ctx.decodeAudioData(buf)).then(buffer => {
      status.remove();
      const canvas = document.createElement('canvas');
      canvas.className = 's936tr-scissors-canvas';
      canvas.style.height = '64px';
      canvas.style.width = '100%';
      canvas.style.cursor = 'crosshair';
      wrap.appendChild(canvas);
      wrap.appendChild(el('div', 's936tr-scissors-hint', 'Tocá sobre la forma de onda para cortar ahí.'));
      const piecesWrap = el('div', 's936tr-pieces');
      wrap.appendChild(piecesWrap);
      function currentClips() { return getEffectiveClips(take); }
      function redraw() {
        const clips = currentClips();
        drawWaveform(canvas, buffer, clips);
        piecesWrap.innerHTML = '';
        clips.forEach((clip, i) => {
          const piece = el('div', 's936tr-piece' + (clip.deleted ? ' is-deleted' : ''));
          piece.appendChild(el('span', '', 'Pedazo ' + (i + 1) + ' · ' + fmtTime(clip.startSec) + '–' + fmtTime(clip.endSec)));
          const toggleBtn = el('button', 's936tr-piece-btn', clip.deleted ? '↺ Recuperar' : '✕ Borrar');
          toggleBtn.onclick = () => {
            const clips2 = currentClips().map(c => c.id === clip.id ? { ...c, deleted: !c.deleted } : c);
            take.clips = clips2; updateTakeClips(sectionKey, take.id, clips2); redraw();
          };
          piece.appendChild(toggleBtn);
          piecesWrap.appendChild(piece);
        });
      }
      canvas.onclick = (ev) => {
        const rect = canvas.getBoundingClientRect();
        const frac = (ev.clientX - rect.left) / rect.width;
        const cutSec = Math.max(0.05, Math.min(buffer.duration - 0.05, frac * buffer.duration));
        const clips2 = splitClipsAt(currentClips(), cutSec);
        take.clips = clips2; updateTakeClips(sectionKey, take.id, clips2); redraw();
      };
      redraw();
    }).catch(() => { status.textContent = 'No se pudo cargar la forma de onda.'; });
    return wrap;
  }

  async function tryWriteBlobToConfiguredFolder(filename, blob) {
    try {
      const structureMod = window.Studio936SuiteProStructure;
      if (!structureMod || typeof structureMod.getLibraryAudioDirHandle !== 'function') return false;
      const dirHandle = await structureMod.getLibraryAudioDirHandle();
      if (!dirHandle) return false;
      const fh = await dirHandle.getFileHandle(filename, { create: true });
      const writable = await fh.createWritable();
      await writable.write(blob); await writable.close();
      return true;
    } catch (e) { console.warn('[Track Recorder] no se pudo escribir a la carpeta', e); return false; }
  }
  async function tryRestoreBlobFromConfiguredFolder(filename) {
    try {
      const structureMod = window.Studio936SuiteProStructure;
      if (!structureMod || typeof structureMod.getLibraryAudioDirHandle !== 'function') return null;
      const dirHandle = await structureMod.getLibraryAudioDirHandle();
      if (!dirHandle) return null;
      const fh = await dirHandle.getFileHandle(filename);
      return await fh.getFile();
    } catch (_) { return null; }
  }

  function getCurrentCompositionId() { try { return window.Studio936Library?.getCurrentOpenCompositionId?.() || null; } catch (_) { return null; } }
  function getCurrentUser() { try { return window.Studio936Library?.getCurrentUser?.() || null; } catch (_) { return null; } }

  // ── El audio de cada toma queda guardado en este navegador ──
  // Antes solo vivía en memoria y se perdía al cerrar la página.
  let _audioDb = null;
  function audioDb() {
    if (!_audioDb) _audioDb = new Promise((resolve, reject) => {
      const req = indexedDB.open('studio936_pistas_audio', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('audio');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { _audioDb = null; reject(req.error); };
    });
    return _audioDb;
  }
  async function audioStore(mode, run) {
    const tx = (await audioDb()).transaction('audio', mode, { durability: 'strict' }); // ya en el disco, por si se va la luz
    const req = run(tx.objectStore('audio'));
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  }
  async function saveLocalAudio(takeId, blob) {
    try {
      // Safari en ventana privada no deja guardar archivos, pero sí sus bytes.
      try { await audioStore('readwrite', (s) => s.put(blob, takeId)); } catch (_) { const bytes = await blob.arrayBuffer(); await audioStore('readwrite', (s) => s.put({ bytes, type: blob.type }, takeId)); }
      navigator.storage?.persist?.().catch(() => {}); return true; }
    catch (e) { console.warn('[Pistas] no se pudo guardar el audio en el navegador', e); return false; }
  }
  async function loadLocalAudio(takeId) { try { const x = await audioStore('readonly', (s) => s.get(takeId)); return x && !(x instanceof Blob) ? new Blob([x.bytes], { type: x.type }) : x || null; } catch (_) { return null; } }
  async function deleteLocalAudio(takeId) { try { await audioStore('readwrite', (s) => s.delete(takeId)); } catch (_) {} }

  // Una toma borrada puede seguir en la versión guardada de la canción (o en una
  // copia). Se anota, y su audio se borra solo cuando ninguna canción la usa.
  const TRASH_KEY = 'studio936_pistas_borradas_v1';
  function readTrash() { try { return JSON.parse(localStorage.getItem(TRASH_KEY) || '[]') || []; } catch (_) { return []; } }
  function writeTrash(list) { try { localStorage.setItem(TRASH_KEY, JSON.stringify(list)); } catch (_) {} }
  const takeIdsIn = (takes) => Object.values(takes || {}).flat().flatMap((t) => !t ? [] : [t.id, ...(t.audio ? [t.audio] : []), ...(t.original ? [t.original.id] : [])]);
  const readCapas = () => { try { return JSON.parse(localStorage.getItem('s936_capas_v1')); } catch (_) { return null; } };
  function emptyTrash(projects) {
    const used = new Set(takeIdsIn(readMetaStore()));
    undoStack.forEach(u => takeIdsIn(u.before.takes).forEach(id => used.add(id)));   // «Deshacer» todavía puede traerlas
    if (_clipClipboard) used.add(_clipClipboard.take.id);
    projects.forEach((p) => takeIdsIn(p && p.canales && p.canales.takes).forEach((id) => used.add(id)));
    [readCapas(), ...projects.map((p) => p && p.capas)].forEach((l) => Array.isArray(l) && l.forEach((c) => used.add(c.id))); // las capas de la entrada (js/capas.js)
    try { Object.values(JSON.parse(localStorage.getItem('s936_estudio_tomas')) || {}).flat().forEach((id) => used.add(id)); } catch (_) {} // las copias del Estudio se rehacen con ellas
    const user = getCurrentUser();
    writeTrash(readTrash().filter((t) => {
      if (used.has(t.id) || (t.cloudTrackId && !user)) return true;
      deleteLocalAudio(t.id); window.Studio936Respaldo?.gone('canal', t.id, true);
      if (t.cloudTrackId) fetch(S936_API_BASE + '/api/tracks/' + encodeURIComponent(t.cloudTrackId), { method: 'DELETE', credentials: 'include' }).catch(() => {});
      return false;
    }));
  }

  // Al guardar la canción: sube las tomas que faltan y anota en ella dónde quedaron.
  const _uploading = {};
  async function uploadPendingTakes(compositionId, project) {
    const result = { changed: false, uploaded: 0, local: 0, lost: 0 };
    const takes = (project && project.canales && project.canales.takes) || {};
    const sent = {};
    for (const key of Object.keys(takes)) for (const take of takes[key]) {
      await upload(key, take, (t, patch) => Object.assign(t, patch), take);
      if (!take.original) continue;
      const known = sent[take.original.id];
      if (known) Object.assign(take.original, known);
      else await upload(key, take, (t, patch) => { sent[take.original.id] = patch; if (t.original) Object.assign(t.original, patch); }, originalAsTake(take));
      if (known) result.changed = true;
    }
    async function upload(key, take, apply, audio) {
      if (audio.savedToCloud && audio.cloudFileUrl) return;
      if (audio.audio) { result.shared = (result.shared || 0) + 1; return; } // el canal de un karaoke sube aparte, con «Mi nube» (js/respaldo.js)
      let done = _uploading[audio.id] ? await _uploading[audio.id] : null;
      if (!done || !done.ok) {
        const url = await ensureTakePlayable(audio), blob = url ? await fetch(url).then((r) => r.blob()).catch(() => null) : null;
        if (!blob) { result.lost++; return; }
        done = await startUpload(audio.id, key, audio.instrument, audio.label, blob, audio.durationSec, compositionId);
      }
      if (!done.ok) { result.local++; return; }
      const patch = { savedToCloud: true, cloudTrackId: done.cloudTrackId, cloudFileUrl: done.cloudFileUrl, ...(done.exact ? { exact: true } : {}) };
      apply(take, patch);
      const live = readMetaStore(); let touched = false;
      Object.values(live).flat().forEach((t) => { if (t.id === audio.id || (t.original && t.original.id === audio.id)) { t.id === audio.id ? Object.assign(t, patch) : Object.assign(t.original, patch); touched = true; } });
      if (touched) writeMetaStore(live);
      result.changed = true; result.uploaded++;
    }
    return result;
  }
  function startUpload(takeId, ...args) {
    const job = tryUploadTrackToCloud(...args);
    _uploading[takeId] = job;
    return job;
  }

  async function tryUploadTrackToCloud(sectionKey, instrumentId, label, blob, durationSec, forCompositionId) {
    const compositionId = forCompositionId || getCurrentCompositionId();
    const user = getCurrentUser();
    if (!user) return { ok: false, reason: 'no-session' };
    if (!compositionId) return { ok: false, reason: 'no-composition' };
    try {
      let exact = false; if (blob.size > 24e6) { const G = window.Studio936Grabar, same = await G.exact(blob).catch((e) => { console.warn('[Pistas] FLAC', e); return null; }); if (same && same.size <= 24.5e6) { blob = same; exact = true; } else blob = await G.light(blob).catch(() => blob); }
      const params = new URLSearchParams({ compositionId, section: sectionKey, instrument: kindOf(instrumentId), label: label || '', durationSec: String(durationSec || 0) });
      const resp = await fetch(S936_API_BASE + '/api/tracks?' + params.toString(), {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': blob.type || 'audio/webm' }, body: blob
      });
      if (!resp.ok) return { ok: false, reason: 'http-' + resp.status };
      const data = await resp.json();
      return { ok: true, cloudTrackId: data.id, cloudFileUrl: data.fileUrl, exact };
    } catch (e) { return { ok: false, reason: 'network' }; }
  }
  async function tryFetchBlobFromCloud(take) {
    if (!take.cloudFileUrl) return null;
    try {
      const resp = await fetch(S936_API_BASE + take.cloudFileUrl, { credentials: 'include' });
      if (!resp.ok) return null;
      return await resp.blob();
    } catch (_) { return null; }
  }
  function updateTakeMeta(sectionKey, takeId, patch) {
    const store = readMetaStore();
    const list = store[sectionKey] || [];
    const take = list.find(t => t.id === takeId);
    if (!take) return;
    Object.assign(take, patch);
    writeMetaStore(store);
  }

  // El micrófono se abre para la toma y se suelta al terminar: abierto, muchos equipos (y los audífonos Bluetooth)
  // pasan TODO su sonido a calidad de llamada. Sin cancelación de eco, por lo mismo y para no dañar la voz ni el instrumento.
  const MIC = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
  let micAsked = null;
  function releaseMic() { mediaStream?.getTracks().forEach((t) => t.stop()); mediaStream = null; }
  function ensureMic() { return micAsked = micAsked || openMic().finally(() => { micAsked = null; }); }
  async function openMic() {
    if (mediaStream?.active) return mediaStream;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('⚠️ Este navegador no permite grabar audio.'); return null; }
    try {
      const way = window.Studio936Entrada, info = laneInfo(currentInstrument);
      mediaStream = way ? await way.open({ title: isVoice(currentInstrument) ? '¿Por dónde entra tu voz?' : '¿Por dónde entra «' + info.label + '»?', mute: { get: () => muteBackingWhileRec, set: (v) => { muteBackingWhileRec = v; } } }) : await navigator.mediaDevices.getUserMedia({ audio: MIC });
      if (way && mediaStream) toast('Grabando por: ' + way.name(mediaStream));
      return mediaStream;
    } catch (e) { toast('⚠️ No se pudo acceder al micrófono/entrada de audio.'); return null; }
  }

  // Owner: "la grabación no se ve en el canal, sino hasta cuando uno
  // termina -- tiene que irse viendo ahí" -- analiza el stream del mic
  // EN VIVO (AnalyserNode, sin conectar a los parlantes -- solo mide,
  // no se escucha a sí mismo) y dibuja una forma de onda real que va
  // creciendo hacia la derecha, frame a frame (rAF), en vez de solo un
  // contador de segundos en texto. El canvas se crea con un ancho de
  // reserva grande desde el inicio (nunca se cambia canvas.width
  // durante la grabación, eso borraría lo ya dibujado) -- el track
  // (overflow:hidden) recorta a lo que ya "pasó" el reloj, igual que la
  // barra de progreso de siempre.
  // Owner: "reanudar grabación no inicia con otra entidad en el mismo
  // canal" -- la grabación EN VIVO ya no crece encima de todo el
  // carril: vive en su PROPIA entidad (clipBox), ubicada en su
  // posición real (recordStartSongSec - inicio de la sección), igual
  // que las tomas ya guardadas. Así una segunda grabación en el mismo
  // canal aparece como su propia franja, al lado de la anterior, en
  // vez de taparla o pisarla.
  const liveLanes = () => (tape ? (tape.plan || [tape]).map(x => x.lane) : []);
  function liveTrack(lane) {
    const all = [...document.querySelectorAll('.s936tr-lanerow')].filter(r => r.dataset.instrument === lane).flatMap(r => [...r.querySelectorAll('.s936tr-lanetrack')]);
    return all.find(t => { const i = trackInfo(t); return i.max > 0 && recordStartSongSec >= i.start - 0.05 && recordStartSongSec < i.start + i.max / i.px - 0.05; }) || all[0] || null;
  }
  function ensureLiveClipBox(track) {
    let box = track.querySelector('.s936tr-clipbox.is-recording-live');
    if (box) return box;
    if (track.classList.contains('is-empty')) { track.textContent = ''; track.classList.remove('is-empty'); }
    box = document.createElement('div');
    box.className = 's936tr-clipbox is-recording-live';
    const instrumentId = (track.dataset.laneKey || '').split('::')[1] || 'otro';
    box.style.backgroundColor = LANE_COLORS[kindOf(instrumentId)] || LANE_COLORS.otro;
    const secondsPerBar = Number(track.dataset.secondsPerBar) || 0;
    const sectionStartSec = Number(track.dataset.sectionStartSec) || 0;
    const pxPerSec = secondsPerBar > 0 ? (320 / secondsPerBar) : 32;
    const leftPx = Math.max(0, Math.round((recordStartSongSec - sectionStartSec) * pxPerSec));
    box.style.left = leftPx + 'px';
    box.style.width = '24px';
    track.appendChild(box);
    return box;
  }
  function startLiveWaveform(stream) {
    try {
      if (_liveWaveformAnalyser) { try { _liveWaveformAnalyser.disconnect(); } catch (_) {} _liveWaveformAnalyser = null; }
      const ctx = getMainAudioCtx() || new (window.AudioContext || window.webkitAudioContext)();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      // Con una entrada para cada canal, cada onda sale de la suya.
      const plan = tape?.plan, parts = plan ? ctx.createChannelSplitter(2) : null; if (plan) source.connect(parts);
      const views = (plan || [tape]).map(({ lane, side }, i) => { const ear = i ? ctx.createAnalyser() : analyser; ear.fftSize = 1024; if (plan) parts.connect(ear, side); else source.connect(ear); return liveView(lane, ear); });
      _liveWaveformAnalyser = { disconnect() { try { source.disconnect(); parts?.disconnect(); } catch (_) {} } };
      const frame = () => { _liveWaveformRAF = requestAnimationFrame(frame); views.forEach(v => v()); }; frame();
    } catch (_) {}
  }
  function liveView(lane, analyser) {
      const dataArray = new Uint8Array(analyser.fftSize);
      const dpr = window.devicePixelRatio || 1;
      let canvas = null, g = null, drawX = 0;
      function ensureCanvas(box) {
        if (canvas && box.contains(canvas)) return;
        box.querySelectorAll('.s936tr-clip-wave,.s936tr-live-wave').forEach(c => c.remove());
        canvas = document.createElement('canvas');
        canvas.className = 's936tr-live-wave';
        const track = box.closest('.s936tr-lanetrack');
        const maxWidthPx = Number(track && track.dataset.maxWidthPx) || 3200;
        canvas.width = Math.max(1, Math.round(maxWidthPx * dpr));
        canvas.height = Math.max(1, Math.round(54 * dpr));
        canvas.style.width = maxWidthPx + 'px';
        canvas.style.height = '100%';
        box.appendChild(canvas);
        g = canvas.getContext('2d');
        g.scale(dpr, dpr);
        drawX = 0;
      }
      return () => {
        const track = liveTrack(lane);
        if (!track) return;
        const box = ensureLiveClipBox(track);
        ensureCanvas(box);
        analyser.getByteTimeDomainData(dataArray);
        let min = 255, max = 0;
        for (let i = 0; i < dataArray.length; i++) { const v = dataArray[i]; if (v < min) min = v; if (v > max) max = v; }
        const h = 54;
        const yMin = (min / 255) * h, yMax = (max / 255) * h;
        g.fillStyle = 'rgba(255,255,255,.88)';
        g.fillRect(drawX, Math.min(yMin, yMax), 1.6, Math.max(1, Math.abs(yMax - yMin)));
        drawX += 1.6;
      };
  }
  function stopLiveWaveform() {
    if (_liveWaveformRAF) { try { cancelAnimationFrame(_liveWaveformRAF); } catch (_) {} _liveWaveformRAF = null; }
    if (_liveWaveformAnalyser) { try { _liveWaveformAnalyser.disconnect(); } catch (_) {} _liveWaveformAnalyser = null; }
  }

  function stopRecordTimer() { if (recordTimerHandle) { clearInterval(recordTimerHandle); recordTimerHandle = null; } }
  function startRecordTimer() {
    stopRecordTimer();
    recordSeconds = 0;
    recordTimerHandle = setInterval(() => {
      recordSeconds += 1;
      const timerEl = panelEl && panelEl.querySelector('.s936tr-timer');
      if (timerEl) timerEl.textContent = fmtTime(recordSeconds);
      try {
        for (const lane of liveLanes()) {
          const track = liveTrack(lane); if (!track) continue;
          const secondsPerBar = Number(track.dataset.secondsPerBar) || 0;
          const box = ensureLiveClipBox(track);
          let liveLabel = box.querySelector('.s936tr-live-timerlabel');
          if (!liveLabel) { liveLabel = document.createElement('span'); liveLabel.className = 's936tr-live-timerlabel'; box.appendChild(liveLabel); }
          liveLabel.textContent = fmtTime(recordSeconds);
          if (secondsPerBar > 0) {
            // Owner: "se abre como las aguas del mar, se despega la
            // línea... queda en la línea de las lyrics" -- esta barra EN
            // VIVO crecía sin freno (nada la topaba en el ancho real de
            // la sección) -- al cruzar de sección seguía estirándose por
            // pixeles y se desbordaba sobre el bloque de la sección
            // siguiente. Se topa acá al espacio real que queda DESDE la
            // posición donde empezó esta grabación hasta el final de la
            // sección (sectionMaxWidthPx menos el offset de esta
            // entidad) -- la barra en vivo ya no se desborda; al soltar
            // REC, el corte real por sección (saveTape)
            // sí sigue grabando y empalmando bien más allá de este
            // límite visual, esto es solo la vista MIENTRAS se graba.
            const maxWidthPx = Number(track.dataset.maxWidthPx) || 0;
            const leftPx = Number(box.style.left.replace('px', '')) || 0;
            let px = Math.max(24, Math.round((recordSeconds / secondsPerBar) * 320));
            if (maxWidthPx > 0) px = Math.min(px, Math.max(24, maxWidthPx - leftPx));
            box.style.width = px + 'px';
          }
        }
      } catch (_) {}
    }, 1000);
  }

  function muteBackingChannels() {
    const bridge = window.Studio936AppBridge;
    if (!bridge || !muteBackingWhileRec) { mutedChannelsBeforeRec = null; return; }
    try {
      const mix = bridge.getChannelMix?.() || {};
      mutedChannelsBeforeRec = {};
      BACKING_CHANNELS.forEach(key => {
        mutedChannelsBeforeRec[key] = !!(mix[key] && mix[key].mute);
        bridge.setChannelMute?.(key, true);
      });
    } catch (_) { mutedChannelsBeforeRec = null; }
  }
  function restoreBackingChannels() {
    const bridge = window.Studio936AppBridge;
    if (!bridge || !mutedChannelsBeforeRec) return;
    try {
      BACKING_CHANNELS.forEach(key => { bridge.setChannelMute?.(key, !!mutedChannelsBeforeRec[key]); });
    } catch (_) {}
    mutedChannelsBeforeRec = null;
  }

  // Dónde va la canción en el reloj de audio: el segundo `song` suena en el instante `ctx`. null si no está sonando nada.
  function songClock() {
    const ctx = getPlaybackAudioCtx(), run = playRun, mark = run && markOf(run.spans[0].key); if (!ctx) return null;
    if (mark) { const at = Math.max(ctx.currentTime, run.t0); return { ctx: at, song: mark.at - run.spans[0].at + at - run.t0 }; }
    const sec = _mainPlaying ? chartApi().getCurrentPendulumSongSec?.() : null; return sec >= 0 && sec != null ? { ctx: ctx.currentTime, song: sec } : null;
  }
  let _mainPlaying = false; window.addEventListener('studio936:main-transport-state', (e) => { _mainPlaying = !!e.detail?.active; });

  // Cambió un canal. Con la canción sonando solo se redibujan los carriles, para no cortarla; lo demás se pone al día cuando pare.
  let _owed = null;
  function announce(detail) {
    document.querySelectorAll('.is-recording-live').forEach(b => { if (!tape) b.remove(); });
    if ((playRun || _mainPlaying) && document.querySelector('.s936tr-lanetrack[data-lane-key$="::' + detail.instrument + '"]')) { _owed = detail; refreshTracks(); return; }
    try { window.dispatchEvent(new CustomEvent('studio936:take-saved', { detail })); } catch (_) {}
  }
  window.addEventListener('studio936:chart-practice-stop', () => { if (_owed) setTimeout(() => { if (!_owed || playRun || _mainPlaying || tape) return; const d = _owed; _owed = null; announce(d); }, 0); });

  async function startRecording() {
    if (tape || opening || keeping) return;
    if (!getCurrentSectionKey()) { toast('⚠️ Primero agrega una parte a la canción (Verso, Coro…), para saber dónde queda lo que grabes.'); return; }
    opening = true; const lane = currentInstrument, ctx = getMainAudioCtx(); let rec = null, stream = null;
    // El canal tiene que estar a la vista para que la onda se vaya viendo. Se alista antes de grabar: si es nuevo, la pantalla se redibuja y la canción vuelve al comienzo del compás.
    let plan = null; try {
      stream = await ensureMic(); if (stream) {
        plan = window.Studio936Entrada?.plan?.(stream, lane) || null;
        const here = getCurrentSectionKey(), fresh = (plan ? plan.map(x => x.lane) : [lane]).filter(l => !listReservedInstruments(here).includes(l));
        if (fresh.length) { fresh.forEach(l => reserveInstrumentLane(here, l)); announce({ sectionKey: here, instrument: fresh[0], reserved: true }); await new Promise((ok) => setTimeout(ok, 60)); }
        rec = await window.Studio936Grabar.start(ctx, stream);
      }
    } catch (e) { console.error('[Track Recorder] no se pudo grabar', e); toast('⚠️ No se pudo empezar a grabar. Prueba otra vez.'); releaseMic(); }
    opening = false; if (!rec) return;
    // marks: en qué instante estaba sonando qué segundo de la canción. Uno al comenzar, si ya venía sonando, y otro cada vez que arranca o repite (ver placeTape).
    if (plan?.length > 1) toast('Grabando ' + plan.map(x => '«' + infoOf(x.lane).label + '»').join(' y ') + ', cada una en su canal.');
    tape = { rec, lane, plan, late: window.Studio936Grabar.late(ctx, stream), marks: [songClock()].filter(Boolean) };
    const mine = tape; stream.getAudioTracks()[0]?.addEventListener('ended', () => { if (tape === mine) { toast('Se desconectó la entrada. Guardo lo que alcanzaste a grabar.'); window.Studio936RecordHub ? window.Studio936RecordHub.toggleFromButton() : stopAndSaveTake(); } });
    recordAnchorCtxTime = ctx.currentTime;
    muteBackingChannels();
    // Owner: "si quiero grabar a continuación, posiciono el péndulo y
    // no graba a partir de ahí" -- causa real: esto SIEMPRE usaba el
    // inicio fijo de la sección del selector de arriba, ignorando por
    // completo a dónde se había arrastrado el péndulo a mano (o hasta
    // dónde había avanzado solo, si venía sonando). Se prefiere la
    // posición REAL del péndulo (getCurrentPendulumSongSec, viva,
    // actualizada tanto al arrastrarlo como durante el play) -- así
    // "grabar a continuación" arranca de verdad donde lo dejaste. Si
    // la grabación sigue más allá del final de esa sección, esta ancla
    // es la que permite partirla en pedazos exactos por sección al
    // guardar (ver saveTape()).
    if (tape.marks[0]) recordStartSongSec = tape.marks[0].song; else try {
      const chart = window.Studio936SuiteProChart;
      const pendulumSec = chart?.getCurrentPendulumSongSec?.();
      if (typeof pendulumSec === 'number' && pendulumSec >= 0) {
        recordStartSongSec = pendulumSec;
      } else {
        const bridge = window.Studio936AppBridge;
        const sectionKey = getCurrentSectionKey();
        const idx = bridge?.getCurrentSongSectionIndex?.();
        recordStartSongSec = bridge?.getSongPositionSeconds?.(sectionKey, idx) ?? 0;
      }
    } catch (_) { recordStartSongSec = 0; }
    // Owner: "se volvió loca, se montó al chart y salió por otro canal
    // de lyric" -- causa real encontrada: esta función SIEMPRE llamaba
    // a startChartSectionPractice(), que por dentro para lo que sea que
    // ya estuviera sonando (incluida la Vista Continua siguiendo al
    // péndulo) y arranca un motor VIEJO y APARTE (consola de práctica
    // por pasos, Cambio 27/28) limitado a UNA sola sección, en loop,
    // desde su primer paso -- sin ninguna relación con dónde estaba
    // realmente el péndulo. Por eso, apenas se apretaba Grabar, la vista
    // "saltaba" sola a otra sección y se quedaba dando vueltas ahí (el
    // mismo síntoma de "Loop" reportado al principio, pero ahora
    // disparado por Grabar en vez de por Reproducir). El audio grabado
    // en sí nunca estuvo mal (usa recordStartSongSec, ya capturado
    // arriba) -- lo que estaba mal era este efecto secundario que
    // secuestraba la reproducción/resaltado en pantalla. Se quita: si
    // ya había algo sonando, ahora sigue sonando sin interrupción; si no
    // había nada sonando, grabar simplemente no arranca nada por su
    // cuenta (el usuario controla el Play aparte).
    tape.care = window.Studio936Rescate?.watch(rec, tape, recordStartSongSec, ctx.sampleRate) || null; // queda en el disco mientras entra
    startRecordTimer();
    startLiveWaveform(stream);
    renderPanelBody();
  }

  // Para y entrega la grabación completa: { t0, rate, chans, frames, dur, peak, pcm, lane, marks, late }.
  // Solo para el micrófono: si la canción venía sonando, sigue (así se graba un pedazo tras otro).
  async function stopRecording() {
    const run = tape; if (!run) return null; tape = null;
    stopRecordTimer(); stopLiveWaveform(); restoreBackingChannels();
    try { return { ...run, ...await run.rec.end(run.plan ? run.plan.length > 1 ? 'dos' : run.plan[0].side : undefined) }; } finally { releaseMic(); }
  }

  async function stopAndSaveTake() {
    if (!tape || keeping) return false; keeping = true; let care = tape.care;
    try {
      const got = await stopRecording(); recordSeconds = 0;
      if (!got || got.dur < .1) { toast('⚠️ La grabación quedó muy corta: no se guardó nada.'); await got?.care?.done(); return false; }
      care = got.care; await saveTapes(got); await care?.done(); return true;
    } catch (e) { console.error('[Track Recorder] no se pudo guardar', e); await care?.leave(); toast(care ? '⚠️ No pude poner la toma en su canal, pero quedó a salvo. Cierra el estudio y ábrelo otra vez: la recupero.' : '⚠️ Error al guardar la toma: ' + (e?.message || e)); return false; }
    finally { keeping = false; renderPanelBody(); }
  }

  async function handleRecClick() {
    if (tape) { await stopAndSaveTake(); } else { await startRecording(); }
  }

  // Owner: "un canal se graba donde se necesite... si pasa de sección a
  // sección debe empalmar" -- guarda UN pedazo (de una posible serie,
  // si la grabación cruzó varias secciones) como una toma normal,
  // reutilizando EXACTAMENTE el mismo camino de siempre (disco, nube,
  // metadata, evento) -- así cada pedazo funciona con todo lo que ya
  // existe (reproducción, tijera/editor, descarga) sin cambiar nada más.
  async function saveOneSegmentTake(sectionKey, blob, startSec, durationSec, extraLabel, groupId, groupIndex, groupTotal, opts) {
    const instrument = (opts && opts.instrument) || currentInstrument, instrumentInfo = infoOf(instrument);
    const mark = markOf(sectionKey), bar = opts && opts.bar != null ? opts.bar : mark && startSec != null ? Math.max(0, (startSec - mark.at) / barSec()) : undefined;
    const id = uid();
    const ext = (blob.type || '').includes('webm') ? 'webm' : ((blob.type || '').includes('wav') ? 'wav' : 'audio');
    const fileName = `pista-${sectionKey}-${instrument}-${id}.${ext}`;
    const savedToDisk = await tryWriteBlobToConfiguredFolder(fileName, blob);
    const take = {
      id, section: sectionKey, startSec, bar,
      instrument,
      instrumentLabel: instrumentInfo.label,
      label: instrumentInfo.label + ' · ' + fmtTime(durationSec) + (extraLabel ? ' · ' + extraLabel : ''),
      fileName: savedToDisk ? fileName : null,
      savedToDisk: !!savedToDisk, savedToCloud: false,
      cloudTrackId: null, cloudFileUrl: null,
      createdAt: Date.now(), durationSec,
      anchorAudioCtxTime: recordAnchorCtxTime,
      // Owner: pedazos de UNA misma grabación que cruzó de sección --
      // se guardan enlazados (mismo groupId, con su posición dentro del
      // grupo) para que a futuro se puedan identificar/tratar como una
      // sola toma continua (ej. al arrastrar o al mostrar "empalma con
      // la siguiente sección").
      groupId: groupId || id,
      groupIndex: groupIndex || 0,
      groupTotal: groupTotal || 1
    };
    if (opts && opts.groupAt != null) take.groupAt = opts.groupAt; // en qué segundo de la grabación completa empieza este pedazo: al tocar se pegan sin corte
    if (opts && opts.clips) take.clips = opts.clips;
    if (opts && opts.original) take.original = opts.original;
    if (opts && opts.drums) take.drums = opts.drums;
    if (opts && opts.tune) take.tune = opts.tune;
    saveTakeMeta(sectionKey, take);
    objectUrlsById[id] = URL.createObjectURL(blob);
    const savedLocal = await saveLocalAudio(id, blob);
    if (savedLocal) updateTakeMeta(sectionKey, id, { savedLocal: true });
    if (opts && opts.onSaved) opts.onSaved(take);
    else try { window.dispatchEvent(new CustomEvent('studio936:take-saved', { detail: { sectionKey, instrument } })); } catch (_) {}
    if (opts && opts.later) return take;
    const sent = startUpload(id, sectionKey, take.instrument, take.label, blob, durationSec).then((cloudResult) => {
      if (cloudResult.ok) updateTakeMeta(sectionKey, id, { savedToCloud: true, cloudTrackId: cloudResult.cloudTrackId, cloudFileUrl: cloudResult.cloudFileUrl, ...(cloudResult.exact ? { exact: true } : {}) });
    });
    if (opts && opts.calm) { take.kept = savedLocal || !!savedToDisk; return take; } // la subida sigue sola: no hay que esperarla para seguir grabando
    await sent; return take;
  }

  // Cántalo entrega aquí un audio ya tocado por el instrumento. Entra por el mismo camino que una
  // grabación (disco, nube, onda, tijera). replaceId: la toma anterior de Cántalo que se actualiza.
  // bar: en qué compás empieza; al actualizar sin bar conserva el lugar y los cortes que ya tenía.
  async function addRenderedTake(sectionKey, instrumentId, buffer, startSec, name, replaceId, bar, original, tune) {
    const info = INSTRUMENTS.some(i => i.id === kindOf(instrumentId)) && infoOf(instrumentId);
    if (!info || !sectionKey || isRecordingActiveNow()) throw new Error('Canal no disponible');
    currentInstrument = instrumentId; recordAnchorCtxTime = null;
    const before = tracksState(), old = replaceId && listTakesForSection(sectionKey).find(t => t.id === replaceId);
    if (old && bar == null) bar = old.bar;
    let kept = null; try { kept = original && await keepOriginal(original); } catch (e) { console.warn('[Pistas] no se guardó el original', e); }
    if (kept && old && old.original && old.original.id === kept.id) kept = old.original;
    const take = await saveOneSegmentTake(sectionKey, audioBufferToWavBlob(buffer), startSec || 0, buffer.duration, 'Cántalo: ' + name, null, 0, 1, { instrument: instrumentId, bar, original: kept || (old && old.original) || undefined, tune: (kept && tune) || undefined, onSaved: (t) => {
      const store = readMetaStore(), list = store[sectionKey], mine = list.find(k => k.id === t.id);
      if (old) {
        if (old.clips && bar === old.bar) { const cuts = old.clips.length > 1; mine.clips = old.clips.map(c => ({ ...c, endSec: cuts ? Math.min(c.endSec, buffer.duration) : buffer.duration })).filter(c => c.endSec > c.startSec + 0.05); }
        store[sectionKey] = list.filter(k => k.id !== old.id); trashTake(old);
      }
      writeMetaStore(store); pushUndo(before);
      try { window.dispatchEvent(new CustomEvent('studio936:take-saved', { detail: { sectionKey, instrument: instrumentId } })); } catch (_) {}
    } });
    const saved = listTakesForSection(sectionKey).find(t => t.id === take.id) || take;
    return { id: take.id, label: info.label, kept: !!(saved.savedLocal || saved.savedToDisk || saved.savedToCloud), original: !!saved.original };
  }

  // Owner: "la grabación puede cruzar de una sección a la siguiente sin parar... debe empalmar" -- se corta
  // en la muestra exacta de cada límite y se guarda una toma por parte (groupAt dice cómo se vuelven a pegar).
  // Lo que se oyó antes de darle ▶ no se bota: queda escondido al comienzo del primer pedazo, y se recupera estirando el borde.
  async function saveTapes(got) {
    // El aparato solo mandó una entrada (repetida en las dos): va al primer canal y no se duplica.
    const all = got.tapes ? got.plan.map((x) => ({ ...got, ...got.tapes[x.side], lane: x.lane })) : [got], heard = all.length > 1 && !got.same ? all.filter((x) => x.peak >= .002) : all.slice(0, 1), use = heard.length ? heard : all.slice(0, 1);
    const ends = []; for (const one of use) ends.push(await saveTape(one)); const no = ends.find((e) => e[0] !== '✅'), quiet = all.filter((x) => !use.includes(x)).map((x) => '«' + infoOf(x.lane).label + '»');
    if (!got.calm) toast(no || (ends.length > 1 ? '✅ ' + use.map((x) => '«' + infoOf(x.lane).label + '»').join(' y ') + ' quedaron guardadas, cada una en su canal.' : ends[0]) + (quiet.length ? ' A ' + quiet[0] + ' no le llegó sonido.' : ''));
  }
  async function saveTape(got) {
    const G = window.Studio936Grabar, spb = barSec(), bounds = (chartApi().getSongSectionBoundaries?.() || []).map(b => ({ key: b.instanceKey || b.section, label: b.label, from: b.startSec, to: b.endSec })), saved = [];
    for (const lap of G.laps(got, recordStartSongSec)) {
      const pieces = G.share(bounds, lap.song, lap.skip, lap.to - lap.from), group = uid();
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i], key = p.key || getCurrentSectionKey() || songMarks()[0]?.key || 'verse1', dur = p.to - p.from, mark = markOf(key), at = mark ? mark.at : 0, zero = p.song - p.skip; // zero: en qué segundo de la canción empieza el audio de este pedazo
        // Si después se volvió a pasar por los mismos compases, suena lo último; lo de antes queda escondido, no se bota.
        const seen = G.minus([p.song, zero + dur], lap.over), whole = !p.skip && seen.length === 1 && seen[0][0] === p.song && seen[0][1] === zero + dur, clip = (x, z, deleted) => ({ id: uid(), startSec: x - zero, endSec: z - zero, deleted, bar: Math.max(0, (x - at) / spb) });
        saved.push(await saveOneSegmentTake(key, G.wav(got, lap.from + p.from, lap.from + p.to), p.song, dur, pieces.length > 1 ? p.label || key : '', group, i, pieces.length, {
          instrument: got.lane, bar: mark ? Math.max(0, (p.song - at) / spb) : undefined, calm: true, groupAt: pieces.length > 1 ? p.from : undefined, onSaved() {},
          clips: whole ? undefined : seen.length ? seen.map(([x, z]) => clip(x, z, false)) : [clip(p.song, zero + dur, true)] }));
        if (!seen.length) saved.hidden = (saved.hidden || 0) + 1;
      }
    }
    // Sin espacio: la copia de mientras se grababa ya no hace falta, y deja lugar para la toma.
    if (got.care && saved.some(t => !t.kept)) { await got.care.done(); for (const t of saved) if (!t.kept) { const b = await fetch(objectUrlsById[t.id]).then((r) => r.blob()).catch(() => null); if (b && await saveLocalAudio(t.id, b)) { t.kept = true; updateTakeMeta(t.section, t.id, { savedLocal: true }); } } }
    if (saved.some(t => !t.kept)) got.lost = true;
    announce({ sectionKey: saved[0].section, instrument: got.lane });
    const name = infoOf(got.lane).label;
    if (saved.some(t => !t.kept)) return ('⚠️ El navegador no tiene espacio: la toma de «' + name + '» suena, pero se pierde al cerrar. Bájala desde la lista de pistas.');
    else if (got.peak < .002) return ('⚠️ No llegó sonido a «' + name + '». Revisa la entrada y el volumen del micrófono.');
    return ('✅ Toma guardada en «' + name + '»' + (saved.hidden ? '. Suena la última vuelta; las anteriores quedaron en la lista de pistas.' : saved.length > 1 ? ', repartida en ' + saved.length + ' partes.' : '.'));
  }

  // Una grabación que quedó a medias porque se cerró el estudio (js/rescate.js). Entra por el mismo camino, en el lugar donde iba.
  async function rescue(got) {
    if (tape || opening || keeping || playRun || _mainPlaying) return false; keeping = true; const before = readMetaStore(); got.calm = true;
    try { recordStartSongSec = got.line || 0; const here = getCurrentSectionKey() || songMarks()[0]?.key; (got.plan?.length > 1 ? got.plan.map(x => x.lane) : [got.lane]).forEach(l => here && !listReservedInstruments(here).includes(l) && reserveInstrumentLane(here, l)); await saveTapes(got); if (got.lost) writeMetaStore(before); return !got.lost; }
    catch (e) { console.warn('[Rescate]', e); writeMetaStore(before); return false; } finally { keeping = false; }
  }

  async function ensureTakePlayable(take) {
    if (objectUrlsById[audioOf(take)]) return objectUrlsById[audioOf(take)];
    let local = await loadLocalAudio(audioOf(take)); const long = (take.durationSec || 0) > 75 && !take.exact && !take.audio;
    // Una toma muy larga que llegó de otro equipo en su copia de 16 bits: si la original completa ya subió, se cambia por ella.
    if (local && long && local.type === 'audio/flac') local = await window.Studio936Respaldo?.file('canal', take.id) || local;
    if (local) return (objectUrlsById[audioOf(take)] = URL.createObjectURL(local));
    if (take.fileName) {
      const file = await tryRestoreBlobFromConfiguredFolder(take.fileName);
      if (file) { const url = URL.createObjectURL(file); objectUrlsById[take.id] = url; return url; }
    }
    if (long) { const blob = await window.Studio936Respaldo?.file('canal', take.id); if (blob) return (objectUrlsById[take.id] = URL.createObjectURL(blob)); }
    if (take.savedToCloud && take.cloudFileUrl) {
      const blob = await tryFetchBlobFromCloud(take);
      if (blob) { saveLocalAudio(take.id, blob); const url = URL.createObjectURL(blob); objectUrlsById[take.id] = url; return url; }
    }
    // El canal de un karaoke o de un audio: está en «Mi nube» (js/respaldo.js).
    // También las capas de la práctica y del Looper, que solo tienen su nombre.
    const far = take.audio || (take.cloudFileUrl ? '' : take.id); if (far) { const blob = await window.Studio936Respaldo?.file('canal', far); if (blob) return (objectUrlsById[far] = URL.createObjectURL(blob)); }
    return null;
  }

  function removeTake(sectionKey, takeId) {
    const takes = listTakesForSection(sectionKey);
    const take = takes.find(t => t.id === takeId);
    deleteTakeMeta(sectionKey, takeId);
    try { window.dispatchEvent(new CustomEvent('studio936:take-saved', { detail: { sectionKey, removed: true } })); } catch (_) {}
    if (objectUrlsById[takeId]) { try { URL.revokeObjectURL(objectUrlsById[takeId]); } catch (_) {} delete objectUrlsById[takeId]; }
    if (take) trashTake(take);
    renderPanelBody();
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function installStyles() {
    if (document.getElementById('s936tr-styles')) return;
    const style = document.createElement('style');
    style.id = 's936tr-styles';
    style.textContent = `
      .s936tr-panel{position:fixed;top:90px;right:24px;width:340px;max-width:92vw;min-width:280px;min-height:200px;max-height:88vh;overflow-y:auto;resize:both;background:linear-gradient(155deg,rgba(14,26,26,.97),rgba(10,18,18,.97));border:1px solid rgba(91,232,201,.28);border-radius:16px;box-shadow:0 18px 48px rgba(0,0,0,.5);z-index:9999;color:#e8f4f2;font-family:inherit;backdrop-filter:blur(10px);}
      .s936tr-head{cursor:move;touch-action:none;display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid rgba(91,232,201,.16);}
      .s936tr-title{font-weight:800;font-size:.92rem;color:#5be8c9;letter-spacing:.3px;}
      .s936tr-close{background:none;border:none;color:#9fd8cc;font-size:1.1rem;cursor:pointer;line-height:1;}
      .s936tr-body{padding:14px 16px;max-height:60vh;overflow-y:auto;}
      .s936tr-section{font-size:.78rem;color:#9fd8cc;margin-bottom:10px;}
      .s936tr-section b{color:#e8f4f2;}
      .s936tr-folder-row{display:flex;flex-direction:column;gap:6px;margin-bottom:12px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.03);}
      .s936tr-folder-ok{font-size:.74rem;color:#5be8c9;}
      .s936tr-folder-warn{font-size:.74rem;color:#ffc98a;}
      .s936tr-folder-btn{align-self:flex-start;background:rgba(91,232,201,.14);border:1px solid rgba(91,232,201,.35);color:#5be8c9;border-radius:7px;padding:5px 10px;font-size:.72rem;cursor:pointer;font-weight:700;}
      .s936tr-select{width:100%;background:rgba(255,255,255,.05);border:1px solid rgba(91,232,201,.25);border-radius:8px;color:#e8f4f2;padding:8px 10px;font-size:.85rem;margin-bottom:12px;}
      .s936tr-mute-row{display:flex;align-items:center;gap:8px;font-size:.74rem;color:#9fd8cc;margin-bottom:12px;cursor:pointer;}
      .s936tr-mute-row input{cursor:pointer;}
      .s936tr-recrow{display:flex;align-items:center;gap:10px;margin-bottom:10px;}
      .s936tr-recbtn{flex:1;padding:10px;border-radius:10px;border:1px solid rgba(255,120,120,.4);background:rgba(255,80,80,.14);color:#ffb3b3;font-weight:700;cursor:pointer;font-size:.85rem;}
      .s936tr-recbtn.live{background:rgba(255,60,60,.35);color:#fff;}
      .s936tr-timer{font-variant-numeric:tabular-nums;font-size:.85rem;color:#9fd8cc;min-width:48px;text-align:right;}
      .s936tr-pending{border:1px dashed rgba(91,232,201,.35);border-radius:10px;padding:10px;margin-bottom:12px;}
      .s936tr-actions{display:flex;gap:8px;}
      .s936tr-btn{flex:1;padding:8px 10px;border-radius:8px;border:1px solid rgba(91,232,201,.3);background:rgba(91,232,201,.12);color:#e8f4f2;font-size:.8rem;cursor:pointer;font-weight:600;}
      .s936tr-btn.secondary{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.15);color:#c9d8d5;}
      .s936tr-list h5{font-size:.75rem;color:#9fd8cc;text-transform:uppercase;letter-spacing:.6px;margin:14px 0 8px;}
      .s936tr-take{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:8px 10px;margin-bottom:8px;}
      .s936tr-take.is-lost{border-color:rgba(255,180,120,.35);background:rgba(255,180,120,.05);}
      .s936tr-take-head{display:flex;justify-content:space-between;align-items:center;font-size:.82rem;margin-bottom:6px;}
      .s936tr-take-del{background:none;border:none;color:#ff9d9d;cursor:pointer;font-size:.75rem;}
      .s936tr-take audio{width:100%;}
      .s936tr-take-actions{margin-top:6px;}
      .s936tr-scissors{margin-top:8px;padding:8px;border:1px solid rgba(0,255,204,.25);border-radius:8px;background:rgba(0,255,204,.03);}
      .s936tr-scissors-canvas{display:block;background:#05070a;border-radius:6px;border:1px solid rgba(255,255,255,.08);}
      .s936tr-scissors-hint{font-size:.6rem;color:#7d8d8a;margin:5px 0;}
      .s936tr-pieces{display:flex;flex-direction:column;gap:4px;}
      .s936tr-piece{display:flex;justify-content:space-between;align-items:center;font-size:.66rem;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;padding:4px 8px;}
      .s936tr-piece.is-deleted{opacity:.5;text-decoration:line-through;}
      .s936tr-piece-btn{background:none;border:1px solid rgba(255,255,255,.15);border-radius:5px;color:#ffb0b0;font-size:.6rem;padding:2px 8px;cursor:pointer;}
      .s936tr-btn.small{padding:5px 8px;font-size:.72rem;flex:none;}
      .s936tr-hint{font-size:.72rem;color:#7fa8a0;margin-top:10px;line-height:1.4;}
      .s936tr-empty{font-size:.78rem;color:#7fa8a0;font-style:italic;}
      .s936tr-lanewrap{padding:2px 0;display:flex;flex-direction:column;gap:5px;}
      /* Cambio 513: CSS viejo de colapso por franja fina, ya no se usa
         — reemplazado por esconder/mostrar todo el bloque de una vez
         (ver heading.onclick en renderSectionLanes). */
      .s936tr-laneheading{font-size:.62rem;color:#7fa8a0;text-transform:uppercase;letter-spacing:.5px;font-weight:700;margin-bottom:1px;}
      .s936tr-lanerow{display:flex;align-items:center;gap:3px;min-height:76px;}
      .s936tr-lanerow.is-selected{background:rgba(0,255,204,.08);border-radius:8px;box-shadow:inset 0 0 0 1px rgba(0,255,204,.35);}
      .s936tr-lanerow-continuation{gap:0}
      .s936tr-lanerow-continuation .s936tr-lanelabel{display:none}
      /* Owner: "la barra de controles de canales se debe quedar inmóvil
         cuando el play camina y la canción pasa por debajo" -- esta
         columna (nombre + 🎧 + volumen + 🔊 + ⋮) vive dentro de la
         misma fila horizontalmente scrolleable que el Chart (Vista
         Continua, ver .s936-ch-cont-headerspacer) -- position:sticky
         la clava al borde izquierdo real del contenedor con scroll, sin
         quitarle su espacio reservado en el flujo. Fondo sólido (ya no
         translúcido) para que los bloques de pista no se transparenten
         por debajo al pasar. Sin ancestro con scroll horizontal (ej. el
         panel flotante "Pistas por sección"), sticky no cambia nada --
         mismo resultado visual de siempre. */
      /* Owner: el panel se perdía después de cierto compás -- sticky solo
         puede quedarse "pegado" dentro de los límites de SU PROPIA fila
         (la fila vive solo en la primera sección, con el ancho de ESA
         sección nada más). Se cambia a position:relative -- el
         desplazamiento real lo pone JS por transform
         (syncStickyHeaderColumn, en suite-pro-chart-...js), que no tiene
         ese límite y funciona en TODO el rango de scroll. */
      .s936tr-lanelabel{display:flex;align-items:center;gap:10px;width:248px;flex-shrink:0;overflow:hidden;background:#121212;border-radius:5px;box-sizing:border-box;min-height:76px;padding:0 10px 0 8px;position:relative;z-index:7;}
      .s936tr-lane-col{display:flex;flex-direction:column;justify-content:center;gap:5px;flex:1;min-width:0;}
      .s936tr-lane-line{display:flex;align-items:center;gap:6px;min-width:0;}
      .s936tr-lanename{flex:1;min-width:0;font-size:.78rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .s936tr-lanebtn-lg:disabled{opacity:.35;cursor:default;}
      /* Cinco botones que llenan el mismo ancho del volumen. En la vista por secciones van en línea, con su tamaño de siempre. */
      :is(.s936tr-lane-col,.s936-lane-col,.s936pg-lane-col) .s936tr-lanebtn-lg,.s936tr-lanemore-wrap{flex:1 1 0;width:auto;min-width:0;} .s936tr-lane-line>.s936tr-lanemore-wrap{display:flex;flex-basis:2px;} .s936tr-lane-line:nth-child(2),.s936-lane-line:nth-child(2),.s936pg-lane-col .s936pg-oido{width:163px;box-sizing:border-box;} .s936tr-lanebtn-lg{box-sizing:border-box;} .s936-ch-sheet-tools .s936-lane-line:nth-child(2){width:auto;} .s936-ch-sheet-tools .s936-lane-col .s936tr-lanebtn-lg{flex:none;width:29px;}
      .s936tr-lanebtn-lg.is-cantalo{color:#7dffe0;border-color:rgba(0,255,204,.45);background:rgba(0,255,204,.12);}
      .s936tr-lanebtn-lg.is-cantalo:hover{background:rgba(0,255,204,.26);}
      .s936-cols-min .s936tr-lanelabel{width:56px;padding:0 4px;} .s936-cols-min .s936tr-lanelabel>*:not(.s936tr-laneicon){display:none!important;} .s936-cols-min .s936tr-laneicon{width:40px;height:40px;font-size:1.15rem;} .s936-cols-min .s936tr-laneadd{width:56px;}
      .s936tr-laneicon{display:flex;align-items:center;justify-content:center;width:58px;height:58px;cursor:default;font-size:1.6rem;flex-shrink:0;border-radius:14px;overflow:hidden;}
      .s936tr-lanebtn-lg{width:29px;height:29px;padding:0;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);border-radius:6px;display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer;color:rgba(255,255,255,.75);font-size:15px;line-height:1;}
      .s936tr-lanebtn-lg.is-solobtn:focus-visible,.s936tr-lanebtn-lg:focus-visible{outline:2px solid #26e8e0;outline-offset:1px;}
      .s936tr-vol{--c:#5be8c9;-webkit-appearance:none;appearance:none;display:block;width:163px;height:14px;margin:0;background:none;cursor:pointer;touch-action:pan-y;}
      .s936tr-vol::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(to right,var(--c) var(--v,80%),rgba(255,255,255,.16) var(--v,80%));}
      .s936tr-vol::-moz-range-track{height:4px;border-radius:2px;background:linear-gradient(to right,var(--c) var(--v,80%),rgba(255,255,255,.16) var(--v,80%));}
      .s936tr-vol::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;margin-top:-4px;border-radius:50%;background:#f2fffb;}
      .s936tr-vol::-moz-range-thumb{width:12px;height:12px;border:0;border-radius:50%;background:#f2fffb;}
      .s936tr-vol:focus-visible{outline:2px solid #00ffcc;outline-offset:1px;border-radius:4px;}
      .s936-ch-sheet-tools .s936tr-vol{display:none;}
      .s936tr-lanebtn-lg:hover{background:rgba(255,255,255,.1);}
      .s936tr-lanebtn-lg.is-active{background:rgba(255,120,120,.22);border-color:rgba(255,120,120,.4);color:#ff9d9d;}
      .s936tr-lanebtn-lg.is-active.is-hushed{background:rgba(255,200,87,.12);border:1px dashed rgba(255,200,87,.55);color:#ffc857;}
      .s936tr-lanebtn-lg.is-active.is-solo{background:rgba(0,255,204,.2);border-color:rgba(0,255,204,.45);color:#7dffe0;}
      .s936tr-lanemenu-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 10px;font-size:.76rem;color:#e8f4f2;}
      .s936tr-lanemenu-row input[type=range]{width:120px;accent-color:#5be8c9;margin:0;}
      .s936tr-lanemore-wrap{position:relative;flex-shrink:0;}
      .s936tr-lanetrack{height:54px;border-radius:4px;cursor:default;flex:1;min-width:0;position:relative;overflow:hidden;}
      .s936tr-lanetrack.is-last{overflow:visible;}
      .s936tr-clipbox{position:absolute;top:0;height:100%;border-radius:5px;overflow:hidden;box-sizing:border-box;display:flex;align-items:center;justify-content:center;cursor:grab;touch-action:none;user-select:none;font-size:.68rem;color:#fff;}
      .s936tr-clipbox.is-picked{opacity:1 !important;box-shadow:inset 0 0 0 2px #fff;}
      .s936tr-clipbox.is-moving{opacity:.25 !important;}
      .s936tr-clipbox.is-ghost{position:fixed;z-index:99998;pointer-events:none;box-shadow:0 0 0 2px #fff,0 10px 26px rgba(0,0,0,.6);}
      .s936tr-clipbox.is-ghost.is-copy{box-shadow:0 0 0 2px #00ffcc,0 10px 26px rgba(0,0,0,.6);}
      .s936tr-clipbox.no-audio{background-image:repeating-linear-gradient(135deg,transparent 0 7px,rgba(0,0,0,.28) 7px 14px);}
      .s936tr-clip-wave{position:absolute;top:0;left:0;height:100%;pointer-events:none;}
      .s936tr-trimhandle{position:absolute;top:0;bottom:0;width:9px;cursor:ew-resize;background:rgba(255,255,255,.16);z-index:5;touch-action:none;}
      .s936tr-trimhandle:hover,.s936tr-trimhandle.is-dragging{background:rgba(255,255,255,.4);}
      .s936tr-trimhandle.left{left:0;border-radius:4px 0 0 4px;}
      .s936tr-trimhandle.right{right:0;border-radius:0 4px 4px 0;}
      .s936tr-trimhandle::after{content:'';position:absolute;top:50%;left:50%;width:2px;height:18px;background:rgba(0,0,0,.55);transform:translate(-50%,-50%);border-radius:1px;}
      .s936tr-clipmenu{position:fixed;background:#0d1a1a;border:1px solid rgba(91,232,201,.3);border-radius:9px;padding:6px;z-index:99999;box-shadow:0 10px 28px rgba(0,0,0,.55);min-width:172px;display:flex;flex-direction:column;gap:1px;}
      .s936tr-clipmenubtn{display:flex;justify-content:space-between;gap:18px;padding:7px 10px;border-radius:6px;border:none;background:none;color:#e8f4f2;font-size:.76rem;cursor:pointer;text-align:left;}
      .s936tr-clipmenu-key{color:#8b9a97;font-size:.68rem;}
      .s936tr-clipmenubtn:hover{background:rgba(91,232,201,.14);}
      .s936tr-clipmenubtn.danger{color:#ff9d9d;}
      .s936tr-clipmenubtn:disabled{color:#556360;cursor:not-allowed;}
      .s936tr-clipmenu-sep{height:1px;background:rgba(255,255,255,.08);margin:4px 3px;}
      .s936tr-lanetrack.is-empty{width:120px;flex-shrink:0;background:transparent !important;border:1px dashed rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;font-size:.68rem;color:#8b9a97;opacity:1 !important;}
      .s936tr-clipbox.is-recording-live{transition:width .15s linear;}
      .s936tr-live-wave{position:absolute;top:0;left:0;height:100%;pointer-events:none;}
      .s936tr-live-timerlabel{position:absolute;right:6px;bottom:4px;font-size:.62rem;font-weight:700;color:rgba(255,255,255,.92);text-shadow:0 1px 2px rgba(0,0,0,.6);z-index:6;pointer-events:none;white-space:nowrap;}
      .s936tr-laneadd{display:flex;align-items:flex-start;gap:6px;width:248px;box-sizing:border-box;margin-top:2px;}
      .s936tr-laneaddbtn{flex:none;width:36px;height:36px;margin-left:10px;padding:0;border-radius:50%;border:1px solid rgba(91,232,201,.35);background:rgba(91,232,201,.1);color:#5be8c9;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:20px;line-height:1;}
      .s936tr-lanepicker{display:none;flex:1;background:#0d1a1a;border:1px solid rgba(91,232,201,.3);border-radius:8px;padding:3px;gap:2px;z-index:20;flex-wrap:wrap;box-sizing:border-box;min-width:0;box-shadow:0 8px 24px rgba(0,0,0,.5);}
      .s936tr-lanepicker .s936tr-addplayer{width:100%;height:34px;margin-bottom:3px;padding:0 8px;background:#26e8e0;color:#04211f;font:700 13px/1 Inter,system-ui,sans-serif;border-radius:7px}.s936tr-lanepicker .s936tr-addplayer:hover{background:#74f5ef}.s936tr-addlabel{display:flex;width:100%;padding:3px 4px;color:#a9bcb8;font:500 12px/1 Inter,system-ui,sans-serif}
      .s936tr-lanetrack.is-player{background:none!important}
      .s936tr-player{position:absolute;inset:0;display:flex;align-items:flex-start;width:100%;margin:0;padding:0;border:0;border-radius:6px;background:rgba(38,184,176,.34);box-shadow:inset 0 0 0 1px rgba(38,232,224,.5);overflow:hidden;cursor:pointer}.s936tr-player:hover{background:rgba(38,184,176,.48)}.s936tr-player:focus-visible{outline:2px solid #26e8e0;outline-offset:-2px}
      .s936tr-player.is-acordes{--r:38,232,224}.s936tr-player.is-melodia{--r:255,198,92}.s936tr-player.is-segunda{--r:183,155,255}.s936tr-player.is-mias{--r:255,143,122}.s936tr-player:not(.is-quiet){background:rgba(var(--r),.2);box-shadow:inset 0 0 0 1px rgba(var(--r),.5)}.s936tr-player:not(.is-quiet):hover{background:rgba(var(--r),.3)}
      .s936tr-player b{position:relative;z-index:1;padding:5px 9px;color:#eafffc;font:650 12px/1 Inter,system-ui,sans-serif;white-space:nowrap}.s936tr-player canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
      .s936tr-player.is-quiet{background:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}.s936tr-player.is-quiet b{color:#8b9a97;font-weight:500}.s936tr-player.is-quiet:hover{background:rgba(255,255,255,.06)}
      .s936tr-lanepicker button{width:24px;height:24px;padding:0;border:none;background:none;border-radius:5px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:13px;}
    `;
    document.head.appendChild(style);
  }

  function renderPanelBody() {
    if (!panelEl) return;
    const body = panelEl.querySelector('.s936tr-body');
    if (!body) return;
    body.innerHTML = '';
    const sectionKey = _panelForcedSectionKey || getCurrentSectionKey();
    const sectionInfo = el('div', 's936tr-section');
    sectionInfo.innerHTML = 'Sección actual: <b>' + getCurrentSectionLabel(_panelForcedSectionKey) + '</b>';
    body.appendChild(sectionInfo);
    const hasFolder = !!localStorage.getItem('s936_library_dir_name');
    const folderRow = el('div', 's936tr-folder-row');
    if (hasFolder) { folderRow.appendChild(el('span', 's936tr-folder-ok', '💾 Carpeta configurada.')); }
    else {
      folderRow.appendChild(el('span', 's936tr-folder-warn', '⚠️ Sin carpeta configurada: se pierde al cerrar.'));
      const cfgBtn = el('button', 's936tr-folder-btn', '📁 Configurar carpeta');
      cfgBtn.onclick = () => { try { window.Studio936SuiteProStructure?.openLibraryConfig?.({}); } catch (_) {} };
      folderRow.appendChild(cfgBtn);
    }
    body.appendChild(folderRow);
    const select = el('select', 's936tr-select');
    lanesOfSong().filter(isCopy).map(infoOf).concat(INSTRUMENTS).forEach(i => {
      const opt = document.createElement('option');
      opt.value = i.id; opt.textContent = i.label;
      if (i.id === currentInstrument) opt.selected = true;
      select.appendChild(opt);
    });
    select.onchange = () => { currentInstrument = select.value; };
    body.appendChild(select);
    const muteRow = el('label', 's936tr-mute-row');
    const muteCheckbox = document.createElement('input');
    muteCheckbox.type = 'checkbox';
    muteCheckbox.checked = muteBackingWhileRec;
    muteCheckbox.onchange = () => { muteBackingWhileRec = muteCheckbox.checked; };
    muteRow.appendChild(muteCheckbox);
    muteRow.appendChild(document.createTextNode(' Silenciar fondo mientras grabo'));
    body.appendChild(muteRow);
    const live = !!tape;
    const recRow = el('div', 's936tr-recrow');
    const recBtn = el('button', 's936tr-recbtn' + (live ? ' live' : ''), live ? '⏹ Detener' : '⏺ Grabar');
    recBtn.onclick = handleRecClick;
    const timer = el('div', 's936tr-timer', fmtTime(recordSeconds));
    recRow.append(recBtn, timer);
    body.appendChild(recRow);
    const listWrap = el('div', 's936tr-list');
    listWrap.appendChild(el('h5', '', 'Pistas guardadas de esta sección'));
    const takes = listTakesForSection(sectionKey);
    if (!takes.length) { listWrap.appendChild(el('div', 's936tr-empty', 'Todavía no hay pistas grabadas aquí.')); }
    else {
      takes.forEach(take => {
        const box = el('div', 's936tr-take');
        const head = el('div', 's936tr-take-head');
        head.appendChild(el('span', '', take.label + (take.savedToCloud ? ' ☁️' : take.savedLocal || take.savedToDisk ? ' 💾' : ' (solo esta sesión)')));
        const delBtn = el('button', 's936tr-take-del', '✕ borrar');
        delBtn.onclick = () => removeTake(sectionKey, take.id);
        head.appendChild(delBtn);
        box.appendChild(head);
        const audio = document.createElement('audio');
        audio.controls = true;
        box.appendChild(audio);
        let takeUrl = null;
        ensureTakePlayable(take).then(url => {
          if (url) { audio.src = url; takeUrl = url; }
          else { box.classList.add('is-lost'); head.querySelector('span').textContent = take.label + ' — ⚠️ audio perdido'; audio.remove(); }
        });
        // REPUESTO tras la reescritura de DeepSeek (Cambio 506): estos
        // 2 botones (Descargar y Editar/tijera, del Cambio 490 de esta
        // misma sesión) se habían perdido por completo en el archivo
        // que compartió — el botón de tijera quedó sin su función
        // buildScissorsEditor(), que ya existía en el archivo pero
        // nadie la llamaba.
        const takeActions = el('div', 's936tr-take-actions');
        const dlBtn = el('button', 's936tr-btn secondary small', '⬇ Descargar');
        dlBtn.onclick = async () => {
          if (!takeUrl) return;
          const type = (await fetch(takeUrl).then(r => r.blob()).catch(() => null))?.type || '', ext = (/wav|flac|mpeg|mp4|ogg/.exec(type) || ['webm'])[0].replace('mpeg', 'mp3').replace('mp4', 'm4a');
          const a = document.createElement('a');
          a.href = takeUrl; a.download = 'studio936-' + take.instrument + '-' + take.id + '.' + ext;
          document.body.appendChild(a); a.click(); a.remove();
        };
        takeActions.appendChild(dlBtn);
        const scissorsBtn = el('button', 's936tr-btn secondary small', '✂️ Editar');
        let scissorsPanel = null;
        scissorsBtn.onclick = () => {
          if (scissorsPanel) { scissorsPanel.remove(); scissorsPanel = null; return; }
          ensureTakePlayable(take).then(url => {
            if (!url) return;
            scissorsPanel = buildScissorsEditor(sectionKey, take, url);
            box.appendChild(scissorsPanel);
          });
        };
        takeActions.appendChild(scissorsBtn);
        box.appendChild(takeActions);
        listWrap.appendChild(box);
      });
    }
    body.appendChild(listWrap);
  }

  function openPanel(forceSectionKey) {
    installStyles();
    _panelForcedSectionKey = forceSectionKey || null;
    if (panelEl) { panelEl.style.display = 'block'; renderPanelBody(); return; }
    panelEl = el('div', 's936tr-panel');
    const head = el('div', 's936tr-head');
    head.appendChild(el('div', 's936tr-title', '🎙️ Pistas por sección'));
    const closeBtn = el('button', 's936tr-close', '✕');
    closeBtn.onclick = closePanel;
    head.appendChild(closeBtn);
    panelEl.appendChild(head);
    panelEl.appendChild(el('div', 's936tr-body'));
    document.body.appendChild(panelEl);
    renderPanelBody();
    let dragging = false, startX = 0, startY = 0, panelStartLeft = 0, panelStartTop = 0;
    head.addEventListener('pointerdown', (evt) => {
      if (evt.target.closest('button')) return;
      dragging = true; head.setPointerCapture(evt.pointerId);
      startX = evt.clientX; startY = evt.clientY;
      const rect = panelEl.getBoundingClientRect();
      panelStartLeft = rect.left; panelStartTop = rect.top;
    });
    head.addEventListener('pointermove', (evt) => {
      if (!dragging) return;
      panelEl.style.right = 'auto';
      panelEl.style.left = Math.max(0, panelStartLeft + (evt.clientX - startX)) + 'px';
      panelEl.style.top = Math.max(0, panelStartTop + (evt.clientY - startY)) + 'px';
    });
    head.addEventListener('pointerup', () => { dragging = false; });
  }

  function closePanel() { if (panelEl) panelEl.style.display = 'none'; _panelForcedSectionKey = null; }

  let lanesCollapsed = false;
  let sheetLanesOpen = false; // en la hoja por secciones los canales empiezan plegados
  function setLanesCollapsed(collapsed) {
    collapsed = !!collapsed;
    if (collapsed === lanesCollapsed) return;
    lanesCollapsed = collapsed; document.documentElement.classList.toggle('s936-cols-min', collapsed); // todos los canales a la vez
    document.querySelectorAll('.s936tr-lanewrap').forEach(w => { w.classList.toggle('is-collapsed', lanesCollapsed); });
    window.dispatchEvent(new CustomEvent('studio936:lanes-collapse-changed', { detail: { collapsed: lanesCollapsed } }));
  }
  function toggleAllLaneWraps() { setLanesCollapsed(!lanesCollapsed); }
  function isLanesCollapsed() { return lanesCollapsed; }

  let playingSources = [];
  let currentPlaybackSection = null;

  // rest: la canción llegó sola a su final, y lo que pasa del último compás termina de sonar.
  function stopSources(rest) { const all = playingSources; playingSources = rest ? all.filter(src => src.s936Rest) : []; all.forEach(src => { if (!playingSources.includes(src)) try { src.stop(); } catch (_) {} }); stopGuide(); stopPlayers(); }
  function stopSyncedPlayback(rest) {
    const ended = playRun && playRun.onEnd;
    playRun = null; currentPlaybackSection = null; stopSources(rest);
    if (ended) ended();
  }
  // Las tomas suenan donde se ven: en su sección y en su compás, en toda la canción.
  function startSyncedPlayback(detail) {
    stopSyncedPlayback();
    const ctx = getPlaybackAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const marks = songMarks(), key = detail.section || getCurrentSectionKey(), i = marks.findIndex(m => m.key === key || m.type === key);
    let spans;
    if (detail.scope === 'song' && marks.length) spans = marks;
    else if (i < 0) spans = [{ key, at: 0, dur: Infinity }];
    else { const base = marks[i].at + (Number(detail.bar) || 0) * barSec(); spans = (detail.scope === 'auto' ? marks.slice(i) : [marks[i]]).map(m => ({ ...m, at: m.at - base })); }
    currentPlaybackSection = spans[0].key;
    playRun = { t0: ctx.currentTime + 0.03, spans, detail }; window.Studio936Pedales?.begin(playRun.t0);
    schedulePlayback();
  }
  // Programa lo que falta por sonar. Se puede llamar otra vez en plena canción, después de editar.
  // Dos pedazos del mismo audio que van seguidos (cambia la sección, o se partió) se tocan pegados, sin desvanecer en la unión.
  // hits: [{ a, z: cuándo empieza y termina, in: en qué segundo de la grabación, src: cuál grabación }]
  const seamOf = (take, from) => ({ src: take.groupAt != null ? take.groupId : audioOf(take), from: from + (take.groupAt || 0) });
  function joinSeams(hits) {
    const by = {}; hits.forEach(h => (by[h.src] = by[h.src] || []).push(h));
    Object.values(by).forEach(l => { l.sort((x, y) => x.a - y.a); l.forEach((h, i) => { const n = l[i + 1]; if (n && Math.abs(n.a - h.z) < 0.002 && Math.abs(n.in - h.in - (h.z - h.a)) < 0.002) { h.tied = true; n.held = true; } }); });
    return hits;
  }
  // La última nota no se corta donde termina el último compás: lo grabado sigue sonando hasta REST segundos más, y si todavía seguía se va apagando.
  // Solo en la última parte: en las demás, ahí mismo empieza lo de la parte que sigue.
  const REST = 3, FADE = 1;
  const restOf = (key) => { const l = window.Studio936Pentagram?.parts?.() || songMarks(); return l.length && l[l.length - 1].key === key ? REST : 0; }; // las partes de la canción, no las que ya se dibujaron
  function schedulePlayback() {
    const run = playRun, ctx = getPlaybackAudioCtx(), spb = barSec();
    if (!run || !ctx) return;
    const turn = run.turn = {}; stopSources(); startGuide(run); startPlayers(run);
    // Una grabación no se puede tocar más lenta: en práctica lenta solo suenan los músicos y la guía.
    if ((chartApi().practice?.rate() || 1) < 1) return;
    const moved = !!chartApi().practice?.tone?.(); // en otro tono, de lo grabado solo sirve la batería
    const end = run.spans[run.spans.length - 1], room = (span) => span.dur + (span === end ? restOf(span.key) : 0);
    const hits = joinSeams(run.spans.flatMap(span => { const mark = markOf(span.key); return listTakesForSection(span.key).flatMap(take => visibleClips(take).map(clip => {
      const pos = clipPos(take, clip, spb, mark ? mark.at : span.at), dur = Math.min(clip.endSec - clip.startSec, room(span) - pos);
      return { span, clip, a: span.at + pos, z: span.at + pos + dur, from: clip.startSec, take, in: seamOf(take, clip.startSec).from, src: takeInstrument(take) + '/' + seamOf(take, 0).src };
    })); }));
    run.spans.forEach(span => listTakesForSection(span.key).forEach(take => {
      const instrument = takeInstrument(take), mark = markOf(span.key);
      if ((run.only && instrument !== run.only) || instrument === skipped || (moved && kindOf(instrument) !== 'bateria')) return;
      getTakeBuffer(take).then(buffer => {
        if (!buffer || playRun !== run || run.turn !== turn) return;
        const bus = run.only ? (window.__studio936MasterBus || ctx.destination) : getOrCreateInstrumentNodes(ctx, span.key, instrument).panner;
        const out = window.Studio936Pedales?.tap(ctx, instrument, bus, run.only ? 'solo ' : '') || bus; // sus pedales, antes del volumen y del lado
        visibleClips(take).forEach(clip => {
          const pos = clipPos(take, clip, spb, mark ? mark.at : span.at);
          let when = run.t0 + span.at + pos, from = clip.startSec, whole = Math.min(clip.endSec - clip.startSec, buffer.duration - from), dur = Math.min(whole, room(span) - pos);
          const fades = dur < whole - 0.01 && room(span) > span.dur;
          const late = ctx.currentTime + 0.005 - when;
          if (late > 0) { when += late; from += late; dur -= late; }
          if (!(dur > 0.01)) return;
          const source = ctx.createBufferSource(), edge = ctx.createGain(), f = Math.min(0.005, dur / 3);
          source.buffer = buffer; source.connect(edge); edge.connect(out);
          const seam = hits.find(h => h.span === span && h.clip.id === clip.id && h.take.id === take.id && h.from === clip.startSec) || {};
          if (seam.held && late <= 0) edge.gain.setValueAtTime(1, when); else { edge.gain.setValueAtTime(0, when); edge.gain.linearRampToValueAtTime(1, when + f); }
          if (!seam.tied) { edge.gain.setValueAtTime(1, when + dur - (fades ? Math.min(FADE, dur / 2) : f)); edge.gain.linearRampToValueAtTime(0, when + dur); }
          source.start(when, from, dur); source.s936Rest = when + dur > run.t0 + span.at + span.dur + 0.01; playingSources.push(source);
          source.onended = () => { edge.disconnect(); playingSources = playingSources.filter(q => q !== source); };
        });
      });
    }));
  }
  // ▶ de un canal: suena solo él, con la misma línea y el mismo reloj del ▶ general. ■ para todo.
  let only = null; // qué canal se está oyendo solo
  const paintOnly = () => document.querySelectorAll('[data-only]').forEach(b => { const on = only === b.dataset.only; b.textContent = on ? '■' : '▶'; b.classList.toggle('is-active', on); b.classList.toggle('is-solo', on); });
  function setOnly(id) { only = id; refreshLivePlaybackGains(''); if (playRun) { startGuide(playRun); startPlayers(playRun); } paintOnly(); }
  window.addEventListener('studio936:chart-practice-stop', () => { if (only) setTimeout(() => { if (only && !chartApi().mandos?.playing()) setOnly(null); }, 0); }); // al saltar de compás para y arranca: el canal sigue solo
  // Pedazos en que suena un canal, en compases de la canción.
  function laneTimes(instrument, keys) {
    const spb = barSec();
    return instrument === GUIA || isPlayer(instrument) ? (instrument === GUIA ? guideNotes(keys) : playerNotes(instrument, keys)).map(n => [n.at, Math.min(n.end, n.at + n.dur)]) : keys.flatMap(m => listTakesForSection(m.key).filter(t => takeInstrument(t) === instrument).flatMap(t => visibleClips(t).map(c => { const a = m.at + clipPos(t, c, spb, m.at); return [a, a + c.endSec - c.startSec]; })));
  }
  function toggleLanePreview(instrument, btn) {
    const mandos = chartApi().mandos, total = songMarks();
    if (only === instrument) { mandos.stop(); return; }
    if (mandos?.active() && total.length) {
      const spb = barSec(), times = laneTimes(instrument, total).map(t => [t[0] / spb, t[1] / spb]); if (!times.length) return;
      const at = mandos.bars(), here = times.some(t => at >= Math.floor(t[0] + 0.001) && at < t[1] - 0.05), next = times.map(t => t[0]).filter(t => t >= at).sort((a, b) => a - b)[0];
      const from = here ? null : Math.floor((next ?? Math.min(...times.map(t => t[0]))) + 0.001);
      if (here && mandos.wholeSong()) { setOnly(instrument); return; } // ya venía sonando la canción: sigue sin cortarse
      if (mandos.playing()) mandos.stop(); setOnly(instrument); if (mandos.play(from, { sourceLabel: 'Canal' })) { setOnly(instrument); return; } setOnly(null); // primero queda solo, para que no se cuele el primer tiempo de los demás
    }
    const same = playRun && playRun.only === instrument;
    stopSyncedPlayback(); if (same) return;
    const ctx = getPlaybackAudioCtx(), marks = songMarks(), keys = marks.length ? marks : [{ key: getCurrentSectionKey(), at: 0, dur: Infinity }];
    if (!ctx) return; if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const times = laneTimes(instrument, keys);
    if (!times.length) return;
    const first = Math.min(...times.map(t => t[0])), last = Math.max(...times.map(t => t[1]));
    btn.textContent = '■'; btn.classList.add('is-active', 'is-solo');
    const run = playRun = { t0: ctx.currentTime + 0.05, only: instrument, spans: keys.map(m => ({ ...m, at: m.at - first })), onEnd: () => { btn.textContent = '▶'; btn.classList.remove('is-active', 'is-solo'); } };
    schedulePlayback(); setTimeout(() => { if (playRun === run) stopSyncedPlayback(); }, (last - first + 0.4) * 1000);
  }

  window.addEventListener('studio936:chart-practice-start', (ev) => {
    const detail = ev?.detail || {};
    startSyncedPlayback(detail);
    markTape();
    stopPlayhead();
  });
  window.addEventListener('studio936:chart-practice-loop', () => { if (playRun && playRun.detail) startSyncedPlayback(playRun.detail.again || playRun.detail); markTape(); });
  // Mientras se graba, la canción arrancó (se prendió ● y después ▶) o volvió a empezar: desde aquí lo grabado va en otro lugar.
  function markTape() { const m = tape && songClock(); if (!m) return; if (!tape.marks.length) recordStartSongSec = m.song; tape.marks.push(m); }
  window.addEventListener('studio936:chart-practice-stop', (e) => { stopSyncedPlayback(!!e.detail?.ended); stopPlayhead(); });

  // Cambio 514: al elegir una sección distinta arriba (sin darle Play),
  // el playhead se ubica ahí como referencia visual, quieto — no arranca
  // ninguna reproducción real, solo marca "estás mirando acá".
  window.addEventListener('studio936:section-selected', (ev) => {
    const sectionKey = ev?.detail?.section;
    if (sectionKey && sectionKey !== '__song__' && !isRecordingActiveNow()) {
      showStaticPlayheadAtSection(sectionKey);
    }
  });

  function isRecordingActiveNow() { return !!tape; }

  function showStaticPlayheadAtSection(sectionKey) {
    stopPlayhead();
    const firstBar = document.querySelector('.s936-ch-bar[data-section="' + sectionKey + '"][data-bar="0"]');
    if (!firstBar) return;
    const sectionEl = firstBar.closest('.s936-ch-sec');
    if (!sectionEl) return;
    ensurePlayheadStyle();
    if (getComputedStyle(sectionEl).position === 'static') sectionEl.style.position = 'relative';
    let line = sectionEl.querySelector('.s936-playhead');
    if (!line) {
      line = document.createElement('div');
      line.className = 's936-playhead';
      sectionEl.appendChild(line);
    }
    const barRect = firstBar.getBoundingClientRect();
    const secRect = sectionEl.getBoundingClientRect();
    line.style.left = (barRect.left - secRect.left) + 'px';
    line.style.display = 'block';
    playheadSectionKey = sectionKey;
  }

  // Cambio 508: playhead visual real — una línea que cruza TODOS los
  // canales de la sección (Chart, Lyric, y las pistas grabadas),
  // moviéndose en sincronía con el reloj real del AudioContext (el
  // mismo que ya usa el motor de audio para arrancar las tomas
  // grabadas) — no un mecanismo aparte que se pueda desincronizar.
  let playheadRafId = null;
  let playheadSectionKey = null;

  function ensurePlayheadStyle() {
    if (document.getElementById('s936PlayheadStyle')) return;
    const style = document.createElement('style');
    style.id = 's936PlayheadStyle';
    style.textContent = `
.s936-playhead{position:absolute;top:0;bottom:0;width:2px;pointer-events:none;z-index:50;
  background:linear-gradient(180deg,#ffe066,#c9a227 60%,#8a6d1a);
  box-shadow:0 0 8px 1px rgba(255,224,102,.55);
  transition:left .08s linear;}
`;
    document.head.appendChild(style);
  }

  // La mueve cada tiempo que suena: sabe la parte (Coro o Coro 2), el compás y el renglón exactos.
  window.addEventListener('studio936:chart-practice-step', (e) => {
    const d = e.detail || {}, sec = document.querySelector('.s936-ch-sec[data-instance="' + CSS.escape(d.instance || d.section || '') + '"]'), bar = sec && sec.querySelector('.s936-ch-bar[data-bar="' + d.bar + '"]'), row = bar && bar.closest('.s936-ch-row');
    if (!row) { stopPlayhead(); return; }
    ensurePlayheadStyle(); if (getComputedStyle(sec).position === 'static') sec.style.position = 'relative';
    document.querySelectorAll('.s936-ch-sec .s936-playhead').forEach(l => { if (l.parentNode !== sec) l.remove(); });
    let line = sec.querySelector('.s936-playhead'); if (!line) { line = document.createElement('div'); line.className = 's936-playhead'; sec.appendChild(line); }
    const S = sec.getBoundingClientRect(), R = row.getBoundingClientRect(), B = bar.getBoundingClientRect(), t0 = performance.now(), beat = 60000 / (Number(d.bpm) || 95);
    line.style.transition = 'none'; line.style.top = R.top - S.top + 'px'; line.style.height = R.height + 'px'; line.style.bottom = 'auto'; line.style.display = 'block'; playheadSectionKey = d.instance || d.section;
    cancelAnimationFrame(playheadRafId); const move = () => { const f = Math.min(1, (performance.now() - t0) / beat); line.style.left = B.left - S.left + B.width * (d.beat + f) / 4 + 'px'; playheadRafId = f < 1 ? requestAnimationFrame(move) : null; }; move();
  });

  function stopPlayhead() {
    if (playheadRafId) { cancelAnimationFrame(playheadRafId); playheadRafId = null; }
    if (playheadSectionKey) {
      document.querySelectorAll('.s936-ch-sec .s936-playhead').forEach(l => { l.style.display = 'none'; });
    }
    playheadSectionKey = null;
  }

  installStyles();

  const LANE_INSTRUMENTS = INSTRUMENTS;
  const LANE_ICONS = { voz: '🎤', guitarra: '🎸', piano: '🎹', bateria: '🥁', tecladomidi: '🎛️', sintetizador: '🎚️', setelectronico: '💻', saxo: '🎷', violin: '🎻', bajo: '𝄢', otro: '🎵' };
  const LANE_COLORS = { voz: '#378ADD', guitarra: '#639922', piano: '#7F77DD', bateria: '#D4537E', tecladomidi: '#EF9F27', sintetizador: '#C45BCB', setelectronico: '#5DCAA5', saxo: '#D9B52F', violin: '#E0637A', bajo: '#B765D6', otro: '#888780' };
  const laneMuteSolo = {}; let mixReady = false;
  // «Solo» es para oír un rato: no se guarda con la canción. Así nadie abre una canción y encuentra la banda callada sin saber por qué.
  const unsolo = (lanes) => { Object.values(lanes || {}).forEach((s) => { if (s && s.solo) s.solo = false; }); return lanes; };
  function getMix() { const mix = JSON.parse(JSON.stringify(laneMuteSolo)); Object.values(mix).forEach(unsolo); return mix; }
  // La mezcla es del canal en toda la canción (antes, solo de la primera sección).
  function setMix(mix) {
    const lanes = mix && mix['*'] ? mix['*'] : Object.assign({}, ...Object.values(mix || {}).reverse());
    Object.keys(laneMuteSolo).forEach((key) => { delete laneMuteSolo[key]; });
    laneMuteSolo['*'] = unsolo(JSON.parse(JSON.stringify(lanes))); window.Studio936Pedales?.changed(); if (mixReady) { refreshLivePlaybackGains(''); paintMix(); }
  }
  try { setMix(JSON.parse(localStorage.getItem('s936_lane_mix_v1') || '{}')); } catch (_) {}
  const TU = { muted: false, solo: false, pan: 0, volume: .8 }; // tu instrumento en la práctica, cuando hace la segunda voz: no es un canal de la canción
  function getLaneState(sectionKey, instrumentId) {
    if (instrumentId === 'tu') return TU;
    const lanes = laneMuteSolo['*'] = laneMuteSolo['*'] || {};
    if (instrumentId === GUIA && !lanes[GUIA]) return { muted: true, solo: false, pan: 0, volume: 0.8, inst: 'piano' };
    return lanes[instrumentId] || (lanes[instrumentId] = { muted: false, solo: false, pan: 0, volume: 0.8 });
  }
  // ── Silencio y solo, iguales en todos los canales ──
  // El dibujo dice la verdad: 🔇 es que no se oye, por lo que sea (su silencio o el solo de otro). Tocarlo siempre hace lo contrario de lo que se ve.
  const soloed = () => Object.keys(laneMuteSolo['*'] || {}).filter((id) => laneMuteSolo['*'][id].solo), nameOf = (id) => id === CHART ? 'Chart' : id === GUIA ? 'Letra y melodía' : infoOf(id).label;
  const sounds = (id) => soloed().length ? !!getLaneState('', id).solo : !getLaneState('', id).muted;
  const setLane = (id, patch) => { if (id === GUIA) laneMuteSolo['*'][GUIA] = Object.assign({}, guideState(), patch); else Object.assign(getLaneState('', id), patch); };
  function mixChanged(id) { refreshLivePlaybackGains(''); paintMix(); if (id === GUIA && playRun) startGuide(playRun); }
  function setMuted(id, muted) { if (muted) setLane(id, { muted: true, solo: false }); else { if (soloed().length && !getLaneState('', id).solo) unsolo(laneMuteSolo['*']); setLane(id, { muted: false }); } mixChanged(id); }
  function pressSolo(id) { const on = !getLaneState('', id).solo; setLane(id, { solo: on }); mixChanged(id); const who = soloed(); toast(who.length ? 'Solo se oye ' + who.map(nameOf).join(' y ') + '. Toca 🎧 otra vez para oír todo.' : 'Se oye todo.'); }
  const mixKept = []; // los botones de la melodía se arman una vez y a veces están fuera de la página
  function paintMixButton(b) {
    const id = b.dataset.lane, name = nameOf(id); let title;
    if (b.dataset.mix === 'solo') { const on = !!getLaneState('', id).solo; b.textContent = '🎧'; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); title = (on ? 'Quitar solo de ' : 'Solo ') + name; }
    else { const on = sounds(id), other = !on && soloed().length > 0; b.textContent = on ? '🔊' : '🔇'; b.classList.toggle('is-active', !on); b.classList.toggle('is-hushed', other); title = on ? 'Silenciar ' + name : 'Activar ' + name + (other ? ' (no se oye porque ' + soloed().map(nameOf).join(' y ') + ' está en solo)' : ''); }
    b.title = title; b.setAttribute('aria-label', title.replace(/ \(.*/, ''));
  }
  function paintMix() { new Set([...document.querySelectorAll('[data-mix]'), ...mixKept]).forEach(paintMixButton); Object.keys(laneMuteSolo['*'] || {}).forEach(paintLaneState); window.Studio936Orquesta?.repaint?.(); }
  function mixButtons(id, keep) {
    const make = (mix, run) => { const b = laneBtn(mix === 'solo' ? 'is-solo is-solobtn' : '', '', run); b.dataset.mix = mix; b.dataset.lane = id; paintMixButton(b); if (keep) mixKept.push(b); return b; };
    return [make('mute', () => setMuted(id, sounds(id))), make('solo', () => pressSolo(id))];
  }
  // Por qué no se oye la banda, para decirlo en la Orquesta. Vacío si se oye.
  function bandQuiet() { const s = chartState(), who = soloed(); return who.length && !s.solo ? '«' + who.map(nameOf).join('» y «') + '» está en solo' : s.muted && !s.solo ? 'el canal Chart está en silencio' : (s.volume ?? 0.8) <= 0.02 ? 'el volumen del canal Chart está en cero' : ''; }
  function hearBand() { if ((chartState().volume ?? 0.8) <= 0.02) chartState().volume = 0.8; setMuted(CHART, false); }
  // ── Melodía guía: la partitura de la canción, tocada con el instrumento que se elija ──
  // Es un canal más de la mezcla (volumen, solo, L/R) y se guarda con la canción. Empieza en silencio.
  const GUIA = 'guia', soundName = (id) => { const o = [...(document.getElementById('instrumentSelect')?.options || [])].find((x) => x.value === id); return o ? o.textContent.trim() : window.Studio936Bongos?.es(id) ? window.Studio936Bongos.NOMBRE : 'Piano'; }; // los instrumentos están en escoger/src/catalogo.mjs
  const guideState = () => getLaneState('', GUIA);
  function setGuide(patch) { laneMuteSolo['*'][GUIA] = Object.assign({}, guideState(), patch); refreshLivePlaybackGains(''); if (patch.inst) { window.Studio936AppBridge?.warmInstrument?.(patch.inst); if (playRun) startGuide(playRun); } }
  // Un solo instrumento para la melodía: lo cambian la fila, el editor grande y el teclado.
  function setGuideInstrument(id) { setGuide({ inst: id, muted: false }); window.dispatchEvent(new CustomEvent('studio936:guide-changed', { detail: {} })); }
  // Si nadie ha escogido con qué suena la melodía, queda con este; lo escogido no se toca.
  function guideDefault(id) { if (laneMuteSolo['*']?.[GUIA]) return; setGuide({ inst: id }); window.dispatchEvent(new CustomEvent('studio936:guide-changed', { detail: {} })); window.Studio936AppBridge?.warmInstrument?.(id); }
  const pickGuideSound = (from) => { document.querySelectorAll('.s936tr-clipmenu').forEach(m => m._close ? m._close() : m.remove()); window.Studio936Escoger?.sound(from, { title: 'La melodía suena con', now: guideState().inst || 'piano', pick: (id) => { setGuideInstrument(id); toast('La melodía suena con ' + soundName(id) + '.'); }, halt: () => (window.Studio936TrackRecorder.isRecordingActive() ? false : void (window.Studio936AppBridge?.isMainPlaying?.() && window.Studio936AppBridge.stopPlayback())) }); };
  // El botón «Suena con…» del editor grande y del teclado: siempre dice el que está.
  function guideSoundButton(cls) { const b = el('button', cls); b.type = 'button'; const paint = () => { b.textContent = 'Suena con ' + soundName(guideState().inst || 'piano') + ' ▾'; }; b.title = 'Con esto suena la melodía. El instrumento de arriba es el de los acordes'; b.onclick = (e) => { e.stopPropagation(); pickGuideSound(b); }; const on = () => (b.isConnected ? paint() : window.removeEventListener('studio936:guide-changed', on)); window.addEventListener('studio936:guide-changed', on); paint(); return b; }
  const DRUMS_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><ellipse cx="12" cy="11" rx="8.500" ry="3.200"/><path d="M3.500 11v7c0 1.800 3.800 3.200 8.500 3.200s8.500-1.400 8.500-3.200v-7M7.500 14v6.300M16.500 14v6.300M10.500 10 4.500 2.800M13.500 10l6-7.200"/></svg>';
  const CANTALO_SVG = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="6" y="4.500" width="6.500" height="11" rx="3.250"/><path d="M3 12.500a6.250 6.250 0 0 0 12.500 0M9.250 18.750V22"/><path d="M18.500 1.500l1.100 3.100 3.100 1.100-3.100 1.100-1.100 3.100-1.100-3.100-3.100-1.100 3.100-1.100z" fill="currentColor" stroke="none"/></svg>';
  let guideTimer = 0, guidePlaying = [], front = null; // front: en la práctica, tu instrumento toca la melodía al frente o la segunda voz (js/practica.js)
  function setFront(f) { const same = JSON.stringify(f && [f.id, f.inst, f.up, f.extra]) === JSON.stringify(front && [front.id, front.inst, front.up, front.extra]); front = f; if (f) window.Studio936AppBridge?.warmInstrument?.(f.inst); if (!same && playRun) { startGuide(playRun); startPlayers(playRun); } }
  // front.extra: la melodía la sigue llevando la guía y tu instrumento va aparte, con la segunda voz.
  const lead = () => (front && !front.extra ? front : null), frontNotes = (spans) => { const n = window.Studio936Compas?.n?.() || 4, beat = barSec() / n; return spans.flatMap(s => front.notes(s.key).map(q => ({ midi: q.midi, v: .8, at: s.at + (q.bar * n + q.beat) * beat, dur: q.duration * beat, end: s.at + s.dur })).filter(q => q.at < q.end - .01)).sort((a, b) => a.at - b.at); };
  function stopGuide() { clearInterval(guideTimer); guideTimer = 0; guidePlaying.splice(0).forEach(h => h && h.stop()); }
  function guideNotes(spans) {
    const beat = barSec() / N(), P = window.Studio936Pentagram, tone = chartApi().practice?.tone?.() || 0;
    return !P ? [] : spans.flatMap(s => (lead() ? front.notes(s.key) || [] : P.getNotes(s.key)).map(n => ({ midi: n.midi + tone + (lead()?.up || 0), v: n.v, at: s.at + (n.bar * N() + n.beat) * beat, dur: n.duration * beat, end: s.at + s.dur })).filter(n => n.at < n.end - 0.01)).sort((a, b) => a.at - b.at);
  }
  // Cada nota se pide al reloj de audio un poco antes: sirve cambiar de instrumento o de volumen mientras suena.
  function startGuide(run) {
    stopGuide(); if (run.only && run.only !== GUIA) return; const ctx = getPlaybackAudioCtx(), B = window.Studio936AppBridge, list = guideNotes(run.spans); if (!ctx || !B?.playNoteTo || !list.length) return;
    let i = 0; while (i < list.length && run.t0 + list[i].at < ctx.currentTime - 0.04) i++;
    const step = () => {
      if (playRun !== run) { stopGuide(); return; }
      for (; i < list.length && run.t0 + list[i].at < ctx.currentTime + 0.35; i++) {
        const n = list[i]; if (!run.only && !computeRealGain('', GUIA)) continue;
        const out = run.only ? (window.__studio936MasterBus || ctx.destination) : getOrCreateInstrumentNodes(ctx, '', GUIA).panner;
        guidePlaying.push(B.playNoteTo(out, lead()?.inst || guideState().inst || 'piano', n.midi, n.dur, run.t0 + n.at, lead() ? .92 : 0.75)); if (guidePlaying.length > 24) guidePlaying.shift();
      }
      if (i >= list.length) { clearInterval(guideTimer); guideTimer = 0; }
    };
    guideTimer = setInterval(step, 90); step();
  }
  // ── Los músicos ── Cada uno toca su papel en su propio canal. Sus notas también se piden un poco antes, para poder cambiarlos mientras suenan.
  const players = new Map(); // canal → { timer, on: lo que está sonando }
  // Donde la persona grabó en ese canal, se oye su grabación y el estudio calla.
  function playerNotes(id, spans) {
    const spb = barSec(), beat = spb / (window.Studio936Compas?.n?.() || 4), n = window.Studio936Compas?.n?.() || 4, st = getLaneState('', id), slow = !R().plainNow() && ((chartApi().practice?.rate() || 1) < 1 || !!chartApi().practice?.tone?.());
    return spans.flatMap(s => {
      const mine = slow || id === skipped ? [] : listTakesForSection(s.key).filter(t => takeInstrument(t) === id).flatMap(t => visibleClips(t).map(c => { const a = clipPos(t, c, spb, markOf(s.key)?.at ?? s.at); return [a, a + c.endSec - c.startSec]; }));
      return R().lane(st, id, s.key).map(q => { const pos = (q.bar * n + q.beat) * beat; return { midi: q.midi, v: q.v, pos, at: s.at + pos + (q.off || 0), dur: q.duration * beat, end: s.at + s.dur }; }).filter(q => q.at < q.end - .01 && !mine.some(([a, b]) => q.pos >= a - .02 && q.pos < b - .02));
    }).sort((a, b) => a.at - b.at);
  }
  function stopPlayers() { players.forEach(p => { clearInterval(p.timer); p.on.splice(0).forEach(h => h && h.stop()); }); players.clear(); }
  function startPlayers(run) {
    stopPlayers(); const ctx = getPlaybackAudioCtx(), B = window.Studio936AppBridge; if (!ctx || !B?.playNoteTo || !R()) return;
    const list = playersOf().filter(id => !run.only || run.only === id).map(id => ({ id, inst: () => getLaneState('', id).inst, notes: playerNotes(id, run.spans), gain: id })); if (front?.extra && !run.only) list.push({ id: 'tu', inst: () => front?.inst || 'piano', notes: frontNotes(run.spans), gain: 'tu' });
    list.forEach(({ id, inst, notes }) => {
      if (!notes.length) return; let i = 0; while (i < notes.length && run.t0 + notes[i].at < ctx.currentTime - .04) i++; const me = { timer: 0, on: [] }; players.set(id, me); B.warmInstrument?.(inst());
      const step = () => {
        if (playRun !== run) { stopPlayers(); return; }
        for (; i < notes.length && run.t0 + notes[i].at < ctx.currentTime + .35; i++) {
          const q = notes[i]; if (!run.only && !computeRealGain('', id)) continue;
          const bus = run.only ? (window.__studio936MasterBus || ctx.destination) : getOrCreateInstrumentNodes(ctx, '', id).panner, out = id === 'tu' ? bus : window.Studio936Pedales?.tap(ctx, id, bus, run.only ? 'solo ' : '') || bus;
          me.on.push(B.playNoteTo(out, inst(), q.midi, q.dur, run.t0 + q.at, q.v)); if (me.on.length > 64) me.on.shift();
        }
        if (i >= notes.length) { clearInterval(me.timer); me.timer = 0; }
      };
      me.timer = setInterval(step, 90); step();
    });
  }
  const saveMix = () => { try { localStorage.setItem('s936_lane_mix_v1', JSON.stringify(getMix())); } catch (_) {} };
  const nextPlayer = () => { const on = lanesOfSong(); if (!on.includes('musico')) return 'musico'; let n = 2; while (on.includes('musico' + n)) n++; return 'musico' + n; };
  // Cambió un músico: se redibuja y, si la canción suena, sigue sin cortarse.
  function playerChanged(all) { saveMix(); refreshTracksSoft(all); if (playRun) startPlayers(playRun); try { window.dispatchEvent(new CustomEvent('studio936:musicos')); } catch (_) {} }
  // all: cambió cuáles canales hay. Sonando, la lista se redibuja al parar.
  function refreshTracksSoft(all) { if (all) window.dispatchEvent(new CustomEvent('studio936:take-saved', { detail: { edited: true } })); else document.querySelectorAll('.s936tr-lanetrack').forEach(t => { if (t._fill) t._fill(); }); }
  // what: { inst, papel, en }. Devuelve su canal.
  function addPlayer(what) {
    const before = tracksState(), id = nextPlayer(); laneMuteSolo['*'] = laneMuteSolo['*'] || {}; laneMuteSolo['*'][id] = { muted: false, solo: false, pan: 0, volume: .8, inst: what.inst, papel: what.papel || '', en: what.en || {} };
    window.Studio936AppBridge?.warmInstrument?.(what.inst); pushUndo(before, () => dropPlayer(id)); currentInstrument = id; playerChanged(true); return id;
  }
  function setPlayer(id, patch) { const st = getLaneState('', id), all = patch.inst && patch.inst !== st.inst && !st.name; Object.assign(st, patch); if (patch.inst) window.Studio936AppBridge?.warmInstrument?.(patch.inst); playerChanged(!!all); }
  function playerNotesOwn(id) { const P = window.Studio936Pentagram, out = {}; let all = {}; try { all = JSON.parse(localStorage.getItem('s936_section_pentagram_v1') || '{}'); } catch (_) {} Object.keys(all).forEach(k => { if (R().split(k)[1] === id && all[k]?.notes?.length) out[k] = P.getNotes(k); }); return out; }
  // Quitar un músico se lleva su ficha y sus notas. Devuelve cómo ponerlo otra vez.
  function dropPlayer(id) {
    const st = (laneMuteSolo['*'] || {})[id], notes = playerNotesOwn(id); if (!st) return () => {}; delete laneMuteSolo['*'][id]; Object.keys(notes).forEach(k => window.Studio936Pentagram.setNotes(k, [])); saveMix(); if (currentInstrument === id) currentInstrument = 'voz';
    return () => { laneMuteSolo['*'][id] = st; Object.keys(notes).forEach(k => window.Studio936Pentagram.setNotes(k, notes[k])); saveMix(); };
  }
  window.addEventListener('studio936:guide-changed', () => { if (playRun) { startGuide(playRun); startPlayers(playRun); } if (playersOf().length) requestAnimationFrame(() => document.querySelectorAll('.s936tr-lanetrack.is-player').forEach(t => t._fill())); });
  // Los botones de la fila, iguales a los de cualquier canal. Se arman una vez y viajan con la fila.
  function buildGuideControls(actions) {
    const mk = laneBtn;
    const menu = (from, fill) => { const was = document.querySelector('.s936tr-clipmenu'); document.querySelectorAll('.s936tr-clipmenu').forEach(m => m._close ? m._close() : m.remove()); if (was && was._from === from) return; const m = el('div', 's936tr-clipmenu'); fill(fillMenu(m, GUIA)); m._from = from; const r = from.getBoundingClientRect(); m._open(r.left, r.bottom + 4); };
    const inst = mk('is-sound', 'Con qué suena', pickGuideSound);
    const [mute, solo] = mixButtons(GUIA, true), sing = mk('is-cantalo', 'Cantarla o tocarla, y queda escrita aquí', b => menu(b, ({ item }) => { item('🎹 Tocarla en mi teclado (USB o Flow 8)', actions.play); item('🎤 Cantarla (Cántalo)', actions.sing); }));
    sing.innerHTML = CANTALO_SVG;
    const more = mk('', 'Editor grande, acordes sugeridos y más', b => menu(b, ({ item, sep, slide }) => {
      const s = guideState(); item('Abrir el editor grande', actions.editor); item('Acordes sugeridos', () => window.Studio936Acordes?.open()); sep();
      if (b.closest('.s936-ch-sheet-tools')) slide('Volumen', 0, 1, s.volume != null ? s.volume : 0.8, v => setGuide({ volume: v })); slide('L / R', -1, 1, s.pan || 0, v => setGuide({ pan: v }));
      sep(); actions.ai.forEach(([label, run]) => item(label, run));
    })); more.textContent = '⋮';
    function paint() { const s = guideState(), now = s.inst || 'piano'; if (inst.dataset.now !== now) { inst.dataset.now = now; inst.replaceChildren(window.Studio936Iconos ? window.Studio936Iconos.art(now) : '🎹'); } inst.title = 'Suena con ' + soundName(now) + '. Clic para cambiar.'; inst.setAttribute('aria-label', inst.title); paintMixButton(mute); paintMixButton(solo); }
    window.addEventListener('studio936:guide-changed', paint);
    return { items: [mute, solo, sing, inst, more], volume: volumeLine(GUIA, 'la melodía', '#5eead4'), paint };
  }
  // ── Todos los canales llevan lo mismo y en el mismo orden: silencio, solo, los dos propios del canal y ⋮; debajo, su volumen ──
  const laneBtn = (cls, label, run) => { const b = el('button', 's936tr-lanebtn-lg' + (cls ? ' ' + cls : '')); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.onclick = (e) => { e.stopPropagation(); run(b); }; return b; };
  function volumeLine(id, name, color) {
    const n = document.createElement('input'), fill = () => n.style.setProperty('--v', Math.round(n.value * 100) + '%'), st = getLaneState('', id);
    n.type = 'range'; n.min = 0; n.max = 1; n.step = '0.01'; n.value = st.volume ?? 0.8; n.className = 's936tr-vol'; n.dataset.vol = id; n.title = 'Volumen'; n.setAttribute('aria-label', 'Volumen de ' + name); if (color) n.style.setProperty('--c', color); fill();
    n.oninput = () => { if (id === GUIA) setGuide({ volume: Number(n.value) }); else getLaneState('', id).volume = Number(n.value); refreshLivePlaybackGains(''); paintLaneState(id); }; n._fill = fill; n.onclick = n.onpointerdown = (e) => e.stopPropagation();
    return n;
  }
  // Deja escogida la entrada (Flow 8, micrófono…) sin empezar a grabar.
  const chooseInput = async (id) => { selectLane(id); const way = window.Studio936Entrada, s = await way?.ask({ title: '¿Por dónde entra el sonido?', go: 'Usar esta' }); if (!s) return; toast('Vas a grabar por: ' + way.name(s)); s.getTracks().forEach(t => t.stop()); };
  const ROLE_SVG = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h8M3 12h5M3 19h9"/><circle cx="14" cy="18" r="2.600"/><path d="M16.600 18V6l4.400 2.200"/></svg>';
  const SWAP_SVG = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3.500-3.500M20 16H7l3.500 3.500"/></svg>';
  const IDEAS_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17.500c0-2.500-3-3.700-3-7.500a6 6 0 0 1 12 0c0 3.800-3 5-3 7.500zM10 21h4"/></svg>';
  const TUNE_SVG = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3v6a5 5 0 0 0 10 0V3M12 14v7"/><path d="M2.500 5v5M21.500 5v5" opacity=".6"/></svg>';
  const JACK_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M10 6h4v3h-4zM8.500 9h7v7.500h-7zM12 16.500V19a2.500 2.500 0 0 0 5 0"/></svg>';
  const FX_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"><path d="M6 3v7M6 16v5M12 3v3M12 12v9M18 3v10M18 19v2"/><circle cx="6" cy="13" r="2.600"/><circle cx="12" cy="9" r="2.600"/><circle cx="18" cy="16" r="2.600"/></svg>';
  // El Chart: su silencio, solo, volumen y lado viven en la misma mezcla y se guardan con la canción.
  const CHART = 'chart', chartState = () => getLaneState('', CHART);
  let lastChart = '';
  function chartAudible() {
    const s = chartState(); if (practiceMix) return true; if (only) return only === CHART;
    return Object.values(laneMuteSolo['*'] || {}).some(q => q.solo) ? !!s.solo : !s.muted && (s.volume ?? 0.8) > 0.02;
  }
  window.addEventListener('studio936:chart-practice-start', () => { lastChart = ''; refreshLivePlaybackGains(''); });
  function buildChartControls({ orchestra, menu }) {
    const [mute, solo] = mixButtons(CHART);
    const band = laneBtn('', 'Orquesta: los músicos que acompañan', orchestra), ideas = laneBtn('', 'Acordes sugeridos para la melodía', () => window.Studio936Acordes?.open()), more = laneBtn('', 'Más opciones de Chart', (b) => {
      const was = document.querySelector('.s936tr-clipmenu'); document.querySelectorAll('.s936tr-clipmenu').forEach(m => m._close ? m._close() : m.remove()); if (was && was._from === b) return;
      const s = chartState(), m = el('div', 's936tr-clipmenu'), { item, sep, slide } = fillMenu(m, CHART); menu.forEach(([label, run]) => item(label, run)); sep(); if (b.closest('.s936-ch-sheet-tools')) slide('Volumen', 0, 1, s.volume ?? 0.8, v => { s.volume = v; }); slide('L / R', -1, 1, s.pan || 0, v => { s.pan = v; });
      m._from = b; const r = b.getBoundingClientRect(); m._open(r.left, r.bottom + 4);
    });
    band.textContent = '🎻'; ideas.innerHTML = IDEAS_SVG; more.textContent = '⋮';
    return { items: [mute, solo, band, ideas, more], volume: volumeLine(CHART, 'Chart', '#5be8c9') };
  }
  // Practicar: qué canales suenan mientras se practica, sin tocar la mezcla de la canción. null = la de siempre.
  let practiceMix = null, skipped = null;
  // Por dónde pasa la batería grabada, antes del volumen: js/oido-bateria.js la escucha para mover el dibujo.
  const drumTaps = () => Object.keys(instrumentAudioNodes).filter((id) => kindOf(id) === 'bateria').map((id) => ({ id, node: instrumentAudioNodes[id].panner }));
  function setPractice(mix) { practiceMix = mix; if (!mix) setFront(null); refreshLivePlaybackGains(''); }
  function computeRealGain(sectionKey, instrumentId) {
    const state = getLaneState(sectionKey, instrumentId);
    if (only && !practiceMix) return only === instrumentId ? (state.volume != null ? state.volume : 0.8) : 0;
    if (practiceMix) return practiceMix[instrumentId] ? Number(practiceMix[instrumentId]) * (state.volume != null ? state.volume : 0.8) : 0;
    const locallyAudible = state.solo || !state.muted ? /* solo suena aunque esté en silencio; al quitarlo vuelve como estaba */ (state.volume != null ? state.volume : 0.8) : 0;
    const sectionStates = laneMuteSolo['*'] || {};
    const anySolo = Object.values(sectionStates).some(s => s.solo);
    if (anySolo) return state.solo ? locallyAudible : 0;
    return locallyAudible;
  }
  function refreshLivePlaybackGains(sectionKey) {
    Object.keys(instrumentAudioNodes).forEach(instrumentId => {
      const nodes = instrumentAudioNodes[instrumentId];
      if (!nodes) return;
      const state = getLaneState(sectionKey, instrumentId);
      nodes.gain.gain.value = computeRealGain(sectionKey, instrumentId);
      nodes.panner.pan.value = state.pan || 0;
    });
    if (lastChart !== (lastChart = [chartState().volume, chartState().pan].join())) window.Studio936AppBridge?.setChartLevel?.((chartState().volume ?? 0.8) / 0.8, chartState().pan);
  }
  function getOrCreateInstrumentNodes(ctx, sectionKey, instrumentId) {
    if (instrumentAudioNodes[instrumentId]) {
      const nodes = instrumentAudioNodes[instrumentId];
      nodes.gain.gain.value = computeRealGain(sectionKey, instrumentId);
      nodes.panner.pan.value = getLaneState(sectionKey, instrumentId).pan || 0;
      return nodes;
    }
    const gain = ctx.createGain();
    const panner = ctx.createStereoPanner();
    gain.gain.value = computeRealGain(sectionKey, instrumentId);
    panner.pan.value = getLaneState(sectionKey, instrumentId).pan || 0;
    panner.connect(gain);
    gain.connect(window.__studio936MasterBus || ctx.destination);
    const nodes = { gain, panner, sources: new Set() };
    instrumentAudioNodes[instrumentId] = nodes;
    return nodes;
  }
  function groupTakesByInstrument(sectionKey) {
    const groups = {};
    listTakesForSection(sectionKey).forEach(t => {
      const key = t.instrument || 'otro';
      if (!groups[key]) groups[key] = [];
      groups[key].push(t);
    });
    return groups;
  }

  function buildLaneRow(sectionKey, instrumentId, takes, secondsPerBar, sectionMaxWidthPx, sectionStartSec) {
    const info = infoOf(instrumentId);
    const color = colorOf(instrumentId);
    const icon = LANE_ICONS[kindOf(instrumentId)] || LANE_ICONS.otro;
    const row = document.createElement('div');
    row.className = 's936tr-lanerow';
    row.dataset.instrument = instrumentId;
    row.classList.toggle('is-selected', currentInstrument === instrumentId);
    row.style.cursor = 'pointer';
    row.addEventListener('click', (e) => {
      if (e.target.closest('button,input')) return; // silencio, solo o volumen no cambian en qué canal se graba
      const was = currentInstrument; selectLane(instrumentId);
      if (was !== instrumentId) toast('El botón rojo de arriba graba en «' + info.label + '».');
    });
    const label = document.createElement('div');
    label.className = 's936tr-lanelabel';
    const iconSpan = document.createElement('span');
    iconSpan.className = 's936tr-laneicon';
    iconSpan.dataset.name = info.label;
    if (window.Studio936Iconos) iconSpan.append(window.Studio936Iconos.art(artOf(instrumentId))); else iconSpan.textContent = icon;
    iconSpan.style.border = '1px solid ' + color + '99';
    const nameSpan = document.createElement('span');
    nameSpan.className = 's936tr-lanename';
    nameSpan.textContent = info.label;
    nameSpan.style.color = color;
    const track = document.createElement('div');
    track.className = 's936tr-lanetrack';
    track.title = info.label;
    track.dataset.laneKey = sectionKey + '::' + instrumentId;
    track.dataset.secondsPerBar = String(secondsPerBar || 0);
    track.dataset.maxWidthPx = String(sectionMaxWidthPx || 0);
    track.dataset.sectionStartSec = String(sectionStartSec || 0);
    // Owner: "reanudar grabación no inicia con otra entidad en el mismo
    // canal... parece que se vuelve toda loca" -- causa real: el canal
    // SOLO dibujaba takes[0] -- si grababas una segunda vez en el mismo
    // canal, la toma nueva se guardaba bien (el arreglo de tomas crecía
    // de verdad) pero NUNCA se veía, porque siempre se redibujaba la
    // primera toma encima. Ahora se recorre TODO el arreglo de tomas y
    // cada una se dibuja como su propia "entidad" (clipBox) indepen-
    // diente, ubicada en su posición real dentro de la sección
    // (take.startSec - sectionStartSec) -- cada una con su propia forma
    // de onda, sus propias agarraderas de recorte y su propio menú de
    // clic derecho. "track" ya no es una toma, es el CARRIL donde viven
    // todas las de este canal.
    const openCantalo = () => { selectLane(instrumentId); if (panelOf(instrumentId)) { window.Studio936Tambores.open({ key: sectionKey || getCurrentSectionKey() }); return; } window.Studio936Cantalo.open({ lane: instrumentId, key: sectionKey }); };
    track._fill = () => fillTrack(track);
    track.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); selectLane(instrumentId); openTrackMenu(e.clientX, e.clientY, track, { pos: (e.clientX - track.getBoundingClientRect().left) / trackInfo(track).px }); });
    const [muteBtn, soloBtn] = mixButtons(instrumentId);
    const moreWrap = document.createElement('div');
    moreWrap.className = 's936tr-lanemore-wrap';
    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className = 's936tr-lanebtn-lg';
    moreBtn.textContent = '⋮';
    moreBtn.title = 'Entrada de sonido, traer, izquierda/derecha y más';
    // Cántalo tiene un solo lugar: la cabecera del canal, esté vacío o ya grabado.
    let singBtn = null;
    if (canSing(instrumentId)) {
      singBtn = document.createElement('button');
      singBtn.type = 'button';
      singBtn.className = 's936tr-lanebtn-lg is-cantalo';
      const panel = panelOf(instrumentId); // la batería abre su panel; ahí adentro está Cántalo
      singBtn.innerHTML = panel ? DRUMS_SVG : CANTALO_SVG;
      singBtn.setAttribute('aria-label', panel ? 'Hacer la batería' : 'Cántalo');
      singBtn.title = panel ? 'Hacer la batería: con la boca, con un ritmo listo o tocando los tambores' : 'Cántalo: hazlo con la boca y queda aquí con sonido de ' + info.label;
      singBtn.onclick = (e) => { e.stopPropagation(); openCantalo(); };
    }
    const fxBtn = laneBtn('is-fx', (kindOf(instrumentId) === 'guitarra' ? 'Pedales de ' : 'Efectos de ') + info.label + ': agudos, compresor, eco, reverb…', () => window.Studio936Pedales?.open(instrumentId)); fxBtn.innerHTML = FX_SVG;
    window.Studio936Pedales?.light(fxBtn, instrumentId);
    // La voz no se canta con otro sonido: en ese lugar va por dónde entra (Flow 8, micrófono…).
    const tunable = isVoice(instrumentId) && !!window.Studio936Afinar && hasTakes(instrumentId, '', []), jack = tunable ? laneBtn('is-afinar', 'Limpiar y afinar esta voz', () => window.Studio936Afinar.open(instrumentId)) : isVoice(instrumentId) ? laneBtn('', 'Por dónde entra tu voz: Flow 8, micrófono…', () => chooseInput(instrumentId)) : null; if (jack) jack.innerHTML = tunable ? TUNE_SVG : JACK_SVG; // con la voz ya grabada, por dónde entra queda en ⋮
    // Un músico: con qué suena y qué toca, en los dos lugares propios del canal. Los pedales quedan en ⋮.
    const player = isPlayer(instrumentId), soundBtn = player ? laneBtn('is-sound', 'Suena con ' + info.label + '. Cambiar de instrumento', b => window.Studio936Escoger?.sound(b, { title: 'Este canal suena con', manos: true, now: getLaneState('', instrumentId).inst, pick: (id) => setPlayer(instrumentId, { inst: id }), halt: quietNow })) : null, roleBtn = player ? laneBtn('is-role', 'Qué toca ' + info.label + ' y en qué partes', b => askRole(instrumentId, b)) : null;
    if (player) { soundBtn.innerHTML = SWAP_SVG; roleBtn.innerHTML = ROLE_SVG; }
    moreWrap.append(moreBtn);
    moreBtn.onclick = (e) => { e.stopPropagation(); const r = moreBtn.getBoundingClientRect(), was = document.querySelector('.s936tr-clipmenu'); if (was && was._from === moreBtn) { was._close(); return; } openTrackMenu(r.left, r.bottom + 4, track)._from = moreBtn; };
    const line = (...items) => { const d = document.createElement('div'); d.className = 's936tr-lane-line'; d.append(...items.filter(Boolean)); return d; };
    const col = document.createElement('div');
    col.className = 's936tr-lane-col';
    col.append(line(nameSpan), player ? line(muteBtn, soloBtn, roleBtn, soundBtn, moreWrap) : line(muteBtn, soloBtn, singBtn, fxBtn, jack, moreWrap), volumeLine(instrumentId, info.label, color));
    moreBtn.setAttribute('aria-label', moreBtn.title);
    label.append(iconSpan, col);
    row.append(label, track);
    fillTrack(track);
    return row;
  }

  const hasTakes = (instrument, key, mine) => mine.length > 0 || Object.entries(readMetaStore()).some(([k, l]) => !k.includes('__quitada_') && l.some(t => takeInstrument(t) === instrument));

  function buildAddInstrumentControl(sectionKey, laneListEl) {
    const wrap = document.createElement('div');
    wrap.className = 's936tr-laneadd';
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 's936tr-laneaddbtn';
    addBtn.title = 'Agregar instrumento';
    addBtn.textContent = '+';
    const picker = document.createElement('div');
    picker.className = 's936tr-lanepicker';
    picker.style.display = 'none';
    if (R() && window.Studio936Papeles) {
      const b = el('button', 's936tr-addplayer', 'Agregar instrumento'); b.type = 'button'; b.title = 'Tiple, acordeón, gaita, saxo… Escoges el instrumento, si hace acordes, melodía o segunda voz, y en qué partes entra'; b.onclick = (e) => { e.stopPropagation(); picker.style.display = 'none'; askPlayer(addBtn); }; picker.append(b, el('span', 's936tr-addlabel', 'O grábalo tú:'));
    }
    LANE_INSTRUMENTS.forEach(inst => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.art = inst.id; b.dataset.name = inst.id === 'voz' ? 'Voz (puedes agregar varias)' : inst.label; if (!window.Studio936Iconos) b.title = inst.label; // el dibujo grande lo pone js/iconos.js
      b.setAttribute('aria-label', inst.label);
      b.textContent = LANE_ICONS[inst.id] || '🎵';
      b.onclick = (e) => {
        e.stopPropagation();
        picker.style.display = 'none';
        const id = inst.id === 'voz' ? nextVoice() : inst.id;
        currentInstrument = id;
        reserveInstrumentLane(sectionKey, id);
        try { window.dispatchEvent(new CustomEvent('studio936:take-saved', { detail: { sectionKey, instrument: id, reserved: true } })); } catch (_) {}
        toast('🎙️ Canal "' + infoOf(id).label + '" agregado.');
      };
      picker.appendChild(b);
    });
    if (window.Studio936Traer) {
      const f = document.createElement('button'); f.type = 'button'; f.title = 'Traer archivo: audio o MIDI'; f.setAttribute('aria-label', 'Traer archivo'); f.textContent = '📂';
      f.onclick = (e) => { e.stopPropagation(); picker.style.display = 'none'; window.Studio936Traer.open({ key: sectionKey }); }; picker.appendChild(f);
    }
    addBtn.onclick = (e) => { e.stopPropagation(); picker.style.display = picker.style.display === 'none' ? 'flex' : 'none'; if (picker.style.display === 'flex') picker.scrollIntoView({ block: 'nearest' }); };
    wrap.append(addBtn, picker);
    return wrap;
  }

  let _laneDiagnosticShown = false;
  function renderSectionLanes(sectionEl, sectionKey, opts) {
    try {
      if (!sectionEl || !sectionKey) return;
      installStyles();
      const wrap = document.createElement('div');
      wrap.className = 's936tr-lanewrap';
      const hideHeader = !!(opts && opts.hideHeader);
      const rowsBox = document.createElement('div');
      rowsBox.className = 's936tr-lanerows-box';
      if (!hideHeader) {
        // Cambio 513: SIMPLE — un clic en el título esconde/muestra TODO
        // el bloque de canales de golpe (nada de franjas finitas por
        // instrumento, eso fue el intento anterior y no era lo que Val
        // pedía). Reusa el mismo estado global ya existente
        // (lanesCollapsed) para que un solo clic afecte todas las
        // secciones a la vez, útil quering estás practicando y no
        // querés ver las pistas grabadas tapando el Chart.
        const heading = document.createElement('div');
        heading.className = 's936tr-laneheading';
        heading.style.cursor = 'pointer';
        heading.style.userSelect = 'none';
        const label = () => (sheetLanesOpen ? '▼ ' : '▶ ') + 'Canales grabados';
        heading.textContent = label();
        heading.onclick = () => {
          sheetLanesOpen = !sheetLanesOpen;
          document.querySelectorAll('.s936tr-laneheading').forEach(h => { h.textContent = label(); });
          document.querySelectorAll('.s936tr-laneheading + .s936tr-lanerows-box').forEach(b => { b.style.display = sheetLanesOpen ? '' : 'none'; });
        };
        wrap.appendChild(heading);
      }
      const groups = groupTakesByInstrument(sectionKey);
      listReservedInstruments(sectionKey).forEach(instrumentId => { if (!groups[instrumentId]) groups[instrumentId] = []; });
      const hideLabelColumn = !!(opts && opts.hideLabelColumn);
      const secondsPerBar = Number(opts && opts.secondsPerBar) > 0 ? Number(opts.secondsPerBar) : 0;
      // Owner: "se abre como las aguas del mar... queda en la línea de
      // las lyrics" -- ancho máximo real de ESTA sección (en px, 320 por
      // compás) para que la barra EN VIVO de una grabación (ver
      // startRecordTimer) nunca pueda crecer más allá de su propio
      // bloque y desbordarse sobre el de la siguiente sección.
      const sectionMaxWidthPx = Number(opts && opts.sectionBars) > 0 ? Number(opts.sectionBars) * 320 : 0;
      // Owner: "reanudar grabación no inicia con otra entidad en el
      // mismo canal" -- para ubicar CADA toma en su posición real
      // dentro de la sección (y no todas apiladas en el mismo punto),
      // buildLaneRow necesita saber dónde empieza esta sección en
      // segundos absolutos de la canción.
      const sectionStartSec = Number(opts && opts.sectionStartSec) || 0;
      if (!sheetLanesOpen && !hideHeader) rowsBox.style.display = 'none';
      // En la Vista Continua los canales son los mismos, y en el mismo orden, en todas las secciones.
      (hideHeader ? lanesOfSong() : Object.keys(groups)).forEach(instrumentId => {
        const row = buildLaneRow(sectionKey, instrumentId, groups[instrumentId] || [], secondsPerBar, sectionMaxWidthPx, sectionStartSec);
        if (hideLabelColumn) row.classList.add("s936tr-lanerow-continuation");
        rowsBox.appendChild(row);
      });
      if (!hideLabelColumn) rowsBox.appendChild(buildAddInstrumentControl(sectionKey, wrap));
      wrap.appendChild(rowsBox);
      sectionEl.appendChild(wrap);
    } catch (e) {
      console.error('[Studio936TrackRecorder] renderSectionLanes falló:', e);
      if (!_laneDiagnosticShown) { _laneDiagnosticShown = true; toast('⚠️ Línea de pistas no se pudo dibujar: ' + (e && e.message ? e.message : 'error')); }
    }
  }

  function toggle() { if (panelEl && panelEl.style.display !== 'none') closePanel(); else openPanel(); }

  window.addEventListener('studio936:prepare-section-voice-rec', () => { currentInstrument = 'voz'; openPanel(); });
  window.addEventListener('studio936:prepare-section-instrument-rec', () => { currentInstrument = 'guitarra'; openPanel(); });

  mixReady = true;
  window.Studio936TrackRecorder = {
    muteChart: () => { setLane(CHART, { muted: true, solo: false }); paintMix(); try { localStorage.setItem('s936_lane_mix_v1', JSON.stringify(getMix())); } catch (_) {} refreshLivePlaybackGains(''); },
    localAudio: loadLocalAudio, songLanes, songAudio, sortLanes, keepAudio, wav: audioBufferToWavBlob, nextVoice, forgetAudio: (id) => trashTake({ id }),
    recordTarget: () => (tape ? tape.plan || [tape] : window.Studio936Entrada?.expect?.(currentInstrument) || [{ lane: currentInstrument }]).map(x => infoOf(x.lane).label).join(' y '), selectLane,
    laneFx: (id) => getLaneState('', id).fx, setLaneFx: (id, fx) => { getLaneState('', id).fx = fx; try { localStorage.setItem('s936_lane_mix_v1', JSON.stringify(getMix())); } catch (_) {} }, hearLane: toggleLanePreview, hasTakes: (id) => hasTakes(id, '', []), barSeconds: barSec,
    toggle, openPanel, closePanel, renderSectionLanes, buildAddInstrumentControl,
    isLanesCollapsed, toggleAllLaneWraps, setLanesCollapsed,
    setFront, bongosEn: (key) => playersOf().some((id) => { const st = getLaneState('', id), a = R().at(st, key); return R().drum(st.inst) && sounds(id) && a.p && a.p !== 'mias'; }), listening: () => only, listen: setOnly, buildGuideControls, buildChartControls, chartAudible, setGuideInstrument, guideDefault, guideSoundButton, guideInstrument: (key) => { const id = key && R()?.split(key)[1]; return (id && getLaneState('', id).inst) || guideState().inst || 'piano'; }, askPlayer, askRole, addPlayer, setPlayer, tuneWays, players: () => playersOf().map((id) => ({ id, label: infoOf(id).label, inst: getLaneState('', id).inst, papel: getLaneState('', id).papel, en: getLaneState('', id).en })), playerSound: (id, from) => window.Studio936Escoger?.sound(from, { title: 'Este canal suena con', manos: true, now: getLaneState('', id).inst, pick: (x) => setPlayer(id, { inst: x }), halt: quietNow }),
    getCurrentPlaybackSection, listRecordedInstruments, getLaneStateExternal,
    setLaneVolume, setLaneMute, setLanePan,
    startRecording, stopRecording, stopAndSaveTake, rescue, unsure, saveNow: () => tape?.rec.flush?.(), addRenderedTake, addDrums, hasDrums, drumTaps, drumTake: (key) => drumTakes(key)[0] || null, keepOriginal, say: toast, remapSections, getMix, setMix, blockParts, cutBlock, addBlockTake, beginImport, laneTakes, rawBuffer, retune, songBar: (key) => songScale(key).spb, laneInfo, lanesOfSong, getTakeBuffer, drawSlice, undoTracks, guideMuted: () => !sounds(GUIA), setPractice, skipLane: (id) => { skipped = id; }, laneMuted: (id) => !sounds(id), bandQuiet, hearBand, freeBar, takeBar, dropTake, uploadPendingTakes, forgetCloud, emptyTrash,
    listInstruments: () => INSTRUMENTS.map(i => ({ id: i.id, label: i.label })),
    isRecordingActive: isRecordingActiveNow
  };
})();