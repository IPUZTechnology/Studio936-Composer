// Preparar los canales del Estudio, en segundo plano: oye qué le pasa a cada uno y lo arregla. Nunca cambia la grabación: devuelve otra.
importScripts('../cantalo/detector.js?v=8', 'afinar-cuentas.js?v=3', 'limpiar-cuentas.js?v=1', 'preparar-cuentas.js?v=1', 'editar-cuentas.js?v=1');
const P = self.PrepararCuentas, A = self.Studio936AfinarCuentas, L = self.Studio936LimpiarCuentas, C = self.EditarCuentas, kept = new Map();

// d: { unit, channels, rate, kind: 'voz' | 'bateria' | 'otro', tune, key, spans, lead }
function hear(d) {
  const x = P.mono(d.channels), voice = d.kind === 'voz', full = L.levels(x, d.rate, Math.floor(x.length / (d.rate * .01))); let midi, notes = [];
  if (voice) { const r = A.hear(x, d.rate, self.CantaloDetector); midi = r.midi; notes = r.notes; const sung = notes.map((n) => ({ start: n.a * .01, dur: (n.b - n.a) * .01, pitch: n.pitch })), to = A.aim(sung, d.tune, d.key, d.tune.length && A.follows(sung, d.tune) ? 'melodia' : 'clave'); notes = notes.map((n, i) => ({ ...n, to: to[i], id: d.unit + '@' + n.a })); }
  else { let top = 0; for (const v of full.all) if (v > top) top = v; midi = Float32Array.from(full.all, (v) => (v > top * .12 ? 60 : 0)); }
  const k = { channels: d.channels, rate: d.rate, voice, midi, notes, key: d.key, bins: null, body: 0, hum: null, late: [], washed: null, was: '' }, r = { noise: null, breaths: [], off: [], hiss: [], hum: null, clip: P.clipped(d.channels, d.rate), late: [] };
  if (d.kind !== 'bateria') {
    // El cuarto se oye sin los huecos entre toma y toma.
    const c = P.dense(d.channels, d.rate), short = new Float32Array(Math.floor(c.size / (d.rate * .01))); let at = 0; for (const [p, q] of c.keep) { for (let i = 0; i < (q - p) / (d.rate * .01); i++) { const to = Math.floor(at / (d.rate * .01)) + i; if (to < short.length) short[to] = midi[Math.min(midi.length - 1, Math.floor(p / (d.rate * .01)) + i)]; } at += q - p; }
    if (short.length > 60) { k.hum = r.hum = P.hum(c.channels, d.rate); const e = L.listen(c.channels, d.rate, short); k.bins = e.bins; r.noise = e.noise; if (voice) { const ear = { ...e, levels: full }; k.breaths = r.breaths = L.breaths(ear, midi); } }
  }
  if (voice) { r.off = notes.filter((n) => n.to != null && !A.near(n, n.to)).map((n) => ({ a: n.a, b: n.b })); r.sung = notes.length; const h = P.hiss(d.channels, d.rate); r.hiss = h.list; k.body = h.body; if (d.lead) k.late = r.late = P.late(d.lead, d.channels, d.rate, d.spans); }
  kept.set(d.unit, k); return r;
}

