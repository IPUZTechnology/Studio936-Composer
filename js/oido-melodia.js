// La melodía de la voz grabada, escrita: qué nota lleva cada sílaba, en su compás.
// notes y trace salen del detector de Cántalo; words, de la letra del karaoke ({ t, a, b } en segundos). Se prueba en pruebas/oido.prueba.js.
(function (root) {
  'use strict';
  const mid = (l) => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
  // Las sílabas de una palabra. split parte como en español; en inglés la «e» del final no suena.
  function pieces(word, split, lang) {
    word = word.replace(/[^\p{L}\p{N}'’-]/gu, '') || word; const p = split(word); if (lang !== 'en') return p; const out = [];
    p.forEach((s, i) => { if (i && (/^[^aeiouy]*e['’]?(s|d)?\W*$/i.test(s) && !/^[^aeiouy]*[^aeiouylr]le/i.test(s) && !(/^[td]ed/i.test(s)) || !/[aeiouy]/i.test(s))) out[out.length - 1] += s; else out.push(s); }); return out;
  }
  // El tono de la voz cada 16 ms, por sus armónicos y siguiendo la frase: aguanta voces rasgadas y dobladas. x va a 16000 Hz. 0: nadie canta.
  const STEP = .016, LOW = 38, SUB = 4, BINS = 47 * SUB;
  function track(x) {
    const N = 2048, HOP = 256, H = N / 2, re = new Float64Array(N), im = new Float64Array(N), cos = new Float64Array(H), sin = new Float64Array(H), win = new Float64Array(N), rev = new Uint16Array(N), frames = Math.floor(x.length / HOP), A = new Float64Array(H), out = new Float32Array(frames), level = new Float32Array(frames);
    for (let i = 0; i < H; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = Math.sin(2 * Math.PI * i / N); } for (let i = 0; i < N; i++) { let r = 0; for (let k = 0; k < 11; k++) if (i >> k & 1) r |= 1 << (10 - k); rev[i] = r; win[i] = .5 - .5 * Math.cos(2 * Math.PI * i / N); }
    for (let f = 0; f < frames; f++) { let s = 0; for (let i = f * HOP; i < (f + 1) * HOP; i++) s += x[i] * x[i]; level[f] = Math.sqrt(s / HOP); } const top = Float32Array.from(level).sort()[Math.floor(frames * .97)] || 0, gate = Math.max(.0025, top * .06);
    const at = (h) => { const i = Math.floor(h), d = h - i; return i + 1 < H ? A[i] * (1 - d) + A[i + 1] * d : 0; }, f0 = Array.from({ length: BINS }, (_, b) => 440 * 2 ** ((LOW + b / SUB - 69) / 12) / 16000 * N), back = []; let V = null, run = -1;
    const close = (end) => { if (!V) return; let j = V.indexOf(Math.max(...V)); for (let f = end; f >= run; f--) { out[f] = LOW + j / SUB; if (f > run) j = back[f - run - 1][j]; } V = null; back.length = 0; };
    for (let f = 0; f < frames; f++) {
      if (level[f] < gate) { close(f - 1); continue; }
      const o = f * HOP + HOP / 2 - H; for (let i = 0; i < N; i++) { re[rev[i]] = (x[o + i] || 0) * win[i]; } im.fill(0);
      for (let s = 2; s <= N; s *= 2) { const h = s / 2, d = N / s; for (let i = 0; i < N; i += s) for (let k = 0; k < h; k++) { const c = cos[k * d], z = sin[k * d], a = i + k, b = a + h, p = re[b] * c + im[b] * z, q = im[b] * c - re[b] * z; re[b] = re[a] - p; im[b] = im[a] - q; re[a] += p; im[a] += q; } }
      let sum = 1e-9; for (let i = 0; i < H; i++) { A[i] = Math.sqrt(Math.hypot(re[i], im[i])); if (i < 400) sum += A[i]; } const mean = sum / 400, S = new Float64Array(BINS);
      // Cada armónico suma; lo que haya entre armónicos resta: así no gana la octava de abajo.
      for (let b = 0; b < BINS; b++) { let s = 0, w = 0; for (let h = 1, g = 1; h <= 9; h++, g *= .84) { s += g * (at(h * f0[b]) - .5 * (at((h - .5) * f0[b]) + at((h + .5) * f0[b]))); w += g; } S[b] = s / w / mean; }
      if (!V) { V = Float64Array.from(S); run = f; continue; } const from = new Uint8Array(BINS), W = new Float64Array(BINS); let bi = 0; for (let j = 1; j < BINS; j++) if (V[j] > V[bi]) bi = j;
      for (let j = 0; j < BINS; j++) { let best = V[bi] - 1.1, k = bi; for (let d = -3; d <= 3; d++) { const q = j + d; if (q >= 0 && q < BINS && V[q] - Math.abs(d) * .05 > best) { best = V[q] - Math.abs(d) * .05; k = q; } } W[j] = best + S[j]; from[j] = k; } V = W; back.push(from);
    }
    close(frames - 1); return { pitch: out, level, step: STEP };
  }
  // De la curva de tono a notas: se corta donde el tono se va a otra nota y se queda, o donde la voz calla o vuelve a atacar.
  function notes(t) {
    const { pitch, level, step } = t, out = []; let i = 0; const n = pitch.length, med = (a, b) => mid(Array.from(pitch.slice(Math.max(0, a), Math.min(n, b))).filter(Boolean));
    while (i < n) { if (!pitch[i]) { i++; continue; } let a = i, k = i + 1; for (; k < n && pitch[k]; k++) { if (k - a < 5) continue; const now = med(Math.max(a, k - 14), k), soon = []; for (let q = k; q < Math.min(n, k + 6); q++) if (pitch[q]) soon.push(pitch[q]); const move = soon.length === 6 && (soon.every((v) => v - now > .6) || soon.every((v) => now - v > .6)), dip = k + 5 < n && level[k] < .45 * Math.max(...level.slice(Math.max(a, k - 12), k)) && level[k] < .5 * Math.max(...level.slice(k, k + 7)) && level[k] <= level[k - 1] && level[k] <= level[k + 1]; if (move || dip) { out.push([a, k]); a = k; } } out.push([a, k]); i = k; }
    return out.map(([a, b]) => ({ start: a * step, dur: (b - a) * step, pitch: med(a + Math.floor((b - a) * .2), b) })).filter((q) => q.dur > .045);
  }
  // Una nota suelta a una octava o más de la frase es un error de oído: vuelve a su altura.
  function level(list) { return list.map((n, i) => { const near = mid(list.slice(Math.max(0, i - 8), i + 9).map((q) => q.p)); let p = n.p; while (p - near > 8.5) p -= 12; while (near - p > 8.5) p += 12; return { ...n, p }; }); }
  // Une los pedacitos: un adorno de menos de una décima no es una nota aparte.
  function tidy(list) {
    const out = []; list.forEach((n) => { const p = out[out.length - 1]; if (p && (n.b - n.a < .1 || (Math.abs(n.p - p.p) < .6 && n.a - p.b < .04))) { p.b = n.b; return; } if (p && p.b - p.a < .1 && n.a - p.b < .06) { p.p = n.p; p.b = n.b; return; } out.push({ ...n }); }); return out;
  }
  // Cada palabra con sus notas. Una nota sin sílaba alarga la anterior.
  function sing(notes, trace, step, words, split, lang) {
    const all = notes.map((n) => ({ a: n.start, b: n.start + n.dur, p: n.pitch })), out = []; if (!words.length) return tidy(all).map((n) => ({ ...n, syllable: '' }));
    let last = null; words.forEach((w, i) => {
      const to = Math.min(words[i + 1] ? words[i + 1].a : w.b + 4, w.b + 4), from = Math.max(w.a - .12, words[i - 1] ? Math.min(w.a, words[i - 1].b) : 0), clean = w.s && w.s.length ? w.s : pieces(w.t, split, lang), k = clean.length;
      // Las notas que empiezan en la palabra, y las que siguen pegadas a ella hasta la que viene.
      let mine = [], end = w.b; all.forEach((n) => { const c = Math.min(n.b, n.a + .3); if ((n.a + c) / 2 < from || n.a >= to - .04) return; if (n.a > end + .12) return; mine.push({ a: Math.max(n.a, from), b: Math.min(n.b, to), p: n.p }); end = Math.max(end, n.b); }); mine = tidy(mine.filter((n) => n.b - n.a > .03));
      if (!mine.length) { const seen = Array.from(trace.slice(Math.floor(w.a / step), Math.ceil(w.b / step))).filter(Boolean), p = seen.length > 3 ? mid(seen) : last; if (p == null) return; mine = [{ a: w.a, b: Math.max(w.b, w.a + .1), p }]; }
      while (mine.length < k) { let j = 0; mine.forEach((n, q) => { if (n.b - n.a > mine[j].b - mine[j].a) j = q; }); const n = mine[j], half = (n.a + n.b) / 2; mine.splice(j, 1, { ...n, b: half }, { ...n, a: half }); }
      // Más notas que sílabas: cada sílaba empieza en la nota más cercana a donde le toca por su largo.
      const starts = [0], size = clean.map((s) => Math.max(2, s.length)), sum = size.reduce((a, b) => a + b, 0), a0 = mine[0].a, len = Math.max(.1, Math.min(w.b, mine[mine.length - 1].b) - a0); let done = 0;
      for (let s = 1; s < k; s++) { done += size[s - 1]; const want = a0 + len * done / sum; let best = starts[s - 1] + 1; for (let j = best; j <= mine.length - (k - s); j++) if (Math.abs(mine[j].a - want) < Math.abs(mine[best].a - want)) best = j; starts.push(best); }
      mine.forEach((n, j) => { const s = starts.indexOf(j); if (s < 0 && n.b - n.a < .19) { out[out.length - 1].b = n.b; return; } out.push({ ...n, syllable: s < 0 ? '' : clean[s] + (s < k - 1 ? '-' : '') }); }); last = mine[mine.length - 1].p;
    });
    return out;
  }
  // La nota escrita: la de la tonalidad, salvo que se cante claramente otra y se sostenga.
  function snap(key) {
    const set = new Set((key.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((i) => (key.pc + i) % 12)), is = (m) => set.has(((m % 12) + 12) % 12);
    return (p, dur) => { const m = Math.round(p); if (is(m) || (dur > .3 && Math.abs(p - m) < .25)) return m; const o = p > m ? m + 1 : m - 1; return is(o) ? o : 2 * m - o; };
  }
  // ¿La canción va de a tres? Lo dicen los comienzos de las notas: caen mejor en tercios que en cuartos de tiempo.
  function threes(list, grid) { if (list.length < 24) return false; const off = (g) => list.reduce((s, n) => { const v = (grid.lead + n.a) / grid.bar * 4 / g; return s + Math.abs(v - Math.round(v)) * g; }, 0) / list.length / g; return off(1 / 3) < off(.25) * .82; }
  // A la cuadrícula del compás: semicorcheas, o tresillos si la canción va de a tres.
  function write(list, grid, put) {
    const g = grid.waltz ? 1 / 3 : .25, out = []; let free = 0; list.forEach((n) => { const at = (grid.lead + n.a) / grid.bar * 4, to = (grid.lead + n.b) / grid.bar * 4; let s = Math.max(0, Math.round(at / g)); if (s < free) { if (!n.syllable) return; s = free; } out.push({ s, e: Math.max(s + 1, Math.round(to / g)), midi: put(n.p, n.b - n.a), syllable: n.syllable }); free = s + 1; });
    out.forEach((n, i) => { const x = out[i + 1]; if (x) { if (x.s - n.e === 1) n.e = x.s; n.e = Math.min(n.e, x.s); } n.e = Math.min(n.e, n.s + Math.round(4 / g)); });
    const r = (v) => Math.round(v * 1e4) / 1e4, per = Math.round(4 / g); return out.map((n) => ({ bar: Math.floor(n.s / per), beat: r(n.s % per * g), duration: r((n.e - n.s) * g), midi: n.midi, syllable: n.syllable }));
  }
  const API = { track, notes, level, pieces, sing, write, tidy, snap, threes };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Studio936OidoMelodia = API;
})(typeof self !== 'undefined' ? self : this);
