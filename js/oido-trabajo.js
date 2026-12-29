// El oído, en segundo plano para que la pantalla no se trabe. Recibe audio y compases; devuelve acordes y notas.
importScripts('oido-acordes.js?v=1', 'oido-melodia.js?v=1');
onmessage = ({ data: d }) => {
  try {
    const A = self.Studio936OidoAcordes, M = self.Studio936OidoMelodia, r = d.parts.length ? A.chords(d.parts, d.grid, d.key) : null, key = d.key || (r && r.key) || { pc: 0, minor: false };
    postMessage({ step: 'acordes' }); let notes = [];
    if (d.voice) {
      const t = M.track(d.voice), sung = M.level(M.sing(M.notes(t), t.pitch, t.step, d.words || [])), waltz = d.waltz == null ? M.threes(sung, d.grid) : d.waltz;
      notes = M.write(sung, { ...d.grid, waltz }, M.snap(key)).filter((n) => n.bar < d.grid.bars);
    }
    postMessage({ done: true, half: r && r.half, key: r && r.key, notes });
  } catch (e) { postMessage({ error: String(e && e.message || e) }); }
};