// own: las notas movidas a mano, { id: { to, vib, vol } }. Mandan sobre el afinador: esa nota va a donde se puso, con su vibrato y su volumen.
const handed = (notes, own) => notes.map((q) => { const o = own[q.id]; return o ? { ...q, ...(o.to == null ? {} : { to: o.to + (q.up || 0), own: true }), hold: o.vib === 50 && o.to == null ? undefined : o.vib / 50, vol: o.vol } : q; });
// how: { noise, hum, air, ess, tune, time } de 0 a 1, voice: uno de P.VOICES, choir: coros hechos con la misma voz.
function mend(k, how, tell, own = {}) {
  const notes = handed(k.notes, own), mine = notes.some((q) => q.own || q.hold != null);
  const n = k.bins ? how.noise : 0, h = k.hum ? how.hum : 0, was = n + '|' + h; if (k.was !== was) { k.washed = L.hush(P.unhum(k.channels, k.rate, k.hum?.base, h), k.bins, n); k.was = was; } tell(.35);
  let x = k.washed; if (k.voice) {
    x = L.lower(x, k.rate, (k.breaths || []).map((b) => ({ ...b, g: 1 - how.air }))); x = P.soften(x, k.rate, how.ess, k.body); tell(.45);
    const v = P.VOICES[how.voice] || {}, robot = v.flat ? 1 : how.tune, moves = mine || (robot >= .02 && notes.some((q) => q.to != null)), shift = moves ? A.curve(k.midi, robot >= .02 ? notes : notes.map((q) => (q.own ? q : { ...q, to: null })), robot) : new Float32Array(k.midi.length); if (moves || v.body) x = A.sing(x, k.rate, k.midi, shift, (p) => tell(.45 + p * .25), v.body || 1);
    const vols = notes.filter((q) => q.vol != null && q.vol !== 50).map((q) => ({ a: q.a, b: q.b, g: C.loud(q.vol) })); if (vols.length) x = C.level(x, k.rate, vols);
    if (v.radio) x = P.radio(x, k.rate);
    const extra = []; if (v.twin) for (const [s, pan, wait] of [[-.13, -.75, .019], [.12, .75, .027]]) extra.push([A.sing([P.mono(x)], k.rate, k.midi, new Float32Array(k.midi.length).fill(s))[0], .5, pan, wait]);
    // Los coros: la misma voz, una tercera arriba y otra abajo, dentro de la clave.
    if (how.choir && k.key && k.notes.length) { const own = P.mono(x), tuned = robot >= .02; for (const [dir, pan, wait] of [[1, -.6, .021], [-1, .6, .029]]) { const to = k.notes.map((q) => ({ ...q, pitch: tuned && q.to != null ? q.to : q.pitch, to: q.to == null ? null : P.third(q.to, k.key, dir) })), s = new Float32Array(k.midi.length); to.forEach((q) => { if (q.to != null) for (let i = q.a; i < q.b; i++) s[i] = q.to - q.pitch; }); const line = A.sing([own], k.rate, k.midi, s)[0]; for (let i = 0; i < line.length; i++) { const f = Math.min(s.length - 1, Math.floor(i / (k.rate * .01))); if (!k.midi[f]) line[i] *= .35; } extra.push([line, .42, pan, wait]); } }
    tell(.9); if (extra.length) { const base = x.length > 1 ? x : [x[0], x[0]], out = [Float32Array.from(base[0]), Float32Array.from(base[1])]; extra.forEach(([y, g, pan, wait]) => P.push(out, y, g, pan, Math.round(wait * k.rate))); x = out; }
    x = P.move(x, k.rate, k.late, how.time);
  }
  return x === k.channels || x === k.washed ? x.map((c) => c.slice()) : x;
}
onmessage = ({ data: d }) => {
  try {
    if (d.op === 'oye') postMessage({ id: d.id, r: hear(d) });
    else if (d.op === 'arregla') { const r = mend(kept.get(d.unit), d.how, (part) => postMessage({ id: d.id, part }), d.notes); postMessage({ id: d.id, r }, r.map((c) => c.buffer)); }
    else if (d.op === 'guarda') { kept.set(d.unit, { channels: d.channels, rate: d.rate, voice: false, midi: new Float32Array(Math.floor(d.channels[0].length / (d.rate * .01))), notes: [], key: null, bins: null, body: 0, hum: null, late: [], washed: null, was: '' }); postMessage({ id: d.id, r: null }); }
    else if (d.op === 'corta') { kept.set(d.unit, C.cut(d, kept, A.sing)); postMessage({ id: d.id, r: null }); }
    else if (d.op === 'notas') { const k = kept.get(d.unit); postMessage({ id: d.id, r: k ? { midi: k.midi, notes: k.notes } : null }); }
    else if (d.op === 'suelta') { kept.clear(); postMessage({ id: d.id, r: null }); }
  } catch (e) { postMessage({ id: d.id, bad: String(e && e.message || e) }); }
};
