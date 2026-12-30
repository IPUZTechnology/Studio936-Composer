// Las cuentas de la sala de producción: volumen de verdad (LUFS, norma ITU-R BS.1770), pico real, voz pareja y masterizado.
// Trabaja con muestras y nada más; la usan js/master-trabajo.js y pruebas/master.prueba.js.
(function (root) {
  'use strict';
  const db = (x) => 20 * Math.log10(Math.max(1e-9, x)), lin = (d) => Math.pow(10, d / 20), SLOW = 8000;
  // ── Filtros ── [b0, b1, b2, a1, a2]
  function bell(kind, rate, f, gain, q) {
    const A = Math.pow(10, gain / 40), w = 2 * Math.PI * Math.min(f, rate * .45) / rate, c = Math.cos(w), al = Math.sin(w) / (2 * (q || .707)), r = 2 * Math.sqrt(A) * al; let b;
    if (kind === 'low') b = [A * (A + 1 - (A - 1) * c + r), 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - r), A + 1 + (A - 1) * c + r, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - r];
    else if (kind === 'high') b = [A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r), A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r];
    else if (kind === 'cut') b = [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al];
    else b = [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A];
    return [b[0] / b[3], b[1] / b[3], b[2] / b[3], b[4] / b[3], b[5] / b[3]];
  }
  function run(x, k, out) { const y = out || x, [b0, b1, b2, a1, a2] = k; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; } return y; }
  // El oído oye menos los graves: así pesa cada frecuencia la norma.
  const weigh = (rate) => { const w = 2 * Math.PI * 1681.974 / rate, K = Math.tan(w / 2), Vh = Math.pow(10, 3.99984 / 20), Vb = Math.pow(Vh, .49967), Q = .70718, a0 = 1 + K / Q + K * K, H = Math.tan(Math.PI * 38.13547 / rate), q = .50033, d = 1 + H / q + H * H;
    return [[(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], [1, -2, 1, 2 * (H * H - 1) / d, (1 - H / q + H * H) / d]]; };
  // Energía de cada décima de segundo, ya pesada como oye el oído.
  function energy(chans, rate) {
    const hop = Math.round(rate / 10), n = Math.max(1, Math.floor(chans[0].length / hop)), e = new Float64Array(n), [p, h] = weigh(rate);
    for (const x of chans) { let a1 = 0, a2 = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0, i = 0; for (let k = 0; k < n; k++) { let s = 0; for (const z = Math.min(x.length, i + hop); i < z; i++) { const v = x[i], u = p[0] * v + p[1] * a1 + p[2] * a2 - p[3] * b1 - p[4] * b2, o = u - 2 * b1 + b2 - h[3] * c1 - h[4] * c2; a2 = a1; a1 = v; b2 = b1; b1 = u; c2 = c1; c1 = o; s += o * o; } e[k] += s / hop; } }
    return e;
  }
  const LUFS = (m) => -.691 + 10 * Math.log10(Math.max(1e-12, m));
  function loudness(chans, rate) {
    const e = energy(chans, rate), b = []; for (let i = 0; i + 4 <= e.length; i++) b.push((e[i] + e[i + 1] + e[i + 2] + e[i + 3]) / 4); if (!b.length) b.push(e.reduce((a, v) => a + v, 0) / e.length);
    const mean = (l) => (l.length ? l.reduce((a, v) => a + v, 0) / l.length : 0), on = b.filter((v) => LUFS(v) > -70), gate = LUFS(mean(on)) - 10; return LUFS(mean(on.filter((v) => LUFS(v) > gate)));
  }
  // ── Pico real ── Entre dos muestras la onda puede subir más que en ellas: se mira a cuatro veces la velocidad.
  const TAPS = 16, PH = [1, 2, 3].map((p) => { const t = new Float64Array(TAPS); let s = 0; for (let i = 0; i < TAPS; i++) { const x = i - TAPS / 2 + 1 - p / 4, w = .5 + .5 * Math.cos(Math.PI * x / (TAPS / 2 + .5)); t[i] = (x ? Math.sin(Math.PI * x) / (Math.PI * x) : 1) * w; s += t[i]; } return t.map((v) => v / s); });
  const between = (x, i) => { let top = 0; for (const t of PH) { let s = 0; for (let k = 0; k < TAPS; k++) { const j = i + k - TAPS / 2 + 1; if (j >= 0 && j < x.length) s += x[j] * t[k]; } if (s < 0) s = -s; if (s > top) top = s; } return top; };
  function truePeak(chans) { let top = 0; for (const x of chans) for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > top) top = v; } const care = top * .7; for (const x of chans) for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > care) top = Math.max(top, between(x, i), i ? between(x, i - 1) : 0); return top; }
  // ── Limitador ── Mira tres milésimas adelante, así baja antes del golpe y no lo muerde. Devuelve cuánto apretó.
  function limit(chans, rate, top) {
    const n = chans[0].length, W = Math.max(8, Math.round(rate * .003)), r = new Float32Array(n), back = 1 - Math.exp(-1 / (rate * .09)); let deep = 1, much = 0;
    for (let i = 0; i < n; i++) { let p = 0; for (const x of chans) { let v = Math.abs(x[i]); if (v > top * .6 || (i + 1 < n && Math.abs(x[i + 1]) > top * .6)) v = Math.max(v, between(x, i)); if (v > p) p = v; } r[i] = p > top ? top / p : 1; }
    const q = new Int32Array(n), m = new Float32Array(n); let a = 0, z = 0; for (let i = n - 1; i >= 0; i--) { while (z > a && r[q[z - 1]] >= r[i]) z--; q[z++] = i; while (q[a] > i + W) a++; m[i] = r[q[a]]; }
    let g = 1, sum = W; for (let i = 0; i < n; i++) { g = Math.min(m[i], g + (1 - g) * back); r[i] = g; }
    for (let i = 0; i < n; i++) { sum += r[i] - (i >= W ? r[i - W] : 1); const k = Math.min(1, sum / W); for (const x of chans) x[i] *= k; if (k < deep) deep = k; if (k < .63) much++; }
    return { deep: db(deep), much: much / n };
  }
  // ── Un canal ── Cuánto suena, y la curva que lo deja parejo: súmala a 1 y tienes el volumen en cada instante. Va a 8 kHz.
  function follow(chans, rate, up, down) { const n = Math.ceil(chans[0].length / rate * SLOW), e = new Float32Array(n), step = rate / SLOW, a = 1 - Math.exp(-1 / (SLOW * up)), b = 1 - Math.exp(-1 / (SLOW * down)); let v = 0; for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = Math.floor(i * step), z = Math.min(chans[0].length, Math.floor((i + 1) * step)); k < z; k++) for (const x of chans) { s += x[k] * x[k]; c++; } s = c ? s / c : 0; v += (s - v) * (s > v ? a : b); e[i] = v; } return e; }
  const usual = (e) => { let top = 0, s = 0, n = 0; for (const v of e) if (v > top) top = v; for (const v of e) if (v > top * .003) { s += v; n++; } return n ? s / n : 0; };
  function even(chans, rate) {
    const e = follow(chans, rate, .008, .14), mid = 10 * Math.log10(usual(e) || 1e-12), c = new Float32Array(e.length), w = new Float32Array(e.length);
    for (let i = 0; i < e.length; i++) { const d = 10 * Math.log10(e[i] + 1e-12) - mid, near = d > -20 ? 1 : Math.max(0, 1 + (d + 20) / 14), g = lin(Math.max(-14, Math.min(7, -.65 * d)) * near); c[i] = g; w[i] = e[i] * g * g; }
    // Se compara como lo hace la norma: solo lo que de verdad suena.
    const core = (l) => { const m = usual(l) * .1; let s = 0, n = 0; for (const v of l) if (v > m) { s += v; n++; } return n ? s / n : 0; }, now = core(w), k = now ? Math.sqrt(core(e) / now) : 1; for (let i = 0; i < c.length; i++) c[i] = c[i] * k - 1; return c;
  }
  // Dónde está cantando la voz: 0 callada, 1 cantando. Con esto los demás le abren espacio.
  function sings(chans, rate) { const e = follow(chans, rate, .015, .22), mid = usual(e), c = new Float32Array(e.length); if (mid) for (let i = 0; i < c.length; i++) c[i] = Math.max(0, Math.min(1, (10 * Math.log10(e[i] / mid + 1e-9) + 18) / 12)); return c; }
  const bars = (chans, n) => { const out = new Float32Array(n), w = chans[0].length / n; for (let i = 0; i < n; i++) { let top = 0; for (const x of chans) for (let k = Math.floor(i * w), z = Math.floor((i + 1) * w); k < z; k += 3) { const v = Math.abs(x[k]); if (v > top) top = v; } out[i] = top; } return out; };

  // ── Masterizar ── much: 0 a 1. Los cuatro caracteres llegan al mismo volumen: lo que cambia es el color, no la fuerza con que engaña.
  const STYLES = { // graves, presencia, brillo (dB) · cuánto aprieta · calor
    natural: { eq: [['low', 90, .8], ['high', 9000, 1]], ratio: 1.4, heat: .05 },
    calido: { eq: [['low', 110, 3], ['mid', 300, .8, .8], ['high', 7000, -2]], ratio: 1.8, heat: .4 },
    brillo: { eq: [['mid', 280, -1.6, .9], ['mid', 3200, 1.4, .8], ['high', 8000, 4]], ratio: 1.6, heat: .1 },
    fuerza: { eq: [['low', 80, 2], ['mid', 2600, 1.6, .7], ['high', 9000, 1.2]], ratio: 4, heat: .55 }
  };
  function squeeze(chans, rate, ratio) {
    const n = chans[0].length, e = follow(chans, rate, .025, .2), mid = 10 * Math.log10(usual(e) || 1e-12) - 3, k = 1 - 1 / ratio; for (let i = 0; i < e.length; i++) { const d = 10 * Math.log10(e[i] + 1e-12) - mid; e[i] = lin(-k * (d < -4 ? 0 : d < 4 ? (d + 4) * (d + 4) / 16 : d)); }
    const s = SLOW / rate, late = Math.round(rate * .012); for (let i = 0; i < n; i++) { const p = Math.min(e.length - 1.001, (i + late) * s), j = Math.max(0, p | 0), g = e[j] + (e[Math.min(j + 1, e.length - 1)] - e[j]) * (p - j); for (const x of chans) x[i] *= g; }
  }
  function master(input, rate, o, tell) {
    const s = STYLES[o.style] || STYLES.natural, much = Math.max(0, Math.min(1, o.much)), want = o.lufs ?? -14, top = lin((o.peak ?? -1) - .05), say = tell || (() => {}), was = loudness(input, rate), work = input.map((x) => run(x, bell('cut', rate, 24, 0, .707), new Float32Array(x.length))); say(.15);
    if (!(was > -69)) return null; for (const [kind, f, g, q] of s.eq) if (Math.abs(g * much) > .01) for (const x of work) run(x, bell(kind, rate, f, g * much, q)); say(.3);
    squeeze(work, rate, 1 + (s.ratio - 1) * much); say(.45);
    // Calor: redondea los picos y agrega armónicos, como una cinta. Se hace siempre al mismo volumen de entrada.
    const heat = s.heat * much, k = lin(-14 - loudness(work, rate)); for (const x of work) for (let i = 0; i < x.length; i++) { const v = x[i] * k; x[i] = heat ? v * (1 - heat) + heat * (Math.tanh(v * 1.8 + .12) - .11943) / 1.8 : v; } if (heat) for (const x of work) run(x, bell('cut', rate, 12, 0, .707)); say(.55);
    let gain = lin(want - loudness(work, rate)), out, got, lim; for (let turn = 0; turn < 4; turn++) { out = work.map((x) => { const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = x[i] * gain; return y; }); lim = limit(out, rate, top); got = loudness(out, rate); say(.65 + turn * .1); if (Math.abs(got - want) < .06) break; gain *= lin(Math.min(6, want - got)); }
    const one = out.length > 1 ? out[0].map((v, i) => (v + out[1][i]) / 2) : out[0];
    return { chans: out, was, lufs: got, peak: db(truePeak(out)), mono: loudness([one, one], rate) - loudness(out.length > 1 ? out : [one, one], rate), deep: lim.deep, much: lim.much };
  }
  const API = { db, lin, loudness, truePeak, limit, even, sings, bars, master, STYLES, SLOW };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.MasterCuentas = API;
})(typeof self !== 'undefined' ? self : globalThis);
