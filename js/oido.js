// El oído del estudio: escucha los canales y sugiere los acordes del Chart, y escribe la melodía cantada con su letra.
// Lo usan «Abrir en el DAW» de un karaoke (js/karaoke-daw.js) y «Oír mis canales» del Chart. Las cuentas están en oido-acordes.js y oido-melodia.js.
// Regla de la casa: lo que la persona puso o corrigió no se toca nunca. Un acorde es «sugerido» solo mientras siga igual a como se oyó.
(function (root) {
  'use strict';
  const N = () => root.Studio936Compas?.n?.() || 4; // negras por compás: cuatro, o tres en el bambuco y el pasillo
  const RATE = 11025, HARMONY = /^(guitarra|piano|tecladomidi|saxo|violin|otro|ukelele|organo|sinte)/;
  // ¿Sigue siendo solo una sugerencia? h: lo que se oyó ahí. name: el acorde que hay ahora. maps: las digitaciones guardadas en ese tiempo.
  const isLoose = (h, name, maps) => !!h && !h.ok && h.n === name && !Object.values(maps || {}).some(Boolean);
  // Corta el resultado por secciones. half: dos por compás. parts: [{ section, from, bars }]. now: lo que ya hay { beats, rhythm, voicings, heard } y base(section, bar).
  function lay(half, parts, now) {
    const out = { beats: { ...now.beats }, rhythm: { ...now.rhythm }, voicings: now.voicings || {}, heard: { ...now.heard } }, seen = new Set(); let put = 0, kept = 0;
    parts.forEach((p) => {
      if (seen.has(p.section)) return; seen.add(p.section); const B = { ...out.beats[p.section] }, R = { ...out.rhythm[p.section] }, H = { ...out.heard[p.section] }, V = out.voicings[p.section] || {};
      for (let b = 0; b < p.bars; b++) {
        const k = Array.from({ length: N() }, (_, t) => b + '_' + t), name = (t) => B[k[t]] || (t ? '' : now.base ? now.base(p.section, b) : '');
        // Es de la persona si no viene del oído, si lo cambió o lo borró, si le hizo su digitación o su ritmo, o si ya dijo que está bien.
        const mine = k.some((q, t) => (name(t) || H[q]) && !(isLoose(H[q], name(t), V[q]) && (R[q] || 'hit') === 'hit')); if (mine) { kept++; continue; }
        const one = half[(p.from + b) * 2], two = half[(p.from + b) * 2 + 1], a = one || two; if (!a) continue; k.forEach((q) => { delete B[q]; delete R[q]; delete H[q]; });
        const set = (q, c) => { B[q] = c.name; R[q] = 'hit'; H[q] = { n: c.name, o: c.others, s: Math.round(c.sure * 100) / 100 }; put++; }; set(k[0], a); [1, 2, 3].forEach((t) => { R[k[t]] = 'hold'; }); if (one && two && two.name !== one.name) set(k[2], two);
      }
      if (Object.keys(B).length) { out.beats[p.section] = B; out.rhythm[p.section] = R; } if (Object.keys(H).length) out.heard[p.section] = H;
    });
    return { ...out, put, kept };
  }
  // Las notas, cada una en su parte. parts: [{ key, from, bars }].
  function staff(notes, parts) { const out = {}; parts.forEach((p) => { const l = notes.filter((n) => n.bar >= p.from && n.bar < p.from + p.bars).map((n) => ({ ...n, bar: n.bar - p.from, duration: Math.min(n.duration, (p.bars - (n.bar - p.from)) * N() - n.beat) })); if (l.length) out[p.key] = { notes: l }; }); return out; }
  const API = { isLoose, lay, staff }; if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }

  // job: { parts, grid, key, voice, words, lang, waltz }
  function hear(job, tell) {
    const split = root.Studio936Letra?.split || ((w) => [w]), pieces = root.Studio936OidoMelodia.pieces, words = (job.words || []).map((w) => ({ a: w.a, b: w.b, t: w.t, s: pieces(w.t, split, job.lang) }));
    return new Promise((ok, no) => { const w = new Worker('js/oido-trabajo.js?v=2'), end = (f, v) => { w.terminate(); f(v); }; w.onerror = (e) => end(no, new Error(e.message || 'oido')); w.onmessage = ({ data: d }) => { if (d.done) end(ok, d); else if (d.error) end(no, new Error(d.error)); else tell?.(d.step); }; w.postMessage({ ...job, words }); });
  }
  // El pulso de una grabación, aunque se mueva, y sus acordes. parts: [{ x a 11025 Hz, kind }]. Devuelve { bpm, beats, first, meter, steady, sure, chords: [[segundo, acorde]], key } o null.
  const follow = (parts, key) => new Promise((ok, no) => { const w = new Worker('js/oido-trabajo.js?v=2'), end = (f, v) => { w.terminate(); f(v); }; w.onerror = (e) => end(no, new Error(e.message || 'oido')); w.onmessage = ({ data: d }) => { if (d.done) end(ok, d.e); else if (d.error) end(no, new Error(d.error)); }; w.postMessage({ op: 'pulso', parts, key }, parts.map((p) => p.x.buffer)); });
  // Cambia el tamaño del audio a la frecuencia de trabajo, en mono y en su lugar de la canción. hits: [{ buffer, at, from, dur }].
  async function flat(hits, total, rate) { const c = new OfflineAudioContext(1, Math.max(1, Math.ceil(total * rate)), rate); hits.forEach((h) => { const s = c.createBufferSource(); s.buffer = h.buffer; s.connect(c.destination); s.start(h.at, h.from, h.dur); }); return (await c.startRendering()).getChannelData(0); }
  // En inglés y en español se parten distinto las sílabas; si nadie dijo el idioma, lo dicen las palabras más comunes.
  const tongue = (words) => { let en = 0, es = 0; words.forEach((w) => { const t = w.t.toLowerCase().replace(/[^a-záéíóúñ']/g, ''); if (/^(the|and|you|my|is|to|of|it|me|in|we|i'm|don't|for|that|this|with|your|are)$/.test(t)) en++; if (/^(que|de|la|el|y|en|mi|un|una|no|te|se|por|con|lo|los|las|es|tu|si|como)$/.test(t)) es++; }); return en > es ? 'en' : 'es'; };

  const STORES = { beats: 's936_chart_beats_v1', rhythm: 's936_chart_rhythm_v1', voicings: 's936_chart_voicings_v1', heard: 's936_chart_heard_v1' }, NOTES = 's936_section_pentagram_v1', read = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_) { return {}; } };
  const redraw = () => { root.dispatchEvent(new CustomEvent('studio936:section-chords-updated', { detail: { full: true } })); root.dispatchEvent(new CustomEvent('studio936:guide-changed', { detail: {} })); };
  // «Oír mis canales»: la canción abierta, con lo que tenga grabado o traído.
  // La clave que ya tiene la canción ayuda a decidir entre dos acordes parecidos.
  const clave = () => { const s = document.getElementById('s936KeySelect'); return s && s.selectedIndex >= 0 ? { pc: s.selectedIndex, minor: /m$/.test(s.selectedOptions[0].textContent) } : null; };
  let busy = false;
  async function listen() {
    const T = root.Studio936TrackRecorder, C = root.Studio936SuiteProChart, say = root.Studio936Tono.say; if (busy || !T || !C) return; busy = true;
    try {
      const spans = C.getSongSectionBoundaries(), total = spans.length ? spans[spans.length - 1].endSec : 0, bpm = Number(root.Studio936AppBridge.getBpm()) || 95, bar = N() * 60 / bpm, lanes = T.songLanes(spans.map((s) => ({ key: s.instanceKey, at: s.startSec, dur: s.endSec - s.startSec })), true).lanes, use = lanes.filter((l) => HARMONY.test(l.id) || /^(bajo|voz)/.test(l.id));
      if (!use.length) { say(['No hay nada que oír todavía', 'Graba o trae una guitarra, un piano, un bajo o una voz, y de ahí saco los acordes.']); return; }
      say(['Oyendo tus canales…', 'Puedes seguir mirando la canción mientras tanto.'], ' '); const parts = []; let voice = null, words = [], lead = null, words0 = null;
      for (const l of use) {
        const hits = []; for (const h of l.hits) { const buffer = await T.getTakeBuffer(h.take); if (buffer) hits.push({ ...h, buffer, dur: Math.min(h.dur, buffer.duration - h.from) }); } if (!hits.length) continue;
        if (/^voz/.test(l.id)) { if (voice) continue; voice = await flat(hits, total, 16000); const src = /^karaoke_(.+)_\d+$/.exec(hits[0].take.audio || ''), song = src && await root.Studio936KaraokeDaw?.song(src[1]).catch(() => null); if (song?.lines?.length) { lead = hits[0].at - hits[0].from; words0 = song.lines.flatMap((x) => x.words); words = words0.map((w) => ({ ...w, a: w.a + lead, b: w.b + lead })); } }
        else parts.push({ x: await flat(hits, total, RATE), kind: /^bajo/.test(l.id) ? 'bajo' : /canci[oó]n|m[uú]sica|mezcla/i.test(l.label) ? 'todo' : 'armonia' });
      }
      const all = read(NOTES), empty = !Object.values(all).some((s) => s?.notes?.length), harmony = parts.some((p) => p.kind !== 'bajo') ? parts : []; if (!harmony.length && !(voice && empty)) { say(['No alcancé a sacar los acordes', 'Necesito oír una guitarra, un piano u otro instrumento que toque acordes.']); return; }
      const grid = { lead: 0, bar, bars: Math.round(total / bar) }, r = await hear({ parts: harmony, grid, voice: empty ? voice : null, words, lang: tongue(words), key: clave() });
      const back = [...Object.values(STORES), NOTES].map((k) => [k, localStorage.getItem(k)]), P = spans.map((s) => ({ section: s.section, key: s.instanceKey, from: Math.round(s.startSec / bar), bars: s.bars })), base = {}; C.guide.bars().forEach((b) => { if (!b.filler) base[b.section + '/' + b.bar] = b.chords.find((c) => !c.beat)?.name || ''; });
      const now = Object.fromEntries(Object.entries(STORES).map(([k, key]) => [k, read(key)])), was = Object.values(now.beats).some((s) => Object.values(s || {}).some(Boolean)), l = r.half ? lay(r.half, P, { ...now, base: (s, b) => base[s + '/' + b] || '' }) : { put: 0, kept: 0 }, notes = r.notes.length ? staff(r.notes, P) : null;
      try { if (r.half) Object.entries(STORES).forEach(([k, key]) => localStorage.setItem(key, JSON.stringify(l[k]))); if (notes) localStorage.setItem(NOTES, JSON.stringify({ ...all, ...notes })); } catch (_) { back.forEach(([k, v]) => { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); }); say(['No hay espacio en este navegador', 'Tu canción quedó como estaba.']); return; }
      if (l.put && !was) T.muteChart?.(); redraw();
      const text = [l.put && (l.put + (l.put === 1 ? ' acorde sugerido' : ' acordes sugeridos')), notes && 'la melodía de la voz, en silencio' + (words.length ? ', con su letra' : '')].filter(Boolean).join(' y ');
      say([text ? 'Listo: ' + text : 'No encontré nada nuevo', (l.kept ? (l.kept === 1 ? 'No toqué el compás que ya era tuyo. ' : 'No toqué los ' + l.kept + ' compases que ya eran tuyos. ') : '') + (l.put ? 'Los sugeridos salen en amarillo: toca ✓ si están bien, o el acorde para cambiarlo.' : '')], '', text ? () => { back.forEach(([k, v]) => { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); }); redraw(); root.Studio936Tono.close(); } : null);
    } catch (e) { console.warn('[Oído]', e); say(['No pude oír los canales', 'Tu canción quedó como estaba. Prueba otra vez.']); } finally { busy = false; }
  }
  // Lo que se sacó al abrir un karaoke, para contarlo en una frase.
  const summary = (m) => { const l = [m.acordes && (m.acordes === 1 ? '1 acorde sugerido' : m.acordes + ' acordes sugeridos'), m.melodia && (m.letra ? 'la melodía con su letra' : 'la melodía de la voz')].filter(Boolean); return (l.length ? ', ' + l.join(' y ') + ' (en silencio)' : '') + '.'; };
  root.Studio936Oido = { ...API, hear, follow, flat, listen, tongue, summary };
})(typeof window !== 'undefined' ? window : globalThis);
