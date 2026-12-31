// La mesa de edición del Estudio, sin pantalla: arma la cinta de un canal con pedazos de sus tomas. La usan js/preparar-trabajo.js y pruebas/editar.prueba.js.
// Un pedazo: { a, b (dónde suena, en segundos), from (de dónde sale en su toma), fin, fout, gain, pitch, len (0 a 100), rev, mute, unit }.
(function (root) {
  'use strict';
  const HOP = .01, SOFT = .004, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // Cuánto se estira (0,5 a 1,5), cuántos semitonos sube o baja (±12, de a medio) y cuánto cambia el volumen (±12 dB).
  const slow = (len) => 1 + (clamp(len, 0, 100) - 50) / 100, semis = (p) => Math.round((clamp(p, 0, 100) - 50) * .48) / 2, loud = (g) => Math.pow(10, (clamp(g, 0, 100) - 50) * .24 / 20), fade = (v, dur) => v / 100 * .6 * dur;
  // Más largo o más corto sin cambiar la nota: ventanas de 40 ms, cada una puesta donde la onda encaja con la anterior.
  function stretch(chans, rate, k) {
    if (Math.abs(k - 1) < .004) return chans; const n = chans[0].length, W = Math.round(rate * .02) * 2, H = W / 2, seek = Math.round(rate * .012), size = Math.max(1, Math.round(n * k)), out = chans.map(() => new Float32Array(size + W)), mono = chans.length < 2 ? chans[0] : chans[0].map((v, i) => v + chans[1][i]), win = Float32Array.from({ length: W }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / W)); let last = -1;
    for (let o = -H; o < size; o += H) {
      const want = Math.round(o / k); let at = want; if (last >= 0) { const next = last + H; let best = -1e9; for (const [lo, hi, st] of [[-seek, seek, 8], [0, 0, 1]]) { const mid = st === 1 ? at : want; for (let s = st === 1 ? -7 : lo; s <= (st === 1 ? 7 : hi); s += st) { const p = mid + s; let ab = 0, bb = 1e-9; for (let i = 0; i < W; i += 6) { const u = mono[next + i] || 0, v = mono[p + i] || 0; ab += u * v; bb += v * v; } const r = ab / Math.sqrt(bb); if (r > best) { best = r; at = p; } } } }
      last = at; for (let c = 0; c < chans.length; c++) { const x = chans[c], y = out[c]; for (let i = Math.max(0, -o), z = Math.min(W, size - o); i < z; i++) y[o + i] += (x[at + i] || 0) * win[i]; }
    } return out.map((y) => y.subarray(0, size));
  }
  function resample(chans, k) { const n = Math.max(1, Math.round(chans[0].length / k)); return chans.map((x) => { const y = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i * k, q = Math.floor(p), f = p - q, a = x[q - 1] || 0, b = x[q] || 0, c = x[q + 1] || 0, d = x[q + 2] || 0; y[i] = b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); } return y; }); }
  // Otra nota para un instrumento: se estira y se vuelve a leer más rápido. La voz usa la cuenta de afinar, que le cuida el timbre.
  const shift = (chans, rate, s) => resample(stretch(chans, rate, 2 ** (s / 12)), 2 ** (s / 12));
  // El volumen de unas notas, con la entrada y la salida suaves. list: [{ a, b (cuadros de 10 ms), g }].
  function level(chans, rate, list) { const out = chans.map((x) => Float32Array.from(x)), r = rate * .015; for (const q of list) { const a = Math.round(q.a * HOP * rate), z = Math.min(out[0].length, Math.round(q.b * HOP * rate)); for (let i = a; i < z; i++) { const g = 1 + (q.g - 1) * Math.min(1, (i - a) / r, (z - i) / r); for (const x of out) x[i] *= g; } } return out; }
  const plain = (c) => c.gain === 50 && c.pitch === 50 && c.len === 50 && !c.rev;
  // Dos pedazos seguidos de la misma toma suenan como si nunca se hubieran cortado.
  const tied = (p, q) => !!p && !!q && p.unit === q.unit && !p.mute && !q.mute && !p.fout && !q.fin && p.gain === q.gain && plain({ ...p, gain: 50 }) && plain({ ...q, gain: 50 }) && Math.abs(p.b - q.a) < 6e-4 && Math.abs(p.from + p.b - p.a - q.from) < 6e-4;
  // kept: unidad → lo que se oyó de esa toma. Devuelve lo mismo, pero de la cinta armada: así limpiar y afinar no tienen que volver a oírla.
  function cut(d, kept, sing) {
    const { rate, size } = d, list = d.clips.filter((c) => kept.has(c.unit)).sort((p, q) => p.a - q.a), use = list.map((c) => kept.get(c.unit)), wide = Math.max(1, ...use.map((k) => k.channels.length)), channels = Array.from({ length: wide }, () => new Float32Array(size)), midi = new Float32Array(Math.floor(size / (rate * HOP))), notes = [], breaths = [], time = new Map();
    list.forEach((c, i) => {
      if (c.mute) return; const k = kept.get(c.unit), f = slow(c.len), s = semis(c.pitch), dur = Math.min(c.b, size / rate) - c.a; if (!(dur > .005)) return; const n0 = Math.round(c.from * rate), n1 = Math.min(k.channels[0].length, Math.round((c.from + dur / f) * rate)); if (n1 - n0 < 8) return; time.set(k, (time.get(k) || 0) + dur);
      let x = k.channels.map((y) => y.slice(n0, n1)); const m = k.midi.slice(Math.floor(c.from / HOP), Math.ceil(n1 / rate / HOP)); if (s) x = k.voice && sing ? sing(x, k.rate, m, new Float32Array(m.length).fill(s)) : shift(x, rate, s); if (c.rev) x.forEach((y) => y.reverse()); x = stretch(x, rate, f);
      const at = Math.round(c.a * rate), len = Math.min(x[0].length, size - at), g = loud(c.gain), a = tied(list[i - 1], c) ? 0 : Math.max(SOFT, fade(c.fin, dur)) * rate, z = tied(c, list[i + 1]) ? 0 : Math.max(SOFT, fade(c.fout, dur)) * rate;
      for (let ch = 0; ch < wide; ch++) { const y = x[Math.min(ch, x.length - 1)], o = channels[ch]; for (let p = 0; p < len; p++) { let v = g; if (p < a) v *= .5 - .5 * Math.cos(Math.PI * p / a); if (len - p < z) v *= .5 - .5 * Math.cos(Math.PI * (len - p) / z); o[at + p] += y[p] * v; } }
      const src = (t) => c.from + (c.rev ? dur - (t - c.a) : t - c.a) / f, put = (t) => (c.rev ? c.a + dur - (t - c.from) * f : c.a + (t - c.from) * f); for (let q = Math.ceil(c.a / HOP), e = Math.min(midi.length, Math.floor((c.a + dur) / HOP)); q < e; q++) { const v = k.midi[Math.max(0, Math.min(k.midi.length - 1, Math.round(src(q * HOP) / HOP)))]; if (v) midi[q] = v + s; }
      const map = (l, how) => l.forEach((q) => { const p = put(clamp(q.a * HOP, c.from, c.from + dur / f)), r = put(clamp(q.b * HOP, c.from, c.from + dur / f)), lo = Math.round(Math.min(p, r) / HOP), hi = Math.min(midi.length, Math.round(Math.max(p, r) / HOP)); if (hi - lo > 4) how(q, lo, hi); });
      map(k.notes, (q, lo, hi) => notes.push({ ...q, a: lo, b: hi, pitch: q.pitch + s, to: q.to == null ? null : q.to + s, up: (q.up || 0) + s })); map(k.breaths || [], (q, lo, hi) => breaths.push({ ...q, a: lo, b: hi }));
    });
    const main = [...time].sort((p, q) => q[1] - p[1])[0]?.[0] || use[0] || {}; notes.sort((p, q) => p.a - q.a);
    return { channels, rate, voice: !!main.voice, midi, notes: notes.filter((q, i) => !i || q.a >= notes[i - 1].b - 2), breaths: breaths.sort((p, q) => p.a - q.a), key: main.key || null, bins: main.bins || null, body: main.body || 0, hum: main.hum || null, late: main.late || [], washed: null, was: '' };
  }
  const API = { slow, semis, loud, fade, stretch, resample, shift, level, tied, cut };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.EditarCuentas = API;
})(typeof self !== 'undefined' ? self : globalThis);
