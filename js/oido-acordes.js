// El oído de los acordes: de los canales grabados saca qué acorde suena en cada medio compás.
// Son cuentas puras, sin pantalla: corre en segundo plano (js/oido-trabajo.js) y se prueba en pruebas/oido.prueba.js.
(function (root) {
  'use strict';
  const RATE = 11025, N = 4096, HOP = 1024, LOW = 28, HIGH = 88, mod = (n) => ((n % 12) + 12) % 12;
  const BASS = .4, ROOT = .3, AWAY = .4; // cuánto pesa el bajo: como nota del acorde y como su raíz
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  // Las mismas calidades que ya tienen mapa revisado en el Chart. cost: qué tanto más hay que oír para creerle.
  const KIND = [['', [0, 4, 7], 0], ['m', [0, 3, 7], 0], ['7', [0, 4, 7, 10], .035], ['maj7', [0, 4, 7, 11], .035], ['m7', [0, 3, 7, 10], .035], ['6', [0, 4, 7, 9], .06], ['m6', [0, 3, 7, 9], .06], ['m7b5', [0, 3, 6, 10], .07], ['dim7', [0, 3, 6, 9], .08]];

  // Transformada rápida de Fourier, de dos cuadros reales a la vez.
  const COS = new Float64Array(N / 2), SIN = new Float64Array(N / 2), REV = new Uint16Array(N), WIN = new Float64Array(N);
  for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / N); SIN[i] = Math.sin(2 * Math.PI * i / N); }
  for (let i = 0, b = Math.log2(N); i < N; i++) { let r = 0; for (let k = 0; k < b; k++) if (i >> k & 1) r |= 1 << (b - 1 - k); REV[i] = r; WIN[i] = .5 - .5 * Math.cos(2 * Math.PI * i / N); }
  function fft(re, im) {
    for (let i = 0; i < N; i++) { const j = REV[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let s = 2; s <= N; s *= 2) { const h = s / 2, d = N / s; for (let i = 0; i < N; i += s) for (let k = 0; k < h; k++) { const c = COS[k * d], z = SIN[k * d], a = i + k, b = a + h, x = re[b] * c + im[b] * z, y = im[b] * c - re[b] * z; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  }
  // Lo que suena, cuadro por cuadro: los picos del espectro, cada uno en su nota (con decimales).
  function peaks(x) {
    const frames = Math.max(0, Math.floor((x.length - N) / HOP) + 1), out = new Array(frames), re = new Float64Array(N), im = new Float64Array(N), A = new Float64Array(N / 2), B = new Float64Array(N / 2), from = Math.floor(440 * 2 ** ((LOW - .5 - 69) / 12) / RATE * N), to = Math.min(N / 2 - 2, Math.ceil(440 * 2 ** ((HIGH + .5 - 69) / 12) / RATE * N));
    const pick = (M) => { const l = []; for (let k = Math.max(2, from); k <= to; k++) if (M[k] > M[k - 1] && M[k] >= M[k + 1] && M[k] > 1e-3) { const a = Math.log(M[k - 1] + 1e-9), b = Math.log(M[k]), c = Math.log(M[k + 1] + 1e-9), d = (a - c) / (2 * (a - 2 * b + c) || 1); l.push(69 + 12 * Math.log2((k + d) * RATE / N / 440), M[k]); } return l; };
    for (let f = 0; f < frames; f += 2) {
      for (let i = 0; i < N; i++) { re[i] = x[f * HOP + i] * WIN[i]; im[i] = (f + 1 < frames ? x[(f + 1) * HOP + i] : 0) * WIN[i]; } fft(re, im);
      for (let k = 0; k < N / 2; k++) { const q = (N - k) % N, a = re[k] + re[q], b = im[k] - im[q], c = im[k] + im[q], d = re[q] - re[k]; A[k] = Math.hypot(a, b) / 2; B[k] = Math.hypot(c, d) / 2; }
      out[f] = pick(A); if (f + 1 < frames) out[f + 1] = pick(B);
    }
    return out;
  }
  // Cuánto está corrida la afinación de la grabación, en semitonos.
  function tuning(list) { let x = 0, y = 0; list.forEach((P) => P.forEach((f) => { for (let i = 0; i < f.length; i += 2) if (f[i] > 45) { const w = Math.sqrt(f[i + 1]), a = 2 * Math.PI * f[i]; x += w * Math.cos(a); y += w * Math.sin(a); } })); return Math.atan2(y, x) / (2 * Math.PI); }
  // Las notas de un tramo [a, b) en segundos, sin los armónicos que cada una deja arriba.
  function notesIn(P, off, a, b) {
    const s = new Float64Array(HIGH + 1), i0 = Math.max(0, Math.ceil((a * RATE - N * .35) / HOP)), i1 = Math.min(P.length - 1, Math.floor((b * RATE - N * .65) / HOP));
    for (let i = i0; i <= i1; i++) for (let k = 0; k < P[i].length; k += 2) { const m = P[i][k] - off, r = Math.round(m); if (r >= LOW && r <= HIGH) s[r] += Math.sqrt(P[i][k + 1]) * Math.max(0, 1 - 2 * Math.abs(m - r) * .9); }
    const n = Math.max(1, i1 - i0 + 1); for (let m = LOW; m <= HIGH; m++) s[m] /= n;
    for (let m = LOW; m <= HIGH; m++) if (s[m]) for (const [d, g] of [[12, .3], [19, .42], [24, .25], [28, .32], [31, .22], [34, .15]]) if (m + d <= HIGH) s[m + d] = Math.max(0, s[m + d] - s[m] * g);
    return s;
  }
  const PMAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], PMIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  function keyOf(h) { let best = null; const mean = h.reduce((a, b) => a + b, 0) / 12; [PMAJ, PMIN].forEach((p, minor) => { const mp = p.reduce((a, b) => a + b, 0) / 12; for (let r = 0; r < 12; r++) { let s = 0, x = 0, y = 0; for (let i = 0; i < 12; i++) { const u = h[mod(i + r)] - mean, v = p[i] - mp; s += u * v; x += u * u; y += v * v; } s /= Math.sqrt(x * y) || 1; if (!best || s > best.s) best = { s, pc: r, minor: !!minor }; } }); return best; }

  // parts: [{ x: audio a 11025 Hz, kind: 'armonia' | 'bajo' | 'todo', gain }]. grid: { lead, bar, bars } en segundos; marks: dónde empieza cada medio compás, si el pulso se mueve.
  // Devuelve { key, half: [{ name, sure, others } o null] }, dos por compás.
  function chords(parts, grid, hint) {
    const heard = parts.map((p) => ({ ...p, P: peaks(p.x) })), off = tuning(heard.map((p) => p.P)), count = grid.bars * 2, half = grid.bar / 2, C = [], B = [], D = [], loud = [], total = new Float64Array(12);
    for (let i = 0; i < count; i++) {
      const a = grid.marks ? grid.marks[i] : i * half - grid.lead, b = grid.marks ? grid.marks[i + 1] : a + half, c = new Float64Array(12), low = new Float64Array(12); let all = 0;
      heard.forEach((p) => { const s = notesIn(p.P, off, a, b); for (let m = LOW; m <= HIGH; m++) { const v = s[m]; if (!v) continue; if (p.kind !== 'bajo') { const w = v * (m < 40 ? .5 : m > 76 ? .55 : 1); c[mod(m)] += w; all += w; } if (p.kind === 'bajo' ? m < 60 : p.kind === 'todo' ? m < 52 : m < 50) low[mod(m)] += v * (p.kind === 'bajo' ? 1 : .35) * (m < 45 ? 1 : .6); if (p.kind === 'bajo') all += v * .25; } });
      const early = new Float64Array(12); heard.forEach((p) => { const s = notesIn(p.P, off, a, a + (b - a) * .45); for (let m = LOW; m < (p.kind === 'bajo' ? 60 : 50); m++) early[mod(m)] += s[m] * (p.kind === 'bajo' ? 1 : .35); }); const e = early.reduce((x, y) => x + y, 0) || 1; D.push(early.map((v) => v / e));
      const l = low.reduce((x, y) => x + y, 0) || 1, m0 = Math.hypot(...c); low.forEach((v, k) => { low[k] = v / l; c[k] = (m0 ? c[k] / m0 : 0) + BASS * low[k]; }); const n = Math.hypot(...c) || 1; C.push(c.map((v) => v / n)); B.push(low); loud.push(all); c.forEach((v, k) => { total[k] += v / n; });
    }
    const top = loud.slice().sort((a, b) => a - b)[Math.floor(count * .8)] || 0, quiet = loud.map((v) => v < Math.max(top * .06, 1e-3)), key = hint || keyOf(total), scale = new Set((key.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((i) => mod(key.pc + i)));
    const S = []; for (let r = 0; r < 12; r++) KIND.forEach(([q, t, cost], kq) => { const set = t.map((i) => mod(r + i)), out = set.filter((p) => !scale.has(p) && !(key.minor && p === mod(key.pc + 11) && mod(r - key.pc) === 7)).length, v = new Float64Array(12); set.forEach((p, i) => { v[p] = [1, .85, .8, .62][i]; }); const n = Math.hypot(...v); S.push({ r, q, kq, v: v.map((x) => x / n), set, away: [...Array(12).keys()].filter((p) => !set.includes(p)), tax: cost + out * .035 }); });
    const score = (i, s) => { let d = 0; for (let k = 0; k < 12; k++) d += C[i][k] * s.v[k]; return d - s.tax + ROOT * D[i][s.r] - AWAY * s.away.reduce((n, p) => n + Math.max(0, B[i][p] - .08) + Math.max(0, D[i][p] - .08), 0); };
    // El camino más creíble por toda la canción: cambiar cuesta, y cuesta más a mitad de compás.
    let E, path; const walk = (plain) => {
      E = C.map((_, i) => S.map((s) => (quiet[i] ? 0 : score(i, s) - (s.set.length > 3 && !(s.q === '7' && mod(s.r - key.pc) === 7) ? plain : 0)))); const back = []; let V = E[0] ? E[0].slice() : [];
      for (let i = 1; i < count; i++) { let bi = 0; for (let j = 1; j < V.length; j++) if (V[j] > V[bi]) bi = j; const move = V[bi] - (i % 2 ? .16 : .07), from = new Int16Array(S.length); V = V.map((v, j) => { const stay = v >= move; from[j] = stay ? j : bi; return (stay ? v : move) + E[i][j]; }); back.push(from); }
      path = new Array(count).fill(0); if (count) { let j = V.indexOf(Math.max(...V)); for (let i = count - 1; i >= 0; i--) { path[i] = j; if (i) j = back[i - 1][j]; } }
    };
    // Si la canción casi no usa acordes de cuatro notas, los pocos que salieron suelen ser notas de paso: se les pide más.
    walk(0); const on = path.filter((_, i) => !quiet[i]), rich = on.filter((j) => S[j].set.length > 3).length / (on.length || 1); if (rich < .35) walk(.06);
    const flat = key.minor ? [0, 2, 3, 5, 7, 10].includes(key.pc) : [1, 3, 5, 8, 10].includes(key.pc), NAME = flat ? FLAT : SHARP, name = (s) => NAME[s.r] + s.q;
    return { key: { pc: key.pc, minor: !!key.minor }, off, half: path.map((j, i) => { if (quiet[i]) return null; const e = E[i], me = e[j], order = S.map((s, k) => k).filter((k) => k !== j).sort((a, b) => e[b] - e[a]), rival = order.find((k) => S[k].r !== S[j].r); const others = []; for (const k of order) if (others.length < 4 && !others.some((o) => S[o].r === S[k].r && S[k].r !== S[j].r)) others.push(k); return { name: name(S[j]), sure: Math.max(0, Math.min(1, (me - e[rival]) / .25)), others: others.map((k) => name(S[k])) }; }) };
  }
  const API = { chords, keyOf, RATE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Studio936OidoAcordes = API;
})(typeof self !== 'undefined' ? self : this);
