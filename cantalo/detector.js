// Cántalo — detector: convierte una melodía (voz o instrumento, una nota a la vez) en notas.
// Funciones puras, sin pantalla ni micrófono, para poder probarlas y reutilizarlas en el DAW.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CantaloDetector = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SR = 16000;          // frecuencia de trabajo
  const HOP = 160;           // 10 ms por cuadro
  const WIN = 800;           // 50 ms por análisis
  const MIN_HZ = 38, MAX_HZ = 1500;
  const TAU_MAX = Math.ceil(SR / MIN_HZ);
  const TAU_MIN = Math.floor(SR / MAX_HZ);

  const hzToMidi = (f) => 69 + 12 * Math.log2(f / 440);
  const median = (a) => { const s = Array.from(a).sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };

  // Baja la frecuencia de muestreo promediando, para que no aparezcan tonos falsos.
  function resample(x, from) {
    if (from === SR) return Float32Array.from(x);
    const r = from / SR, n = Math.floor(x.length / r), out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = i * r, b = Math.min(x.length, a + Math.max(1, r));
      let s = 0, w = 0;
      for (let j = Math.floor(a); j < b; j++) {
        const k = Math.min(j + 1, b) - Math.max(j, a);
        s += (x[j] || 0) * k; w += k;
      }
      out[i] = w ? s / w : 0;
    }
    return out;
  }

  // Tono de un trozo (método McLeod). Devuelve la nota con decimales y qué tan clara es (0 a 1).
  const nsdf = new Float32Array(TAU_MAX + 2);
  function pitchAt(x, start) {
    const end = Math.min(TAU_MAX, x.length - start - WIN - 1);
    if (start < 0 || end < TAU_MIN + 2) return { midi: 0, clarity: 0 };
    let m0 = 0;
    for (let j = 0; j < WIN; j++) m0 += x[start + j] * x[start + j];
    if (m0 < 1e-7) return { midi: 0, clarity: 0 };
    let mt = m0;
    for (let t = 1; t <= end; t++) {
      const o = x[start + t - 1], q = x[start + t + WIN - 1];
      mt += q * q - o * o;
      let ac = 0;
      for (let j = 0; j < WIN; j++) ac += x[start + j] * x[start + j + t];
      nsdf[t] = 2 * ac / (m0 + mt + 1e-12);
    }
    // Picos entre cruces por cero; gana el primero que se acerca al más alto.
    // Se recorre desde el inicio: en notas muy agudas el primer pico ya va subiendo en TAU_MIN.
    let t = 1, best = 0;
    while (t < end && nsdf[t] > 0) t++;
    const peaks = [];
    while (t < end) {
      while (t < end && nsdf[t] <= 0) t++;
      let p = t;
      while (t < end && nsdf[t] > 0) { if (nsdf[t] > nsdf[p]) p = t; t++; }
      if (p >= TAU_MIN && p < end) { peaks.push(p); best = Math.max(best, nsdf[p]); }
    }
    const p = peaks.find((k) => nsdf[k] >= best * 0.9);
    if (!p) return { midi: 0, clarity: 0 };
    const a = nsdf[p - 1], b = nsdf[p], c = nsdf[p + 1], d = a - 2 * b + c;
    const tau = p + (d ? (a - c) / (2 * d) : 0);
    return { midi: hzToMidi(SR / tau), clarity: Math.min(1, b) };
  }

  function rmsAt(x, from, len) {
    let s = 0, n = 0;
    for (let i = Math.max(0, from); i < Math.min(x.length, from + len); i++) { s += x[i] * x[i]; n++; }
    return n ? Math.sqrt(s / n) : 0;
  }

  // Tono en vivo: recibe los últimos ~100 ms y responde de una vez.
  function live(x, sampleRate) {
    const y = resample(x, sampleRate);
    const level = rmsAt(y, 0, y.length);
    const r = level > 0.004 ? pitchAt(y, Math.max(0, y.length - WIN - TAU_MAX - 2)) : { midi: 0, clarity: 0 };
    return { midi: r.clarity > 0.8 ? r.midi : 0, clarity: r.clarity, level };
  }

  function frames(x) {
    const n = Math.max(0, Math.floor(x.length / HOP));
    const pad = new Float32Array(x.length + WIN + TAU_MAX + 4); pad.set(x);
    const midi = new Float32Array(n), clarity = new Float32Array(n), rms = new Float32Array(n);
    for (let i = 0; i < n; i++) rms[i] = rmsAt(x, i * HOP - HOP / 2, HOP * 2);
    const loud = Array.from(rms).sort((a, b) => a - b)[Math.floor(n * 0.95)] || 0;
    const quiet = Array.from(rms).sort((a, b) => a - b)[Math.floor(n * 0.08)] || 0;
    const gate = Math.max(0.003, loud * 0.07, Math.min(quiet * 2.2, loud * 0.25));
    for (let i = 0; i < n; i++) {
      if (rms[i] < gate) continue;
      // Ventana centrada en el cuadro para que la nota no salga corrida.
      const r = pitchAt(pad, Math.max(0, i * HOP - WIN / 2));
      if (r.clarity > 0.78) { midi[i] = r.midi; clarity[i] = r.clarity; }
    }
    return { midi, clarity, rms, gate, loud, n };
  }

  // Quita saltos de octava muy cortos y suaviza con una mediana de 50 ms.
  function cleanPitch(f) {
    const m = f.midi, n = f.n, out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (!m[i]) continue;
      const near = [];
      for (let k = Math.max(0, i - 12); k <= Math.min(n - 1, i + 12); k++) if (m[k]) near.push(m[k]);
      const c = median(near), d = m[i] - c;
      let v = m[i];
      if (Math.abs(Math.abs(d) - 12) < 1.2) v -= 12 * Math.sign(d);
      out[i] = v;
    }
    const sm = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (!out[i]) continue;
      const w = [];
      for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) if (out[k]) w.push(out[k]);
      sm[i] = median(w);
    }
    return sm;
  }

  // split: qué tan fácil se separan notas repetidas (0 = arco o soplo continuo, 0.5 = voz, 1 = muy sensible)
  function segments(pitch, f, split) {
    const n = f.n, rms = f.rms, cuts = [];
    // 1. Tramos con tono (se perdonan huecos de 20 ms).
    let i = 0;
    while (i < n) {
      while (i < n && !pitch[i]) i++;
      if (i >= n) break;
      let j = i, gap = 0, last = i;
      while (j < n && gap <= 2) { if (pitch[j]) { last = j; gap = 0; } else gap++; j++; }
      cuts.push([i, last + 1]);
      i = last + 1;
    }
    // 2. «Pa-pa-pa» en la misma nota: se parte donde el volumen cae y vuelve a subir.
    const byLevel = [];
    const sharp = (k) => rms[k] >= rms[k - 1] && Math.max(rms[k + 1], rms[k + 2]) > (split ? 2.5 - 1.2 * split : 9) * rms[k - 1];
    cuts.forEach(([a, b]) => {
      let s = a;
      for (let k = a + 4; k < b - 4; k++) {
        // Cuerda pulsada: la nota anterior sigue sonando y el nuevo ataque sube de golpe.
        const jump = Math.max(rms[k + 1], rms[k + 2], rms[k + 3]);
        if (k - s >= 7 && sharp(k) && jump > 0.2 * f.loud) { byLevel.push([s, k]); s = k; k += 4; continue; }
        if (rms[k] > rms[k - 1] || rms[k] > rms[k + 1]) continue;
        let before = 0, after = 0;
        for (let q = Math.max(s, k - 14); q < k; q++) before = Math.max(before, rms[q]);
        for (let q = k + 1; q <= Math.min(b - 1, k + 9); q++) after = Math.max(after, rms[q]);
        // Una sílaba cierra casi del todo o vuelve de golpe; el vibrato de un violín sube despacio.
        const deep = rms[k] < 0.3 * before && rms[k] < 0.3 * after;
        const quick = split > 0 && rms[k] < (0.4 + 0.3 * split) * before && rms[k + 2] > (3 - 1.6 * split) * rms[k];
        if ((deep || quick) && k - s >= 5) { byLevel.push([s, k]); s = k; }
      }
      byLevel.push([s, b]);
    });
    // 3. Cambio de nota sin soltar el aire: el tono se va más de 0,7 semitonos y se queda.
    const out = [];
    byLevel.forEach(([a, b]) => {
      let s = a, k = a + 5;
      while (k < b - 5) {
        const ref = median(pitch.subarray(Math.max(s, k - 22), k).filter(Boolean));
        const soon = Array.from(pitch.subarray(k, Math.min(b, k + 9))).filter(Boolean);
        const side = Math.sign(median(soon) - ref);
        if (soon.length >= 6 && soon.every((v) => (v - ref) * side > 0.68)) { out.push([s, k]); s = k; k += 5; } else k++;
      }
      out.push([s, b]);
    });
    return out;
  }

  // Desafinación general de quien canta (por ejemplo, todo 30 centésimas abajo).
  function tuningOffset(notes) {
    let x = 0, y = 0, w = 0;
    notes.forEach((q) => { const a = 2 * Math.PI * q.pitch; x += Math.cos(a) * q.dur; y += Math.sin(a) * q.dur; w += q.dur; });
    if (!w || Math.hypot(x, y) / w < 0.45) return 0;
    return Math.atan2(y, x) / (2 * Math.PI);
  }

  function analyze(samples, sampleRate, opts) {
    const split = opts && opts.split != null ? opts.split : 0.5;
    const x = resample(samples, sampleRate);
    const f = frames(x), pitch = cleanPitch(f), dt = HOP / SR;
    let notes = segments(pitch, f, split).map(([a, b]) => {
      const core = [];
      const p = Math.floor((b - a) * 0.2);
      for (let k = a + p; k < b - Math.floor(p / 2); k++) if (pitch[k]) core.push(pitch[k]);
      let peak = 0;
      for (let k = a; k < b; k++) peak = Math.max(peak, f.rms[k]);
      return { a, b, start: a * dt, dur: (b - a) * dt, pitch: median(core), peak };
    }).filter((q) => q.pitch > 0);
    // Un pedacito pegado a la nota siguiente es el deslizamiento para llegar a ella: se le suma.
    const merged = [];
    for (let k = 0; k < notes.length; k++) {
      const q = notes[k], nx = notes[k + 1];
      if (q.dur < 0.085 && nx && nx.a - q.b <= 1 && nx.dur > q.dur) { nx.a = q.a; nx.dur += nx.start - q.start; nx.start = q.start; continue; }
      if (q.dur < 0.06 || q.peak < f.loud * 0.12) continue;
      merged.push(q);
    }
    notes = merged;
    const offset = tuningOffset(notes);
    const top = Math.max(1e-6, ...notes.map((q) => q.peak));
    return {
      duration: x.length / SR, offset, frameTime: dt,
      trace: Array.from(pitch, (v) => (v ? Math.round((v - offset) * 100) / 100 : 0)),
      notes: notes.map((q) => {
        // Curvas para conservar la expresión: deslices (en semitonos) y fuerza (0 a 1).
        const N = Math.max(2, Math.min(64, Math.round((q.b - q.a) / 2))), bend = [], force = [];
        let lastBend = 0;
        for (let i = 0; i < N; i++) {
          const k = Math.min(q.b - 1, q.a + Math.round(i * (q.b - q.a - 1) / (N - 1)));
          if (pitch[k]) lastBend = Math.max(-2, Math.min(2, pitch[k] - q.pitch));
          bend.push(Math.round(lastBend * 100) / 100);
          force.push(Math.round(Math.min(1, f.rms[k] / q.peak) * 100) / 100);
        }
        return { start: q.start, dur: q.dur, pitch: q.pitch - offset, vel: Math.round(Math.max(0.25, Math.pow(q.peak / top, 0.6)) * 100) / 100, bend, force };
      })
    };
  }

  // Batería con la boca: cada golpe es una subida brusca del sonido y se reconoce por su color.
  // «Pum» es grave (bombo, 36), «ts» es puro aire agudo (platillo, 42; largo, 46) y «ka» queda en medio (redoblante, 38).
  function drums(samples, sampleRate, opts) {
    const x = samples, sr = sampleRate, H = Math.round(sr * .005), n = Math.floor(x.length / H), all = new Float32Array(n), low = new Float32Array(n), high = new Float32Array(n);
    const kl = 1 - Math.exp(-2 * Math.PI * 260 / sr), kh = 1 - Math.exp(-2 * Math.PI * 3500 / sr); let l1 = 0, l2 = 0, h1 = 0, h2 = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i * H; j < (i + 1) * H; j++) { const v = x[j]; l1 += kl * (v - l1); l2 += kl * (l1 - l2); h1 += kh * (v - h1); const a = v - h1; h2 += kh * (a - h2); const b = a - h2; all[i] += v * v; low[i] += l2 * l2; high[i] += b * b; }
    }
    const e = Array.from(all, (v) => Math.sqrt(v / H)), loud = e.slice().sort((a, b) => a - b)[Math.floor(n * .97)] || 0;
    const quiet = e.slice().sort((a, b) => a - b)[Math.floor(n * .1)] || 0, gate = Math.max(opts && opts.gate || .004, loud * .12, Math.min(quiet * 3, loud * .35)), hits = [];
    for (let i = 1; i < n - 2; i++) {
      // Se compara con lo más fuerte de los 25 ms anteriores: la onda lenta de un grave no cuenta como otro golpe.
      const top = Math.max(e[i], e[i + 1], e[i + 2]); let before = 0; for (let k = Math.max(0, i - 5); k < i; k++) before = Math.max(before, e[k]);
      if (top < gate || top < before * 1.7 || e[i] < top * .25) continue;
      if (hits.length && i - hits[hits.length - 1].i < 14) continue;
      hits.push({ i });
    }
    hits.forEach((q, k) => {
      const stop = Math.min(n, k + 1 < hits.length ? hits[k + 1].i : n), end = Math.min(stop, q.i + 16); let a = 0, l = 0, h = 0, peak = 0, last = q.i;
      for (let i = q.i; i < end; i++) { a += all[i]; l += low[i]; h += high[i]; peak = Math.max(peak, e[i]); }
      for (let i = q.i; i < stop && e[i] > peak * .16; i++) last = i;
      q.peak = peak; q.long = (last - q.i) * H / sr; q.tone = [l / a, h / a]; q.pitch = h / a > .24 ? (q.long > .2 ? 46 : 42) : l / a > .34 ? 36 : 38;
    });
    const top = Math.max(1e-6, ...hits.map((q) => q.peak));
    return { duration: x.length / sr, offset: 0, frameTime: H / sr, trace: [], notes: hits.map((q) => ({ tone: q.tone, start: q.i * H / sr, dur: q.pitch === 46 ? .3 : .12, pitch: q.pitch, vel: Math.round(Math.max(.3, Math.pow(q.peak / top, .6)) * 100) / 100 })) };
  }

  // Tonalidad más probable (perfiles de Krumhansl).
  const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  function detectKey(notes) {
    const h = new Array(12).fill(0);
    notes.forEach((q) => { h[((Math.round(q.pitch) % 12) + 12) % 12] += q.dur; });
    let best = { root: 0, minor: false, score: -2 };
    const corr = (a, b) => { const ma = a.reduce((s, v) => s + v, 0) / 12, mb = b.reduce((s, v) => s + v, 0) / 12; let n = 0, da = 0, db = 0; for (let i = 0; i < 12; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return n / (Math.sqrt(da * db) || 1); };
    for (let r = 0; r < 12; r++) {
      const rot = h.map((_, i) => h[(i + r) % 12]);
      [[MAJ, false], [MIN, true]].forEach(([p, minor]) => { const s = corr(rot, p); if (s > best.score) best = { root: r, minor, score: s }; });
    }
    return best;
  }
  const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
  function snapPitch(p, key) {
    if (!key) return Math.round(p);
    const set = SCALE[key.minor ? 'minor' : 'major'];
    let best = Math.round(p), d = 99;
    for (let m = Math.floor(p) - 2; m <= Math.ceil(p) + 2; m++) {
      const inKey = set.includes((((m - key.root) % 12) + 12) % 12);
      const e = Math.abs(m - p) + (inKey ? 0 : 0.35);   // fuera de la escala solo si se cantó claramente
      if (e < d) { d = e; best = m; }
    }
    return best;
  }

  // Ajuste: 0 = como lo canté, 1 = perfecto al ritmo y al tono. Los tiempos salen en pulsos.
  function arrange(notes, o) {
    const spb = 60 / o.bpm, g = o.grid, k = o.amount;
    let sx = 0, sy = 0;
    notes.forEach((q) => { const a = 2 * Math.PI * (q.start / spb) / g; sx += Math.cos(a); sy += Math.sin(a); });
    // Si todo entró corrido por igual (retraso del equipo), se corrige antes de ajustar.
    const lag = notes.length > 2 && Math.hypot(sx, sy) / notes.length > 0.5 ? Math.atan2(sy, sx) / (2 * Math.PI) * g : 0;
    const out = notes.map((q) => {
      const s = q.start / spb, d = q.dur / spb;
      const qs = Math.max(0, Math.round((s - lag) / g) * g), qd = Math.max(g, Math.round(d / g) * g);
      const midi = snapPitch(q.pitch, o.key);
      return { beat: s + (qs - s) * k, dur: d + (qd - d) * k, midi, cents: (q.pitch - midi) * 100 * (1 - k), vel: q.vel, bend: q.bend, force: q.force };
    });
    if (!o.poly) for (let i = 0; i < out.length - 1; i++) {
      const room = out[i + 1].beat - out[i].beat;
      if (room < g * 0.25) { out[i + 1].beat = out[i].beat + g * 0.5; }
      if (out[i].beat + out[i].dur > out[i + 1].beat) out[i].dur = Math.max(0.06, out[i + 1].beat - out[i].beat);
    }
    return out;
  }

  return { analyze, drums, live, detectKey, arrange, snapPitch, SR, hzToMidi };
});
