// Afinar, en segundo plano para que la pantalla no se trabe. Guarda el audio la primera vez; después solo llegan los cambios.
importScripts('../cantalo/detector.js?v=8', 'afinar-cuentas.js?v=1');
const kept = new Map();
onmessage = ({ data: d }) => {
  try {
    const A = self.Studio936AfinarCuentas;
    if (d.op === 'hear') { const mono = d.channels.length < 2 ? d.channels[0] : d.channels[0].map((v, i) => (v + d.channels[1][i]) / 2), r = A.hear(mono, d.rate, self.CantaloDetector); kept.set(d.unit, { channels: d.channels, rate: d.rate, midi: r.midi }); postMessage({ job: d.job, midi: r.midi, notes: r.notes }); }
    if (d.op === 'sing') { const k = kept.get(d.unit), shift = A.curve(k.midi, d.notes, d.robot), channels = A.sing(k.channels, k.rate, k.midi, shift); postMessage({ job: d.job, shift, channels }, channels.map((c) => c.buffer)); }
  } catch (e) { postMessage({ job: d.job, error: String(e && e.message || e) }); }
};
