// Limpiar una voz grabada: las cuentas, sin pantalla. Se usan en js/afinar-trabajo.js (segundo plano), antes de afinar, y en las pruebas.
// Ruido de fondo: se aprende en los silencios cómo suena el cuarto y se resta de cada tono, sin tocar lo que sobresale (la voz).
// Respiraciones: aire sin nota, entre frase y frase, más suave que la voz y sin el brillo de una «s».
(function (root) {
  'use strict';
  const HOP = .01, N = 2048, H = N / 4, LOW = .25, OFF = .02;
  const db = (v) => 20 * Math.log10(v + 1e-9), rank = (l, p) => { const s = Float64Array.from(l).sort(); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
  const cosT = new Float64Array(N / 2), sinT = new Float64Array(N / 2), win = new Float64Array(N), rev = new Uint16Array(N); for (let i = 0; i < N / 2; i++) { cosT[i] = Math.cos(2 * Math.PI * i / N); sinT[i] = Math.sin(2 * Math.PI * i / N); } for (let i = 0; i < N; i++) { win[i] = Math.sqrt(.5 - .5 * Math.cos(2 * Math.PI * i / N)); let r = 0; for (let b = 0; b < 11; b++) if (i >> b & 1) r |= 1 << (10 - b); rev[i] = r; }
  function fft(re, im, back) {
    for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let s = 2; s <= N; s *= 2) { const h = s / 2, st = N / s; for (let i = 0; i < N; i += s) for (let k = 0; k < h; k++) { const c = cosT[k * st], d = back ? sinT[k * st] : -sinT[k * st], a = i + k, b = a + h, x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
    if (back) for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; }
  }
  const mix = (ch) => (ch.length < 2 ? ch[0] : ch[0].map((v, i) => (v + ch[1][i]) / 2));
  // Los dos lados del estéreo van juntos (uno en cada mitad del número): cuesta lo mismo que uno y la voz no se mueve de lugar.
  function grab(ch, at, re, im) { const x = ch[0], y = ch[1]; for (let i = 0; i < N; i++) { const k = at + i, ok = k >= 0 && k < x.length; re[i] = ok ? x[k] * win[i] : 0; im[i] = ok && y ? y[k] * win[i] : 0; } fft(re, im); }
  const power = (re, im, k) => { const j = (N - k) % N; return (re[k] ** 2 + im[k] ** 2 + re[j] ** 2 + im[j] ** 2) / 2; };

  // Qué tan fuerte va cada 10 ms y cuánto de eso es brillo (arriba de 5 kHz).
  function levels(x, rate, n) {
    const step = rate * HOP, all = new Float32Array(n), high = new Float32Array(n), k = 1 - Math.exp(-2 * Math.PI * 5000 / rate); let a = 0, b = 0;
    for (let q = 0; q < n; q++) { let s = 0, h = 0, c = 0; const z = Math.min(x.length, Math.round((q + 1) * step)); for (let i = Math.round(q * step); i < z; i++) { const v = x[i]; a += k * (v - a); const u = v - a; b += k * (u - b); const w = u - b; s += v * v; h += w * w; c++; } all[q] = Math.sqrt(s / Math.max(1, c)); high[q] = Math.sqrt(h / Math.max(1, c)); } return { all, high };
  }
  // Oye el cuarto: los momentos más callados, sin nota. Si no hay un silencio de verdad, no inventa: devuelve bins vacío.
  function listen(channels, rate, midi) {
    const x = mix(channels), n = midi.length, l = levels(x, rate, n); let still = 0; for (let q = 0; q < n; q++) if (l.all[q] <= 2e-5) still++; const mute = still > n * .04 && still > 12, sung = rank(l.all.filter((v, i) => midi[i]), .6), quiet = [];
    for (let q = 3; q < n - 3; q++) if (l.all[q] > 2e-5 && !midi[q - 2] && !midi[q] && !midi[q + 2]) quiet.push(q);
    quiet.sort((p, q) => l.all[p] - l.all[q]); const cut = quiet.length ? l.all[quiet[Math.floor(quiet.length * .12)]] * 1.8 : 0, use = quiet.filter((q) => l.all[q] <= cut).slice(0, 260), floor = use.length ? rank(use.map((q) => l.all[q]), .5) : 0, ok = !mute && use.length >= 12 && sung > 0 && db(floor) < db(sung) - 14;
    let bins = null; if (ok) { bins = new Float64Array(N / 2 + 1); const re = new Float64Array(N), im = new Float64Array(N); use.forEach((q) => { grab(channels, Math.round((q + .5) * rate * HOP) - N / 2, re, im); for (let k = 0; k <= N / 2; k++) bins[k] += power(re, im, k) / use.length; }); }
    // noise: cuánto ruido hay frente a la voz, en decibeles; vacío si no hubo un silencio para oírlo. still: la voz ya viene sin ruido.
    return { bins, floor: mute ? 0 : floor, sung, levels: l, noise: ok ? db(floor) - db(sung) : null, still: mute };
  }
  // Las respiraciones, en cuadros de 10 ms: [{ a, b }].
  function breaths(ear, midi) {
    const { all, high } = ear.levels, n = midi.length, out = [], floor = Math.max(ear.floor, ear.sung * .004), on = new Uint8Array(n), soft = (a, q) => { let s = 0, c = 0; for (let j = Math.max(0, q - 2); j <= Math.min(n - 1, q + 2); j++) { s += a[j]; c++; } return s / c; };
    for (let q = 0; q < n; q++) { if (midi[q]) continue; const v = soft(all, q); on[q] = v > floor * 1.7 && v < ear.sung * .42 && soft(high, q) < v * .62 ? 1 : 0; }
    for (let q = 0; q < n;) {
      if (!on[q]) { q++; continue; } let z = q, hole = 0, last = q; while (z < n && hole < 5) { if (on[z]) { last = z; hole = 0; } else { hole++; if (midi[z]) break; } z++; } let a = q, b = last + 1; q = b + 1;
      // La cola de la nota anterior y el ataque de la que sigue se respetan.
      if (a && midi.slice(Math.max(0, a - 3), a).some(Boolean)) a += 5; if (midi.slice(b, b + 5).some(Boolean)) b -= 3; if (b - a < 13 || b - a > 160) continue;
      let next = b; while (next < n && !midi[next] && next < b + 70) next++; const sings = next < n && next < b + 70; let back = a; while (back > 0 && !midi[back] && back > a - 60) back--; if (!sings && !midi[back]) continue; let top = 0; for (let i = a; i < b; i++) top = Math.max(top, all[i]); if (top < floor * 2.2) continue; let e = 0, hi = 0; for (let i = a; i < b; i++) { e += all[i] ** 2; hi += high[i] ** 2; } if (hi > e * .081) continue; out.push({ a, b });
    } return out;
  }

  // Resta el cuarto. amount: 0 nada, 1 todo lo que se pueda. Debajo de la voz se resta menos: ahí el ruido no se oye y el timbre queda entero.
  function hush(channels, bins, amount) {
    if (!bins || amount < .02) return channels; const deep = amount * 34, over = 1 + amount * .8, half = N / 2, re = new Float64Array(N), im = new Float64Array(N), size = channels[0].length, out = channels.map(() => new Float32Array(size)), was = new Float64Array(half + 1), G = new Float64Array(half + 1); let sum = 0, floor = deep; for (let k = 3; k <= half; k++) sum += bins[k];
    for (let at = -N + H; at < size; at += H) {
      grab(channels, at, re, im); let all = 0; for (let k = 3; k <= half; k++) all += power(re, im, k); const loud = Math.max(0, Math.min(1, (10 * Math.log10(all / (sum + 1e-14) + 1e-9) - 8) / 14)), want = deep * (1 - .6 * loud); floor += (want - floor) * (want < floor ? .8 : .3); const min = 10 ** (-floor / 20);
      for (let k = 0; k <= half; k++) { const g = power(re, im, k) / (bins[k] * over + 1e-14), fresh = Math.max(0, g - 1), prior = Math.max(.92 * was[k] + .08 * fresh, g > 5 ? .6 * fresh : 0), w = prior / (1 + prior); was[k] = Math.min(1e4, w * w * g); G[k] = Math.max(min, w); }
      for (let k = 0; k <= half; k++) { const w = Math.max(G[k], (G[Math.max(0, k - 1)] + 2 * G[k] + G[Math.min(half, k + 1)]) / 4); re[k] *= w; im[k] *= w; if (k && k < half) { re[N - k] *= w; im[N - k] *= w; } }
      fft(re, im, true); for (let i = 0; i < N; i++) { const k = at + i; if (k >= 0 && k < size) { out[0][k] += re[i] * win[i] / 2; if (out[1]) out[1][k] += im[i] * win[i] / 2; } }
    } return out;
  }
  // Baja o quita unos pedazos, con entrada y salida suaves. list: [{ a, b, g }] en cuadros; g: cuánto queda.
  function lower(channels, rate, list) {
    const use = list.filter((q) => q.g < 1); if (!use.length) return channels; const out = channels.map((c) => Float32Array.from(c)), size = out[0].length, step = rate * HOP;
    use.forEach((q) => { const a = Math.max(0, Math.round(q.a * step)), b = Math.min(size, Math.round(q.b * step)), f = Math.max(1, Math.min((b - a) / 2, .022 * rate)); for (let i = a; i < b; i++) { const m = Math.min(1, (i - a) / f, (b - 1 - i) / f), g = 1 + (q.g - 1) * (.5 - .5 * Math.cos(Math.PI * m)); for (const c of out) c[i] *= g; } }); return out;
  }
  const active = (c) => !!c && (c.noise >= .02 || c.breaths.some((q) => q.g < 1));
  const clean = (channels, rate, c, bins) => (active(c) ? lower(hush(channels, bins, c.noise), rate, c.breaths) : channels);

  const API = { LOW, OFF, db, listen, breaths, hush, lower, clean, active, levels };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Studio936LimpiarCuentas = API;
})(typeof self !== 'undefined' ? self : globalThis);
