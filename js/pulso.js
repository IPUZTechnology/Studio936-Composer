// El pulso de una grabación, aunque se mueva: dónde cae cada tiempo, dónde empieza el compás y si va de a cuatro o de a tres.
// Cuentas puras, sin pantalla: corre en segundo plano (js/oido-trabajo.js) y se prueba en pruebas/pulso.prueba.js. Los golpes y el tempo de entrada salen de js/karaoke-daw.js.
(function (root) {
  'use strict';
  const RATE = 11025, HOP = 128, FPS = RATE / HOP, K = () => root.Studio936KaraokeDaw;
  // Qué tan distinto suena cada tiempo del anterior: el cambio de acorde casi siempre cae en el «uno».
  function colors(x, beats) {
    const H = 2048, tab = []; for (let m = 40; m < 76; m++) { const w = 2 * Math.PI * 440 * Math.pow(2, (m - 69) / 12) / RATE; tab.push([m % 12, 2 * Math.cos(w)]); }
    const c = beats.map((t) => { const a = Math.max(0, Math.round((t + .04) * RATE)), z = Math.min(x.length, a + H), v = new Float64Array(12); for (const [pc, k] of tab) { let p = 0, q = 0; for (let i = a; i < z; i++) { const s = x[i] * (.5 - .5 * Math.cos(2 * Math.PI * (i - a) / H)) + k * p - q; q = p; p = s; } v[pc] += Math.sqrt(Math.max(0, p * p + q * q - k * p * q)); } const n = Math.hypot(...v) || 1; return v.map((e) => e / n); });
    return c.map((v, i) => (i ? 1 - v.reduce((s, e, k) => s + e * c[i - 1][k], 0) : 0));
  }
  // x: audio a 11025 Hz. Devuelve null si no hay un pulso que seguir.
  function follow(x) {
    const all = K().onsets(x), low = K().onsets(x, true), n = all.length; let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); if (n < FPS * 6 || top < .002) return null;
    let a0 = 0, z0 = x.length - 1; while (Math.abs(x[a0]) < top * .04) a0++; while (Math.abs(x[z0]) < top * .04) z0--; const from = a0 / RATE, to = z0 / RATE, got = K().pulse(all, low, 0); if (!got) return null;
    // De a tres, el tempo se confunde con dos tercios del verdadero: se prueban los dos y gana en el que de verdad caen los golpes.
    const a = track(x, all, low, got.raw, from, to), b = got.raw * 1.5 <= 180 ? track(x, all, low, got.raw * 1.5, from, to) : null; return b && (!a || b.sure > a.sure + .06) ? b : a;
  }
  function track(x, all, low, tempo, from, to) {
    const n = all.length, P = 60 / tempo * FPS, sd = Math.sqrt(all.reduce((s, v) => s + v * v, 0) / n) || 1, o = new Float32Array(n), W = Math.max(1, Math.round(P / 24)), win = Array.from({ length: 2 * W + 1 }, (_, i) => Math.exp(-.5 * ((i - W) / (W / 2)) ** 2));
    for (let i = 0; i < n; i++) { let s = 0; for (let j = -W; j <= W; j++) s += (all[i + j] || 0) * win[j + W]; o[i] = Math.min(4, s / sd); }
    // El camino de golpes más creíble: fuerte en cada tiempo, y cada tiempo casi igual de largo que el promedio.
    const D = new Float32Array(n), B = new Int32Array(n).fill(-1), near = Math.round(P * .6), far = Math.round(P * 1.6), cost = []; for (let t = near; t <= far; t++) cost[t] = 90 * Math.log(t / P) ** 2;
    for (let i = 0; i < n; i++) { let best = 0, b = -1; for (let t = near; t <= far && t <= i; t++) { const v = D[i - t] - cost[t]; if (v > best) { best = v; b = i - t; } } D[i] = o[i] + best; B[i] = b; }
    let end = n - 1; for (let i = Math.max(0, n - Math.round(P * 1.5)); i < n; i++) if (D[i] > D[end]) end = i; let raw = []; for (let i = end; i >= 0; i = B[i]) raw.unshift((i + .5) / FPS); if (raw.length < 12) return null;
    // Parejo: si los tiempos caen en una regla, se usa la regla. Si no, se sigue a la persona sin copiarle cada temblor.
    const fit = (l, at) => { const m = l.length, mx = (m - 1) / 2, my = l.reduce((a, b) => a + b, 0) / m; let u = 0, v = 0; l.forEach((y, i) => { u += (i - mx) * (y - my); v += (i - mx) ** 2; }); return [my + u / v * (at - mx), u / v]; };
    const inside = raw.filter((t) => t > from - .1 && t < to + .1), [b0, step] = fit(inside, 0), off = Math.sqrt(inside.reduce((s, t, i) => s + (t - b0 - i * step) ** 2, 0) / inside.length), steady = off < .03;
    let beats = steady ? inside.map((_, i) => b0 + i * step) : inside.map((_, i) => { const a = Math.max(0, i - 3), l = inside.slice(a, i + 4); return fit(l, i - a)[0]; });
    const s0 = beats[1] - beats[0], s1 = beats[beats.length - 1] - beats[beats.length - 2]; while (beats[0] - s0 > from - .06) beats.unshift(beats[0] - s0); while (beats[beats.length - 1] + s1 < to) beats.push(beats[beats.length - 1] + s1);
    // Cuántos golpes caen en el pulso, contra los que caen en cualquier parte.
    const peak = (e, t) => { const c = Math.round(t * FPS); let v = 0; for (let j = c - 4; j <= c + 4; j++) v = Math.max(v, e[j] || 0); return v; }, on = beats.reduce((s, t) => s + peak(all, t), 0) / beats.length, out = beats.slice(1).reduce((s, t, i) => s + peak(all, (t * .37 + beats[i] * .63)), 0) / beats.length, sure = on / (on + out + 1e-9);
    const norm = (l) => { const m = l.reduce((a, b) => a + b, 0) / l.length, d = Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length) || 1; return l.map((v) => Math.max(-2, Math.min(3, (v - m) / d))); }, c = norm(colors(x, beats)), l = norm(beats.map((t) => peak(low, t))), h = norm(beats.map((t) => peak(all, t))), s = beats.map((_, i) => 1.3 * c[i] + l[i] + .5 * h[i]);
    // El «uno»: el lugar del compás donde más cambia el acorde y más pesa el bajo.
    const score = (m) => { let best = { v: -9 }; for (let p = 0; p < m; p++) { let v = 0, k = 0; for (let i = p; i < s.length; i += m) { v += s[i]; k++; } v = v / Math.sqrt(k || 1); if (v > best.v) best = { v, p }; } return best; }, four = score(4), three = score(3), is3 = three.v > four.v * 1.15;
    return { bpm: Math.round(600 / ((beats[beats.length - 1] - beats[0]) / (beats.length - 1))) / 10, beats: beats.map((t) => Math.round(t * 1e4) / 1e4), first: (is3 ? three : four).p, meter: is3 ? 3 : 4, steady, sure: Math.round(sure * 100) / 100, from, to };
  }
  // Las marcas de medio compás, para oír los acordes: [segundos], dos por compás, desde el primer «uno».
  function marks(e) { const at = (q) => { const i = Math.min(e.beats.length - 2, Math.floor(q)), f = q - i; return e.beats[i] + f * (e.beats[i + 1] - e.beats[i]); }, out = []; for (let q = e.first; q <= e.beats.length - 1 + 1e-6; q += e.meter / 2) out.push(at(q)); return out; }
  // ¿Se grabó con el metrónomo de esta canción? Entonces el Chart ya va con la grabación.
  function agrees(e, bpm) { if (!e.steady) return false; const r = e.bpm / bpm, k = [1, 2, .5].find((v) => Math.abs(r / v - 1) < .012), b = 60 / bpm; if (!k) return false; const unit = k === 2 ? b / 2 : b; let x = 0, y = 0; e.beats.forEach((t) => { const a = 2 * Math.PI * t / unit; x += Math.cos(a); y += Math.sin(a); }); return Math.hypot(x, y) / e.beats.length > .8 && Math.abs(Math.atan2(y, x)) < 2 * Math.PI * .12; }
  // Los tiempos que va a tocar un músico. plays: { speed: .5 | 1 | 2, meter, shift }. Cada uno: { at, bpm, bar, beat }. Empieza en el primer «uno».
  function grid(e, plays) {
    let b = e.beats.slice(e.first); const speed = plays.speed || 1, m = plays.meter || e.meter; if (speed === 2) b = b.flatMap((t, i) => (i + 1 < b.length ? [t, (t + b[i + 1]) / 2] : [t])); if (speed === .5) b = b.filter((_, i) => !(i % 2)); b = b.slice((plays.shift || 0) % m);
    return b.map((at, i) => ({ at, bpm: 60 / Math.max(.15, (b[i + 1] ?? at + (at - b[i - 1])) - at), bar: Math.floor(i / m), beat: i % m }));
  }
  const API = { follow, marks, agrees, grid, RATE }; root.Studio936Pulso = API; if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
