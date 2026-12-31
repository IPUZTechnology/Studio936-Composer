// Preparar cada canal, sin pantalla: zumbido de corriente, sonido cortado, eses, coros a destiempo y cambio de voz.
// Limpiar y afinar ya tienen sus cuentas (js/limpiar-cuentas.js y js/afinar-cuentas.js): aquí se juntan. La usan js/preparar-trabajo.js y pruebas/preparar.prueba.js.
(function (root) {
  'use strict';
  const HOP = .01, db = (v) => 20 * Math.log10(v + 1e-9), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mono = (ch) => (ch.length < 2 ? ch[0] : ch[0].map((v, i) => (v + ch[1][i]) / 2));
  const rank = (l, p) => { const s = Float64Array.from(l).sort(); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
  const rms = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
  function band(kind, rate, f, q) { const w = 2 * Math.PI * Math.min(f, rate * .45) / rate, c = Math.cos(w), al = Math.sin(w) / (2 * q), n = 1 + al, b = kind === 'alto' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : kind === 'bajo' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [1, -2 * c, 1]; return [b[0] / n, b[1] / n, b[2] / n, -2 * c / n, (1 - al) / n]; }
  function run(x, k) { const y = new Float32Array(x.length), [b0, b1, b2, a1, a2] = k; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; } return y; }

  // Entre toma y toma hay silencio de computador, que no dice nada del cuarto: se quita para oír solo lo grabado.
  function dense(channels, rate) { const x = channels[0], y = channels[1], n = x.length, gap = Math.round(rate * .05), keep = []; let a = -1, dead = 0; for (let i = 0; i <= n; i++) { const on = i < n && (x[i] !== 0 || (y && y[i] !== 0)); if (on) { if (a < 0) a = i; dead = 0; } else if (a >= 0 && (++dead > gap || i === n)) { keep.push([a, i - dead + 1]); a = -1; dead = 0; } } const size = keep.reduce((s, [p, q]) => s + q - p, 0); return { keep, size, channels: channels.map((c) => { const o = new Float32Array(size); let at = 0; for (const [p, q] of keep) { o.set(c.subarray(p, q), at); at += q - p; } return o; }) }; }

  // ── Sonido cortado ── La onda choca contra un techo: sube con fuerza y de golpe se queda plana. Un tono puro no hace eso.
  function clipped(channels, rate) {
    const out = []; for (const x of channels) { let top = 0; for (const v of x) { const a = Math.abs(v); if (a > top) top = a; } if (top < .2) continue; const roof = top * .97, flat = top * 4e-4;
      for (let i = 3; i < x.length - 4; i++) { if (Math.abs(x[i]) < roof) continue; let z = i; while (z + 1 < x.length && Math.abs(x[z + 1] - x[i]) <= flat) z++; if (z - i >= 3 && Math.abs(x[i] - x[i - 2]) > top * .02) out.push(i / rate); i = z; } }
    out.sort((a, b) => a - b); const spots = []; for (const t of out) { const s = spots[spots.length - 1]; if (s && t - s.b < .6) { s.b = t; s.n++; } else spots.push({ a: t, b: t, n: 1 }); } return spots.filter((s) => s.n > 2);
  }

  // ── Zumbido ── El de la corriente (50 o 60 ciclos y sus múltiplos), oído donde el canal está más callado.
  function tone(x, at, n, rate, f) { let re = 0, im = 0; const w = 2 * Math.PI * f / rate, cw = Math.cos(w), sw = Math.sin(w), hw = 2 * Math.PI / n, ch = Math.cos(hw), sh = Math.sin(hw); let c = 1, s = 0, hc = 1, hs = 0; for (let i = 0; i < n; i++) { const v = x[at + i] * (.5 - .5 * hc); re += v * c; im -= v * s; const a = c * cw - s * sw; s = s * cw + c * sw; c = a; const b = hc * ch - hs * sh; hs = hs * ch + hc * sh; hc = b; } return re * re + im * im; }
  function hum(channels, rate) {
    const x = mono(channels), n = rate, spots = []; if (x.length < n * 2) return null; for (let i = 0; i + n <= x.length; i += n >> 1) { const r = rms(x, i, i + n); if (r > 2e-5) spots.push([r, i]); } if (spots.length < 2) return null; spots.sort((a, b) => a[0] - b[0]); const loud = spots[Math.floor(spots.length * .8)][0], use = spots.slice(0, Math.max(2, Math.min(5, Math.round(spots.length * .15))));
    let best = null; for (const base of [60, 50]) { let all = 0, deep = 0; for (const h of [1, 2, 3, 4, 5, 6]) { let yes = 0, sum = 0; for (const [, at] of use) { const p = tone(x, at, n, rate, base * h), side = Math.max(tone(x, at, n, rate, base * h - 2.5), tone(x, at, n, rate, base * h + 2.5)), far = (tone(x, at, n, rate, base * h - 11) + tone(x, at, n, rate, base * h + 13)) / 2; const r = 10 * Math.log10(p / (Math.max(side, far) + 1e-12)); if (r > 11) { yes++; sum += p; } } if (yes >= use.length * .6) { all++; deep += sum / yes; } } if (all >= 2 && (!best || deep > best.deep)) best = { base, all, deep }; }
    if (!best) return null; const level = db(Math.sqrt(best.deep * 8) / n) - db(loud); return level > -58 ? { base: best.base, level } : null;
  }
  function unhum(channels, rate, base, much) { if (!base || much < .02) return channels; return channels.map((x) => { let y = x; for (let h = 1; h <= 12; h++) y = run(y, band('muesca', rate, base * h, base * h / (2 + h * .15))); return much >= .98 ? y : y.map((v, i) => x[i] + (v - x[i]) * much); }); }

  // ── Eses ── Cuando el brillo manda sobre la voz se baja solo el brillo, y solo ese instante.
  const HISS = 5200;
  function hiss(channels, rate) { const x = mono(channels), hi = run(run(x, band('alto', rate, HISS, .54)), band('alto', rate, HISS, 1.31)), n = Math.floor(x.length / (rate * HOP)), h = new Float32Array(n), a = new Float32Array(n), step = rate * HOP; for (let q = 0; q < n; q++) { const i = Math.round(q * step), z = Math.min(x.length, Math.round(i + step)); h[q] = rms(hi, i, z); a[q] = rms(x, i, z); } const loud = a.filter((v) => v > 1e-3), body = loud.length ? rank(loud, .6) : 0, list = []; for (let q = 0; q < n;) { if (h[q] > body * .34 && h[q] > a[q] * .6) { let z = q; while (z < n && h[z] > body * .2) z++; if (z - q >= 3) list.push({ a: q, b: z }); q = z + 1; } else q++; } return { list, body }; }
  function soften(channels, rate, much, body) {
    if (much < .02 || !body) return channels; const top = body * (.3 - .16 * much), up = 1 - Math.exp(-1 / (rate * .0015)), down = 1 - Math.exp(-1 / (rate * .045)), k = Math.exp(-2 * Math.PI * 4200 / rate), hs = channels.map((x) => { const y = new Float32Array(x.length); let l = 0; for (let i = 0; i < x.length; i++) { l = x[i] + (l - x[i]) * k; y[i] = x[i] - l; } return y; }) /* con un filtro sencillo, lo que se resta encaja exacto */, out = channels.map((x) => new Float32Array(x.length)); let e = 0;
    for (let i = 0; i < channels[0].length; i++) { let v = 0; for (const h of hs) v = Math.max(v, Math.abs(h[i])); e += (v - e) * (v > e ? up : down); const g = e > top ? Math.max(1 - much * .9, Math.pow(top / e, much)) : 1; for (let c = 0; c < channels.length; c++) out[c][i] = channels[c][i] - (1 - g) * hs[c][i]; } return out;
  }

  // ── Coros a destiempo ── Se comparan los ataques del coro con los de la voz, parte por parte. Más de 0: va tarde.
  function hits(x, rate) { const n = Math.floor(x.length / (rate * HOP)), e = new Float32Array(n), d = new Float32Array(n); for (let q = 0; q < n; q++) { const i = Math.round(q * rate * HOP); e[q] = Math.max(-60, db(rms(x, i, Math.min(x.length, Math.round(i + rate * HOP))))); } for (let q = 2; q < n; q++) d[q] = Math.max(0, e[q] - e[q - 2]); return d; }
  function late(lead, channels, rate, spans) {
    const a = hits(lead, rate), b = hits(mono(channels), rate), out = [], MAX = 30; for (const s of spans) {
      const p = Math.round(s.at / HOP), z = Math.min(a.length, b.length, Math.round((s.at + s.dur) / HOP)); let aa = 0, bb = 0, na = 0, nb = 0; for (let q = p; q < z; q++) { aa += a[q] * a[q]; bb += b[q] * b[q]; if (a[q] > 9) na++; if (b[q] > 9) nb++; } if (na < 4 || nb < 4) continue;
      let best = -1, lag = 0, here = 0; for (let l = -MAX; l <= MAX; l++) { let c = 0; for (let q = Math.max(p, p - l); q < Math.min(z, z - l); q++) c += b[q + l] * (a[q] + .6 * ((a[q - 1] || 0) + (a[q + 1] || 0))); if (l === 0) here = c; if (c > best) { best = c; lag = l; } }
      if (best / Math.sqrt(aa * bb + 1e-9) > .5 && best > here * 1.35 && Math.abs(lag) >= 4 && Math.abs(lag) < MAX) out.push({ at: s.at, dur: s.dur, lag: lag * HOP, label: s.label });
    } return out;
  }
  function move(channels, rate, list, much) { if (!list.length || much < .02) return channels; const n = channels[0].length, soft = Math.round(rate * .03), out = channels.map((c) => Float32Array.from(c)); for (const s of list) { const a = Math.max(0, Math.round(s.at * rate)), z = Math.min(n, Math.round((s.at + s.dur) * rate)), l = Math.round(s.lag * much * rate); for (let i = a; i < z; i++) { const m = Math.min(1, a ? (i - a) / soft : 1, z < n ? (z - i) / soft : 1); for (let c = 0; c < out.length; c++) out[c][i] = channels[c][i] * (1 - m) + (channels[c][i + l] || 0) * m; } } return out; }

  // ── Cambio de voz ── La nota y las palabras quedan iguales; cambia el cuerpo de quien canta. body: tamaño de la garganta (menos de 1, más grande y grave).
  const VOICES = { natural: {}, grave: { body: .86 }, aguda: { body: 1.17 }, doble: { twin: true }, radio: { radio: true }, robot: { flat: true } };
  // Una tercera arriba o abajo, sin salirse de la clave.
  function third(m, key, dir) { const set = key.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11], r = (((m - key.root) % 12) + 12) % 12; let i = set.indexOf(r); if (i < 0) i = set.findIndex((v) => v > r) - 1; if (i < 0) i = 6; const j = i + dir * 2, o = Math.floor(j / 7); return m - r + set[((j % 7) + 7) % 7] + 12 * o; }
  const push = (out, x, gain, pan, wait) => { const l = gain * Math.cos((pan + 1) * Math.PI / 4), r = gain * Math.sin((pan + 1) * Math.PI / 4); for (let i = wait; i < x.length; i++) { out[0][i] += x[i - wait] * l; out[1][i] += x[i - wait] * r; } };
  function radio(channels, rate) { return channels.map((x) => { const y = run(run(run(x, band('alto', rate, 420, .8)), band('alto', rate, 380, .7)), band('bajo', rate, 3300, .8)), k = 1 / Math.max(.02, rank(y.filter((_, i) => i % 97 === 0).map(Math.abs), .97)); return y.map((v) => Math.tanh(v * k * 1.6) / k * .9); }); }

  const API = { VOICES, dense, clipped, hum, unhum, hiss, soften, late, move, third, push, radio, mono, db, clamp };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PrepararCuentas = API;
})(typeof self !== 'undefined' ? self : globalThis);
