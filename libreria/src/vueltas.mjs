// Las cuentas del Looper, sin navegador: cuánto dura la vuelta, cómo se pega el final con el comienzo y cómo se arma cada pista.
export const PAD = .25; // cada capa guarda un poco de más a los lados, por si hay que correrla (igual que js/capas.js)
const JOIN = 240; // muestras que se cruzan en la costura para que no suene a chasquido
const wrap = (i, n) => ((i % n) + n) % n;

// Una vuelta tocada sin claqueta: cuántos compases de 4 tiempos fueron. Se escoge el tempo más natural.
export function guess(sec) { let best = null; for (const bars of [1, 2, 4, 8, 16]) { const bpm = bars * 240 / sec, far = Math.abs(Math.log2(bpm / 98)); if (!best || far < best.far) best = { bars, bpm, far }; } return { bars: best.bars, bpm: best.bpm }; }
export const samples = (bars, bpm, rate) => Math.round(bars * 240 / bpm * rate);

// Suma las capas en una vuelta. Cada capa: { x (con PAD a los lados), pos (en qué muestra de la vuelta empezó) }. shift: segundos que se corre.
export function lay(layers, n, rate, shift = () => 0) {
  const out = new Float32Array(n), pad = Math.round(PAD * rate), f = Math.min(JOIN, n >> 2);
  for (const l of layers) { const x = l.x, from = pad + Math.round(shift(l) * rate), pos = Math.round(l.pos || 0); for (let i = 0; i < n; i++) { let v = x[from + i] || 0; if (i < f) v = v * i / f + (x[from + n + i] || 0) * (1 - i / f); if (v) out[wrap(pos + i, n)] += v; } }
  return out;
}
// Como la cinta: al revés, a la mitad (dura dos vueltas y baja una octava) o al doble (cabe dos veces y sube una octava).
export function turn(x, how) {
  const n = x.length; if (how === 'reves') return x.slice().reverse();
  if (how === 'media') { const o = new Float32Array(n * 2); for (let i = 0; i < n; i++) { o[2 * i] = x[i]; o[2 * i + 1] = (x[i] + x[(i + 1) % n]) / 2; } return o; }
  if (how === 'doble') { const o = new Float32Array(n), v = (i) => (x[wrap(i - 1, n)] + 2 * x[wrap(i, n)] + x[wrap(i + 1, n)]) / 4; for (let i = 0; i < n; i++) o[i] = v(2 * i); return o; }
  return x;
}
export const peak = (x) => { let p = 0; for (let i = 0; i < x.length; i++) { const v = x[i] < 0 ? -x[i] : x[i]; if (v > p) p = v; } return p; };
export function peaks(x, cells) { const o = new Float32Array(cells), s = x.length / cells; for (let k = 0; k < cells; k++) { let p = 0; for (let i = Math.floor(k * s), e = Math.floor((k + 1) * s); i < e; i += 3) p = Math.max(p, Math.abs(x[i])); o[k] = p; } return o; }

// La canción: cada parte repite las pistas de su escena. tracks: [{ id, x (su vuelta) }]. Devuelve cada pista completa, de una sola pieza.
export function song(parts, tracks, bar) {
  const total = Math.round(parts.reduce((n, p) => n + p.bars, 0) * bar), f = JOIN;
  return tracks.map((t) => {
    const out = new Float32Array(total), n = t.x.length; let at = 0, any = false;
    parts.forEach((p, k) => {
      const a = Math.round(at * bar), b = Math.min(total, Math.round((at + p.bars) * bar)); at += p.bars; if (!p.on.includes(t.id)) return; any = true;
      const prev = parts[k - 1]?.on.includes(t.id), next = parts[k + 1]?.on.includes(t.id), whole = (b - a) % n === 0; // si sigue sonando y la vuelta cerró completa, no se corta
      for (let i = a; i < b; i++) { let v = t.x[(i - a) % n]; if (k && !(prev) && i - a < f) v *= (i - a) / f; if (!(next && whole) && b - i < f) v *= (b - i) / f; out[i] = v; }
    });
    return { id: t.id, x: out, any };
  });
}
// Los bordes de cada parte, con su nombre de sección. Dos partes con el mismo nombre son dos secciones.
export function sections(parts) { const seen = {}, kind = { Verso: 'verse', Coro: 'chorus', Puente: 'bridge', Intro: 'intro', Final: 'outro', 'Pre-coro': 'prechorus' }; let from = 0; return parts.map((p, i) => { const n = seen[p.name] = (seen[p.name] || 0) + 1, base = kind[p.name], c = { section: base && n === 1 ? base : 'lazo' + (i + 1), label: p.name + (n > 1 ? ' ' + n : ''), bars: p.bars, from, text: '' }; from += p.bars; return c; }); }
