// La puerta de «Registrar la canción» (registrar/). Se abre desde «Exportar». Aquí se lee la canción abierta, se guarda con ella lo que la persona escribe y se arma el MP3.
// Se guarda en project.registro: viaja con la canción a la Librería, a la nube y al archivo del proyecto. Ni la cédula ni el certificado se piden.
(function (root) {
  'use strict';
  const V = '?v=1'; let loading = null, isOpen = false, back = null;
  const B = () => root.Studio936AppBridge, T = () => root.Studio936TrackRecorder, P = () => root.Studio936Pentagram, E = () => root.Studio936SuiteProChart.practice;
  const load = () => loading || (loading = new Promise((ok, no) => {
    const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = 'registrar/registrar.css' + V; js.src = 'registrar/app.js' + V; css.onload = () => document.head.append(js); js.onload = ok; css.onerror = js.onerror = () => { css.remove(); js.remove(); loading = null; no(new Error('red')); }; document.head.append(css);
  }));
  // Los acordes de una parte, compás por compás: [[{ t, at }]], con at en doceavos de negra. El mismo nombre no se repite dentro del compás.
  function acordes(steps, bars) { const out = Array.from({ length: bars }, () => []); steps.forEach((s) => { const l = out[s.bar], n = s.chord || ''; if (l && n && l[l.length - 1]?.t !== n) l.push({ t: n, at: s.beat * 12 }); }); return out; }
  const frase = (words) => words.map((w) => w.text + (w.join ? '' : ' ')).join('').replace(/[\s_‿]+/g, ' ').trim();
  // La canción en su tono, aunque en Practicar esté subida o bajada. De una parte que se repite, la primera vuelta.
  function song() {
    const was = E().tone(); E().tone(0); let S; try { S = root.Studio936Practica.sheet(); } finally { E().tone(was); } const parts = [], words = [];
    P().parts().forEach((p) => {
      const all = S.steps.map((s, i) => ({ ...s, i })).filter((s) => s.instance === p.key); if (!all.length) return; const mine = all.filter((s) => s.sectionRepeatTurn === all[0].sectionRepeatTurn), turns = new Set(all.map((s) => s.sectionRepeatTurn)).size, bars = Math.max(p.bars || 0, ...mine.map((s) => s.bar + 1)), label = p.label + (turns > 1 ? ' (' + turns + ' veces)' : ''), a = mine[0].i, z = mine[mine.length - 1].i + 1;
      parts.push({ label, bars, notes: P().getNotes(p.key) || [], chords: acordes(mine, bars) }); const lines = S.lines.filter((l) => l.at >= a && l.at < z).map((l) => frase(l.words)).filter(Boolean); if (lines.length) words.push({ label, lines });
    });
    const key = root.Studio936Tono.now() || { root: 0 }, who = B().getAuthor?.() || '', c = root.Studio936Compas.ahora();
    return { title: String(B().getTitle?.() || '').trim(), author: who === 'Autor no definido' ? '' : who, style: document.getElementById('styleSelect')?.selectedOptions[0]?.textContent.trim() || 'Sin definir', year: new Date().getFullYear(), key: { ...key, flats: root.Studio936Tono.flats(key) }, compas: { id: c.id, n: c.n, pulso: c.pulso / 4 }, parts, words };
  }
  // La grabación en MP3: la misma canción que sale en «La canción completa».
  async function mp3(job, tell) {
    const X = root.Studio936Exportar, plan = X.plan(), notes = await X.ready(plan), b = await X.render(plan, null, job, (f) => tell(f * .7)); if (job.off) throw new Error('cancelado');
    const L = new Float32Array(b.getChannelData(0)), R = new Float32Array(b.getChannelData(1)); let top = 0; for (const c of [L, R]) for (let i = 0; i < c.length; i++) top = Math.max(top, Math.abs(c[i])); if (top < .0005) throw new Error('muda'); const g = Math.min(4, .89 / top); for (const c of [L, R]) for (let i = 0; i < c.length; i++) c[i] *= g;
    const blob = await new Promise((ok, no) => { const w = new Worker(new URL('libreria/mp3-trabajo.js?v=1', document.baseURI)); job.stop = () => { w.terminate(); no(new Error('cancelado')); }; w.onmessage = ({ data }) => { if (data.part !== undefined) return tell(.7 + data.part * .3); w.terminate(); data.mp3 ? ok(new Blob(data.mp3, { type: 'audio/mpeg' })) : no(new Error('mp3')); }; w.onerror = () => { w.terminate(); no(new Error('mp3')); }; w.postMessage({ L, R, rate: b.sampleRate }, [L.buffer, R.buffer]); });
    return { blob, notes };
  }
  const S = {
    song, mp3, zip: (files) => root.Studio936Exportar.zip(files), leave: close,
    saved() { let r = null; B().changeSong((p) => { r = p.registro ? JSON.parse(JSON.stringify(p.registro)) : null; }, true); return r; },
    save(d) { B().changeSong((p) => { p.registro = d; }); },
    melody() { close(); P().openBigEditor(null, 0, null); }
  };
  function close() { if (!isOpen) return; isOpen = false; root.Studio936RegistrarApp?.close(); if (back?.isConnected) back.focus({ preventScroll: true }); back = null; }
  async function open() {
    if (isOpen || !B() || !P() || !root.Studio936SuiteProChart?.practice) return; if (T()?.isRecordingActive?.()) return T().say?.('Termina de grabar y después registra la canción.');
    isOpen = true; back = document.activeElement; root.Studio936SuiteProChart.stopChartRhythmConsole?.({}); B().stopPlayback?.();
    try { await load(); if (isOpen) root.Studio936RegistrarApp.open(S); } catch (e) { console.warn('[Registrar]', e); isOpen = false; T()?.say?.('No pude abrir esta parte. Revisa el internet y prueba otra vez.'); }
  }
  root.Studio936Registrar = { open, close, isOpen: () => isOpen, song };
})(window);
