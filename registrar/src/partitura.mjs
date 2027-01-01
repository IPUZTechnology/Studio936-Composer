// De la melodía a la partitura escrita: figuras, silencios, ligaduras, armadura y cómo se llama cada nota. Aquí no hay pantalla ni dibujo.
// Todo se mide en doceavos de negra (T): así caben justas las semicorcheas (3) y los tresillos (4).
export const T = 12;
const mod = (n, m) => ((n % m) + m) % m;

// ── La clave ── fa: cuántos sostenidos (+) o bemoles (−) lleva.
const SHARPS = { 0: 0, 7: 1, 2: 2, 9: 3, 4: 4, 11: 5, 6: 6, 5: -1, 10: -2, 3: -3, 8: -4, 1: -5 };
export const firma = (key) => { const pc = mod((key?.root || 0) + (key?.minor ? 3 : 0), 12), k = SHARPS[pc]; return k === 6 && key?.flats ? -6 : k; };
const LETRA = [3, 0, 4, 1, 5, 2, 6]; // Fa Do Sol Re La Mi Si, como grados desde Do
/** Cómo se escribe una nota en esa clave: { step: grados desde el Do 4, alter }. */
export function escribe(midi, k) {
  let f = mod(midi * 7, 12); while (f < k - 3) f += 12; while (f > k + 8) f -= 12; const letra = LETRA[mod(f + 1, 7)], alter = Math.floor((f + 1) / 7), natural = midi - alter;
  return { step: 7 * Math.round((natural - [0, 2, 4, 5, 7, 9, 11][letra] - 60) / 12) + letra, alter };
}
/** Lo que trae la armadura para cada grado. */
export const armadura = (k) => { const a = {}; for (let i = 0; i < Math.abs(k); i++) a[k > 0 ? LETRA[i] : LETRA[6 - i]] = Math.sign(k); return a; };
const NOMBRES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
export const nombreClave = (key) => { const { step, alter } = escribe(60 + mod(key?.root || 0, 12), firma(key)); return NOMBRES[mod(step, 7)] + (alter > 0 ? ' sostenido' : alter < 0 ? ' bemol' : '') + (key?.minor ? ' menor' : ' mayor'); };

