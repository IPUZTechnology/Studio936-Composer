// Aparte, para que la pantalla no se trabe: mide cada canal y masteriza. Las cuentas están en js/master-cuentas.js.
importScripts('master-cuentas.js');
self.onmessage = ({ data: d }) => {
  const C = self.MasterCuentas; let r = null, give = [];
  try {
    if (d.op === 'canal') { r = { lufs: C.loudness(d.chans, d.rate), even: C.even(d.chans, d.rate), sings: d.voice ? C.sings(d.chans, d.rate) : null }; give = [r.even.buffer, ...(r.sings ? [r.sings.buffer] : [])]; }
    else if (d.op === 'mide') r = { lufs: C.loudness(d.chans, d.rate), peak: C.db(C.truePeak(d.chans)), bars: C.bars(d.chans, d.bars) };
    else if (d.op === 'master') { r = C.master(d.chans, d.rate, d.how, (part) => self.postMessage({ id: d.id, part })); if (r) { r.bars = C.bars(r.chans, d.bars); give = r.chans.map((x) => x.buffer); } }
    self.postMessage({ id: d.id, r }, give);
  } catch (e) { self.postMessage({ id: d.id, bad: String(e && e.message || e) }); }
};
