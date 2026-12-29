// El oído de la batería: escucha el canal grabado mientras suena y dice qué tambor se tocó, para que el dibujo lo muestre.
// Se le da el espectro de cada cuadro (en dB, como lo entrega el navegador) y devuelve los golpes. Se prueba en pruebas/oido-bateria.prueba.js.
(function (root) {
  'use strict';
  // Dónde vive cada pieza: el golpe grave del bombo, el cuerpo de los tambores, los resortes del redoblante y el brillo de los platillos.
  const BANDS = { sub: [40, 90], low: [90, 140], deep: [140, 220], body: [220, 400], mid: [400, 2500], wire: [2500, 8000], air: [8000, 14000] }, NAMES = Object.keys(BANDS);
  const db = (p) => 10 * Math.log10(p + 1e-12), PAST = 4, WAIT = { kick: .11, snare: .1, tom: .085, plate: .075 };
  // rate: muestras por segundo; size: el tamaño del análisis (fftSize).
  function ear(rate, size) {
    const step = rate / size, cut = NAMES.map((n) => [Math.max(1, Math.round(BANDS[n][0] / step)), Math.max(2, Math.round(BANDS[n][1] / step))]), past = NAMES.map(() => []), peak = NAMES.map(() => -60), last = { kick: -9, snare: -9, tom: -9, plate: -9, crash: -9 };
    let was = null, seen = 0, plates = [], ring = null, top = -60, doubt = null, thump = null;
    return function hear(spectrum, t) {
      const now = {}, rise = {}, loud = {}, out = [], gap = was === null ? .016 : Math.min(.1, Math.max(0, t - was)); if (was !== null && t <= was) return out; if (was !== null && t - was > .25) { past.forEach((p) => p.length = 0); seen = 0; } was = t; seen++;
      NAMES.forEach((n, b) => {
        let s = 0; for (let i = cut[b][0]; i < cut[b][1]; i++) s += 10 ** (Math.max(-140, spectrum[i]) / 10); const v = db(s), p = past[b];
        now[n] = v; rise[n] = p.length ? v - Math.min(...p) : 0; peak[b] = Math.max(v, peak[b] - gap * .8); loud[n] = v - peak[b]; p.push(v); if (p.length > PAST) p.shift();
      });
      if (seen < 3) return out; const free = (id) => t - last[id] > WAIT[id], hit = (id, lane) => { last[id] = t; out.push(lane); };
      // El bombo manda abajo. Un tambor de piso también suena grave, pero trae cuerpo: un cuadro después se sabe.
      if (thump) { const body = Math.max(thump.body, now.body), sub = Math.max(thump.sub, now.sub), deep = Math.max(thump.deep, now.deep), knock = Math.max(thump.knock, rise.mid, rise.body); thump = null; if (body < sub + (doubt ? -3 : 1) && deep < sub + 6 && knock > 5) hit('kick', 'kick'); }
      else if (rise.sub > 9 && loud.sub > -14 && now.sub > now.low - 7 && free('kick')) thump = { ...now, knock: Math.max(rise.mid, rise.body) };
      // Redoblante o tom: los dos suenan en el cuerpo. El tom se queda cantando; al redoblante lo tapan sus resortes.
      const drum = Math.max(now.deep, now.body), up = Math.max(rise.deep, rise.body); top = Math.max(drum, top - gap * .8);
      if (doubt) {
        const d = doubt; d.body = Math.max(d.body, now.body); d.deep = Math.max(d.deep, now.deep); d.wire = Math.max(d.wire, now.wire); d.sub = Math.max(d.sub, now.sub); d.low = Math.max(d.low, now.low); d.up = Math.max(d.up, up); d.crack = Math.max(d.crack, rise.mid);
        if (!--d.wait) { doubt = null; const kicked = t - last.kick < .06;
          if (now.deep > now.wire + 10) { if (!kicked && t - last.snare > .16 && d.deep > d.sub - 1 && d.up > 9 && Math.max(d.deep, d.body) > top - 8 && d.crack > 5) hit('tom', now.sub > now.deep - 12 || now.low > now.deep - 2 ? 'tomLow' : d.body > d.deep - 4 ? 'tomHigh' : 'tomMid'); }
          else if (d.wire > Math.max(d.body, d.deep) - 17 && d.body > d.deep - 8 && (!kicked || d.body > d.sub - 6)) hit('snare', 'snare'); }
      } else if (up > 7 && drum > top - 14 && free('snare') && free('tom')) doubt = { ...now, wait: 2, up, crack: rise.mid };
      // Los platillos: el golpe se muestra en el hi-hat; si es más fuerte que los demás y se queda sonando, era el crash.
      if (ring && t - ring.t > .1) { if (now.wire > ring.usual + 5 && now.wire > ring.top - 5 && now.wire > now.body + 3 && t - last.crash > .4) hit('crash', 'crash'); ring = null; }
      if (rise.air > 7 && loud.air > -22 && now.air > drum - 27 && free('plate')) {
        const usual = plates.slice().sort((x, y) => x - y)[plates.length >> 1] ?? -60; plates.push(now.wire); if (plates.length > 24) plates.shift(); hit('plate', 'hatClosed'); ring = { t, top: now.wire, usual };
      } else if (ring) ring.top = Math.max(ring.top, now.wire);
      return out;
    };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { ear }; return; }
  // Escucha los canales de batería (js/suite-pro-track-recorder.js, drumTaps) y avisa cada golpe. Hay que llamarlo en cada cuadro; close() lo suelta.
  function listen(hit) {
    const taps = new Map(); return {
      look(ids) {
        const nodes = root.Studio936TrackRecorder?.drumTaps?.() || []; for (const [n, t] of taps) if (!nodes.some((x) => x.node === n && ids.includes(x.id))) { try { n.disconnect(t.an); } catch (_) {} taps.delete(n); }
        nodes.forEach(({ id, node }) => { if (!ids.includes(id)) return; let t = taps.get(node); if (!t) { const an = node.context.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0; node.connect(an); taps.set(node, t = { an, data: new Float32Array(an.frequencyBinCount), hear: ear(node.context.sampleRate, 1024) }); } t.an.getFloatFrequencyData(t.data); t.hear(t.data, node.context.currentTime).forEach(hit); });
      },
      close() { for (const [n, t] of taps) { try { n.disconnect(t.an); } catch (_) {} } taps.clear(); }
    };
  }
  root.Studio936OidoBateria = { ear, listen };
})(typeof window !== 'undefined' ? window : globalThis);
