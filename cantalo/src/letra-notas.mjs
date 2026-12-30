// La letra de lo que se cantó, puesta en sus notas. Cuentas puras: se prueban en cantalo/pruebas/letra-notas.prueba.mjs.
// raw.notes: [{ start, dur, pitch, vel, bend, force, syllable }] en segundos. words: [{ t, a, b }] en los mismos segundos. «ca-» sigue en la nota que viene; sin sílaba, alarga la anterior.
const strip = ({ syllable, ...n }) => n, end = (n) => n.start + n.dur;
export const bare = (notes) => notes.map(strip);
// Un pedazo de la expresión (deslices, fuerza) de la nota de la que salió.
function piece(curve, from, a, b) { if (!curve?.length) return curve; const n = curve.length; return Array.from({ length: n }, (_, i) => curve[Math.max(0, Math.min(n - 1, Math.floor((a + (b - a) * i / n - from.start) / Math.max(.001, from.dur) * n)))]); }
const overlap = (a, b, n) => Math.min(b, end(n)) - Math.max(a, n.start);

// notes: como salieron del oído, sin letra. sing: Studio936OidoMelodia.sing. Si una nota larga lleva dos sílabas se parte en dos; lo que se tarareó sin palabras se queda.
export function dress(notes, trace, step, words, sing, split, lang) {
  if (!words.length) return bare(notes); const base = bare(notes), sung = sing(base, trace, step, words, split, lang);
  // Si dos palabras llegan casi encimadas, las sílabas igual van en orden y sin montarse.
  sung.forEach((q, i) => { const p = sung[i - 1]; if (!p) return; if (q.a < p.a + .05) { q.a = p.a + .05; q.b = Math.max(q.b, q.a + .05); } if (p.b > q.a) p.b = q.a; });
  const out = sung.map((q) => { let from = base[0], most = -Infinity; base.forEach((n) => { const o = overlap(q.a, q.b, n); if (o > most) { most = o; from = n; } }); return { ...from, start: q.a, dur: Math.max(.05, q.b - q.a), pitch: q.p, bend: piece(from.bend, from, q.a, q.b), force: piece(from.force, from, q.a, q.b), syllable: q.syllable }; });
  base.forEach((n) => { let a = n.start, b = end(n); out.forEach((q) => { if (q.start <= a && end(q) > a) a = end(q); else if (q.start > a && q.start < b) b = q.start; }); if (b - a > Math.max(.08, n.dur * .4)) out.push({ ...n, start: a, dur: b - a, bend: piece(n.bend, n, a, b), force: piece(n.force, n, a, b), syllable: '' }); });
  return out.sort((x, y) => x.start - y.start);
}
// Letra escrita a mano, sin haber oído palabras: una sílaba por nota, en orden. Lo que sobre queda junto en la última.
export function lay(notes, text, syllables) {
  const s = syllables(text), n = notes.length, t = (x) => x.text + (x.join ? '-' : ''); return bare(notes).map((q, i) => ({ ...q, syllable: i >= s.length ? '' : i === n - 1 ? s.slice(i).map((x) => x.text + (x.join ? '' : ' ')).join('').trim() : t(s[i]) }));
}
// La letra tal como va en las notas.
export const text = (notes) => notes.map((q) => q.syllable ?? q.syl ?? '').filter(Boolean).map((s) => (s.endsWith('-') ? s.slice(0, -1) : s + ' ')).join('').trim();

// A dónde va la voz: cada nota escrita manda sobre el pedazo de grabación del que salió. Una nota borrada deja la voz como se cantó. En cuadros de 10 ms, como js/afinar-cuentas.js.
export function aims(raw, notes, oct, pre) {
  const to = new Map(); notes.forEach((q) => { if (q.w != null) to.set(q.w, q.midi - oct); }); let free = 0;
  return raw.notes.map((n, i) => { const a = Math.max(free, Math.round((n.start + pre) * 100)), b = Math.round((end(n) + pre) * 100), pitch = Math.round((n.pitch + (raw.offset || 0)) * 100) / 100, g = to.get(i); free = Math.max(free, b); return { a, b, pitch, to: g == null || Math.abs(g - pitch) > 9 ? null : g }; }).filter((q) => q.b - q.a > 4);
}