// ── El tiempo ── Cada negra se escribe en semicorcheas o en tresillos, lo que quede más cerca de lo que se tocó.
function rejillas(notes, N, bars) {
  const tres = new Set(), por = new Map();
  for (const n of notes) { const at = n.bar * N + n.beat, b = Math.floor(at + .04); if (!por.has(b)) por.set(b, []); por.get(b).push(at - b); }
  for (const [b, l] of por) { const off = (d) => l.reduce((s, x) => s + Math.abs(x - Math.round(x * d) / d), 0); if (b < bars * N && off(4) > .06 && off(3) < off(4) * .6) tres.add(b); }
  return (at) => { const b = Math.floor(at + 1e-6), d = tres.has(b) ? 3 : 4; return b * T + Math.round((at - b) * d) * T / d; };
}
/** Las notas de una parte, limpias y en orden: [{ a, z, midis, text }], sin montarse una sobre otra. */
export function limpia(notes, N, bars) {
  const fin = bars * N * T, ok = (notes || []).filter((n) => Number.isFinite(n.midi) && Number.isFinite(n.bar) && Number.isFinite(n.beat) && n.bar >= 0 && n.bar < bars), al = rejillas(ok, N, bars), at = new Map();
  for (const n of ok) { const s = n.bar * N + n.beat, a = Math.min(al(s), fin - 3), g = at.get(a) || { a, z: 0, midis: [], text: '' }; g.z = Math.max(g.z, al(s + Math.max(.25, Number(n.duration) || 1))); if (!g.midis.includes(n.midi)) g.midis.push(n.midi); g.text = g.text || String(n.syllable || '').trim(); at.set(a, g); }
  const l = [...at.values()].sort((x, y) => x.a - y.a);
  l.forEach((g, i) => { const next = l[i + 1]?.a ?? fin; if (g.z <= g.a) g.z = g.a + 3; if (g.z > next || next - g.z <= 3) g.z = next; g.midis.sort((x, y) => x - y); }); return l;
}
const FIGURAS = [48, 36, 24, 18, 12, 9, 6, 3];
/** Parte un pedazo que empieza en a (dentro del compás) en figuras que se pueden escribir. */
export function figuras(a, z, { N, pulso }, rest) {
  const out = [], P = pulso * T; let p = a;
  while (p < z) {
    const beat = (Math.floor(p / T) + 1) * T, left = z - p; let d;
    if (p % 3 || left % 3 && z < beat) d = Math.min(beat, z) - p; // un tresillo no pasa de su negra
    else if (z % 3) { const last = Math.floor(z / T) * T; d = last > p ? grande(p, last) : z - p; }
    else d = grande(p, z);
    out.push({ a: p, d, tres: !!(d % 3) || !!(p % 3) }); p += d;
  }
  return out;
  function grande(from, to) {
    const left = to - from, off = from % P, room = P - off; if (!off && !rest && from === 0 && left === N * T && FIGURAS.includes(left)) return left;
    let top = left; if (rest) top = Math.min(left, off ? room : P === 12 && N === 4 && from % 24 === 0 ? 24 : P); else if (off) top = left <= room ? left : P === 12 && off === 6 && left === 12 ? 12 : room;
    else if (P === 12 && N === 4 && from % 24) top = Math.min(left, 24);
    return FIGURAS.find((f) => f <= top && (!rest || f !== 9)) || top;
  }
}
/** Una parte escrita: por compás, sus figuras. Cada una: { a, d, rest, tres, notas: [{ step, alter, sign }], text, liga (sigue a la otra) }. */
export function escribeParte(notes, bars, compas, k, octava = 0) {
  const { n: N } = compas, B = N * T, out = Array.from({ length: bars }, () => []), put = (a, z, g) => {
    for (let p = a; p < z;) { const bar = Math.floor(p / B), end = Math.min(z, (bar + 1) * B), whole = !g && p === bar * B && end === (bar + 1) * B; const l = whole ? [{ a: 0, d: B, tres: false, todo: true }] : figuras(p - bar * B, end - bar * B, compas, !g); l.forEach((f, i) => out[bar].push({ ...f, rest: !g, midis: g?.midis || [], text: g && p === g.a && !i ? g.text : '', sigue: !!g && !(p === g.a && !i), liga: !!g && !(end === z && i === l.length - 1) })); p = end; }
  };
  let p = 0; for (const g of limpia(notes, N, bars)) { if (g.a > p) put(p, g.a, null); put(g.a, g.z, g); p = g.z; } if (p < bars * B) put(p, bars * B, null);
  const base = armadura(k); out.forEach((bar) => { const now = {}; bar.forEach((f) => { f.notas = f.midis.map((m) => { const e = escribe(m + octava, k), was = now[e.step] ?? base[mod(e.step, 7)] ?? 0; if (!f.sigue) now[e.step] = e.alter; return { ...e, sign: !f.sigue && was !== e.alter ? ['dbem', 'bem', 'nat', 'sos', 'dsos'][e.alter + 2] : '' }; }); delete f.midis; }); });
  return out;
}
/** Las corcheas de un mismo pulso van unidas: listas de posiciones dentro del compás. */
export function barras(bar, { pulso }) {
  const P = pulso * T, out = []; let now = null; bar.forEach((f, i) => { const short = !f.rest && largo(f) < T, g = Math.floor(f.a / P); if (short && now && now.g === g) now.l.push(i); else now = short ? { g, l: [i] } : null; if (now && now.l.length === 2) out.push(now.l); }); return out;
}
/** El valor con el que se dibuja: un tercio de negra se ve como corchea; dos tercios, como negra. */
export const largo = (f) => (f.d === 4 ? 6 : f.d === 8 ? 12 : f.d === 2 ? 3 : f.d);
