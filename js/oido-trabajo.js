// El oído, en segundo plano para que la pantalla no se trabe. Recibe audio y compases; devuelve acordes y notas.
importScripts('oido-acordes.js?v=2', 'oido-melodia.js?v=1', 'karaoke-daw.js?v=9', 'pulso.js?v=1');
onmessage = ({ data: d }) => {
  try {
    if (d.op === 'pulso') { // solo el pulso y los acordes de una grabación suelta
      const n = Math.max(...d.parts.map((p) => p.x.length)), x = new Float32Array(n); d.parts.forEach((p) => { for (let i = 0; i < p.x.length; i++) x[i] += p.x[i]; }); const e = self.Studio936Pulso.follow(x); if (!e) return postMessage({ done: true, e: null });
      const m = self.Studio936Pulso.marks(e), bars = Math.floor((m.length - 1) / 2), tune = d.parts.filter((p) => p.kind !== 'mudo'), r = bars && tune.length ? self.Studio936OidoAcordes.chords(tune, { marks: m, bars, bar: 1, lead: 0 }, d.key || null) : null; let was = ''; e.chords = []; (r ? r.half : []).forEach((c, i) => { if (c && c.name !== was) { was = c.name; e.chords.push([Math.round(m[i] * 1e3) / 1e3, c.name]); } }); e.key = r && r.key;
      return postMessage({ done: true, e });
    }
    const A = self.Studio936OidoAcordes, M = self.Studio936OidoMelodia, r = d.parts.length ? A.chords(d.parts, d.grid, d.key) : null, key = d.key || (r && r.key) || { pc: 0, minor: false };
    postMessage({ step: 'acordes' }); let notes = [];
    if (d.voice) {
      const t = M.track(d.voice), sung = M.level(M.sing(M.notes(t), t.pitch, t.step, d.words || [])), waltz = d.waltz == null ? M.threes(sung, d.grid) : d.waltz;
      notes = M.write(sung, { ...d.grid, waltz }, M.snap(key)).filter((n) => n.bar < d.grid.bars);
    }
    postMessage({ done: true, half: r && r.half, key: r && r.key, notes });
  } catch (e) { postMessage({ error: String(e && e.message || e) }); }
};
