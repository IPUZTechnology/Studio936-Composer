// Limpiar y afinar, en segundo plano para que la pantalla no se trabe. Guarda el audio la primera vez; después solo llegan los cambios.
importScripts('../cantalo/detector.js?v=8', 'afinar-cuentas.js?v=2', 'limpiar-cuentas.js?v=1');
const kept = new Map();
onmessage = ({ data: d }) => {
  try {
    const A = self.Studio936AfinarCuentas, L = self.Studio936LimpiarCuentas;
    if (d.op === 'hear') { let ear; const mono = d.channels.length < 2 ? d.channels[0] : d.channels[0].map((v, i) => (v + d.channels[1][i]) / 2), r = A.hear(mono, d.rate, self.CantaloDetector); ear = L.listen(d.channels, d.rate, r.midi); kept.set(d.unit, { channels: d.channels, rate: d.rate, midi: r.midi, bins: ear.bins, was: -1, hushed: null }); postMessage({ job: d.job, midi: r.midi, notes: r.notes, breaths: L.breaths(ear, r.midi), noise: ear.noise, still: ear.still }); }
    // Primero se limpia y después se afina. El ruido ya restado se guarda: mover una nota o una respiración no lo repite.
    if (d.op === 'sing') {
      const k = kept.get(d.unit), noise = d.clean && k.bins && d.clean.noise >= .02 ? d.clean.noise : 0; if (k.was !== noise) { k.hushed = noise ? L.hush(k.channels, k.bins, noise) : k.channels; k.was = noise; }
      let channels = d.clean ? L.lower(k.hushed, k.rate, d.clean.breaths) : k.channels; const shift = d.notes.some((q) => q.to != null) ? A.curve(k.midi, d.notes, d.robot) : null; if (shift) channels = A.sing(channels, k.rate, k.midi, shift); if (channels === k.channels || channels === k.hushed) channels = channels.map((c) => c.slice());
      postMessage({ job: d.job, shift, channels }, channels.map((c) => c.buffer));
    }
  } catch (e) { postMessage({ job: d.job, error: String(e && e.message || e) }); }
};
