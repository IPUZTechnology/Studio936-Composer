// Afinar una voz grabada: las cuentas, sin pantalla. Se usan en js/afinar-trabajo.js (segundo plano) y en las pruebas.
// La nota sale de la vibración de la onda (cantalo/detector.js). Aquí se decide a dónde va cada una y se vuelve a tejer la voz
// ciclo por ciclo, más juntos o más separados (PSOLA): cambia la nota, y el timbre y la duración quedan iguales.
(function (root) {
  'use strict';
  const HOP = .01, FAR = 4, oct = (d) => d - 12 * Math.round(d / 12), median = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0; };
  const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
  // La nota de la clave más cercana. Fuera de la clave solo si se cantó clarito.
  function nearest(p, key) {
    if (!key) return Math.round(p); const set = SCALE[key.minor ? 'minor' : 'major']; let best = Math.round(p), low = 99;
    for (let m = Math.floor(p) - 2; m <= Math.ceil(p) + 2; m++) { const e = Math.abs(m - p) + (set.includes((((m - key.root) % 12) + 12) % 12) ? 0 : .45); if (e < low) { low = e; best = m; } } return best;
  }
  // sung: [{ start, dur, pitch }] en segundos de la canción. written: la melodía, [{ start, dur, midi }]. Devuelve la nota de la melodía que va ahí, en la octava en que se cantó.
  function written(n, tune) {
    let best = null, most = 0; tune.forEach((w) => { const o = Math.min(n.start + n.dur, w.start + w.dur) - Math.max(n.start, w.start); if (o > most) { most = o; best = w; } });
    if (!best || most < Math.min(.3 * n.dur, .12)) return null; const d = oct(best.midi - n.pitch); return { midi: Math.round(n.pitch + d), d, part: n.dur / best.dur };
  }
  // ¿Lo cantado es la melodía, o es una segunda voz que hace otra cosa? Si es otra cosa, se afina con la clave para no borrarle la armonía.
  const follows = (sung, tune) => { const d = sung.map((n) => written(n, tune)).filter(Boolean).map((w) => Math.abs(w.d)); return d.length >= Math.max(1, sung.length * .4) && median(d) < 1.6; };
  // A dónde va cada nota. Un adorno corto dentro de una nota larga va a la clave: así no se aplana.
  // Lo que queda lejísimos de la voz (un chillido, un golpe, restos de otro instrumento) no se toca: null.
  function lean(sung) { let x = 0, y = 0, w = 0; sung.forEach((n) => { const a = 2 * Math.PI * n.pitch, d = n.dur || 1; x += Math.cos(a) * d; y += Math.sin(a) * d; w += d; }); return w && Math.hypot(x, y) / w > .45 ? Math.atan2(y, x) / (2 * Math.PI) : 0; }
  function aim(sung, tune, key, by) { const mid = median(sung.map((n) => n.pitch)), off = lean(sung); return sung.map((n) => { if (Math.abs(n.pitch - mid) > 17) return null; const w = by === 'melodia' && written(n, tune); return w && Math.abs(w.d) <= FAR && !(w.part < .35 && Math.abs(w.d) > 1.2) ? w.midi : nearest(n.pitch - off, key); }); }
  const near = (n, to) => Math.abs(n.pitch - to) <= .3;

  // Cuánto hay que mover la voz en cada instante, en semitonos. notes: [{ a, b, pitch, to }] en cuadros de 10 ms; to null: se queda como se cantó. robot: 0 natural, 1 robot.
  function curve(midi, notes, robot) {
    const n = midi.length, raw = new Float32Array(n), on = new Uint8Array(n), drift = Math.min(1, .35 + robot * 1.1), shake = Math.max(0, Math.min(1, (robot - .4) / .5));
    notes.forEach((q) => {
      // own: puesta a mano, va exacta. hold: cuánto vibrato conserva (1, el suyo; 0, ninguno; 2, el doble).
      const free = q.to == null; if (free && q.hold == null) return; const go = free ? 0 : q.own ? Math.max(.7, drift) : drift, still = q.hold != null ? 1 - q.hold : q.own ? 0 : shake, slow = new Float32Array(q.b - q.a), at = (k) => midi[Math.max(q.a, Math.min(q.b - 1, k))] || q.pitch;
      for (let k = q.a; k < q.b; k++) { let s = 0, w = 0; for (let j = -9; j <= 9; j++) { const g = 10 - Math.abs(j); s += (at(k + j) - q.pitch) * g; w += g; } slow[k - q.a] = s / w; }
      for (let k = q.a; k < q.b; k++) { const s = slow[k - q.a], f = at(k) - q.pitch - s; on[k] = 1; raw[k] = (free ? 0 : q.to - q.pitch) - s * go - f * still; }
    });
    // Entre nota y nota pasa suave: más despacio en natural, casi de golpe en robot.
    const w = Math.round((1 - robot) * 4), out = new Float32Array(n);
    for (let k = 0; k < n; k++) { if (!on[k]) { let l = k, r = k; while (l > k - 6 && l > 0 && !on[l]) l--; while (r < k + 6 && r < n - 1 && !on[r]) r++; const free = notes.some((q) => q.to == null && q.hold == null && k >= q.a && k < q.b); raw[k] = free || !midi[k] ? 0 : on[l] ? raw[l] : on[r] ? raw[r] : 0; } }
    for (let k = 0; k < n; k++) { let s = 0, c = 0; for (let j = Math.max(0, k - w); j <= Math.min(n - 1, k + w); j++) if (midi[j]) { const g = w + 1 - Math.abs(j - k); s += raw[j] * g; c += g; } out[k] = c ? s / c : 0; } return out;
  }

  // Los pedazos con voz, sin los respiros ni las consonantes sordas: esos quedan intactos.
  function voiced(midi) { const out = []; let a = -1, last = -1; for (let k = 0; k <= midi.length; k++) { if (k < midi.length && midi[k]) { if (a < 0) a = k; last = k; } else if (a >= 0 && (k === midi.length || k - last > 3)) { if (last - a >= 5) out.push([a, last + 1]); a = -1; } } return out; }
  // Dónde empieza cada ciclo de la onda: el pico parecido al anterior, a un período de distancia.
  function marks(x, rate, from, to, period) {
    let c = from, top = 0; for (let i = from; i < to; i++) if (Math.abs(x[i]) > top) { top = Math.abs(x[i]); c = i; } const sign = x[c] < 0 ? -1 : 1, all = [c];
    const next = (p, dir) => {
      const T = period(p), lo = Math.round(T * .8), hi = Math.round(T * 1.2), W = Math.round(T * .5); let best = Math.round(T), score = -9;
      const like = (s) => { const q = p + dir * s; let ab = 0, bb = 0, aa = 0; for (let j = -W; j <= W; j += 2) { const u = x[p + j] || 0, v = x[q + j] || 0; ab += u * v; aa += u * u; bb += v * v; } return ab / Math.sqrt(aa * bb + 1e-12) + .25 * sign * (x[q] || 0) / (Math.sqrt(aa / W) + 1e-6) - .5 * Math.abs(s - T) / T; };
      for (let s = lo; s <= hi; s += 3) { const v = like(s); if (v > score) { score = v; best = s; } } const mid = best; for (let s = mid - 2; s <= mid + 2; s++) { const v = like(s); if (v > score) { score = v; best = s; } } return p + dir * best;
    };
    for (let p = c; ;) { p = next(p, 1); if (p >= to) break; all.push(p); } const back = []; for (let p = c; ;) { p = next(p, -1); if (p < from) break; back.push(p); } return back.reverse().concat(all);
  }
  // channels: los canales de audio (se mueven juntos). shift: semitonos por cuadro. tell: por dónde va, de 0 a 1.
  // body: cada ciclo se encoge o se estira sin cambiar la nota; suena una garganta más pequeña (más de 1) o más grande (menos de 1).
  function sing(channels, rate, midi, shift, tell, body = 1) {
    const mono = channels.length < 2 ? channels[0] : channels[0].map((v, i) => { let s = 0; for (const c of channels) s += c[i]; return s / channels.length; }), out = channels.map((c) => Float32Array.from(c)), size = mono.length, step = rate * HOP;
    const at = (l, i) => { const p = Math.max(0, Math.min(l.length - 1, i / step)), k = Math.floor(p), f = p - k, a = l[k], b = l[Math.min(l.length - 1, k + 1)]; return a + (b - a) * f; }, all = voiced(midi), full = Float32Array.from(midi);
    all.forEach(([a, b]) => { for (let k = a; k < b; k++) if (!full[k]) full[k] = full[k - 1]; if (a) full[a - 1] = full[a]; if (b < full.length) full[b] = full[b - 1]; });
    all.forEach(([a, b], turn) => {
      tell?.(turn / all.length); let much = 0; for (let k = a; k < b; k++) much = Math.max(much, Math.abs(shift[k])); if (much < .02 && body === 1) return;
      const from = Math.round(a * step), to = Math.min(size, Math.round(b * step)), period = (i) => rate / (440 * 2 ** ((at(full, i) - 69) / 12)), M = marks(mono, rate, from, to, period); if (M.length < 4) return;
      const lo = M[0], hi = M[M.length - 1], len = hi - lo + 1, sum = channels.map(() => new Float32Array(len)), win = new Float32Array(len); let j = 0;
      for (let t = lo; t <= hi;) {
        while (j < M.length - 1 && Math.abs(M[j + 1] - t) <= Math.abs(M[j] - t)) j++; const m = M[j], L = j ? m - M[j - 1] : M[1] - M[0], R = j < M.length - 1 ? M[j + 1] - m : L, c = Math.floor(t), frac = t - c;
        for (let i = -L + 1; i < R; i++) { const k = c + i - lo, at = m + i * body, s = body === 1 ? m + i : Math.floor(at) + 1, frac2 = body === 1 ? frac : s - at; if (k < 0 || k >= len || s < 1 || s >= size) continue; const w = .5 + .5 * Math.cos(Math.PI * i / (i < 0 ? L : R)); win[k] += w; for (let q = 0; q < sum.length; q++) sum[q][k] += w * (channels[q][s] * (1 - frac2) + channels[q][s - 1] * frac2); }
        t += period(m) / 2 ** (at(shift, t) / 12);
      }
      const edge = Math.min(len >> 2, Math.round(1.5 * period(lo))); for (let k = 0; k < len; k++) { const mix = Math.min(1, k / edge, (len - 1 - k) / edge), w = Math.max(.35, win[k]); for (let q = 0; q < sum.length; q++) out[q][lo + k] = channels[q][lo + k] * (1 - mix) + sum[q][k] / w * mix; }
    }); return out;
  }
  // Escucha: las notas y la línea de la voz, en semitonos de verdad (La = 440).
  function hear(x, rate, D) { const r = D.analyze(x, rate, { split: .35 }), midi = Float32Array.from(r.trace, (v) => (v ? v + r.offset : 0)); return { midi, notes: r.notes.map((q) => ({ a: Math.round(q.start / HOP), b: Math.min(midi.length, Math.round((q.start + q.dur) / HOP)), pitch: q.pitch + r.offset })).filter((q) => q.b - q.a > 4) }; }

  const API = { HOP, FAR, nearest, lean, written, follows, aim, near, curve, voiced, marks, sing, hear };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Studio936AfinarCuentas = API;
})(typeof self !== 'undefined' ? self : globalThis);
