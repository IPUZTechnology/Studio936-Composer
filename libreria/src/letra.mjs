// La letra que se ve en la consola: renglones que caben en la pantalla, con cada palabra a su hora. Sin pantalla: se prueba en pruebas/banda.prueba.mjs.
const LONG = 46;
// Un renglón muy largo se parte en dos o más, en el espacio más cercano a la mitad.
function cut(words) {
  const size = (l) => l.reduce((n, w) => n + w.t.trim().length + 1, 0); if (size(words) <= LONG || words.length < 2) return [words]; const half = size(words) / 2; let k = 1, n = 0, best = Infinity;
  words.forEach((w, i) => { n += w.t.trim().length + 1; if (i < words.length - 1 && Math.abs(n - half) < best) { best = Math.abs(n - half); k = i + 1; } }); return [...cut(words.slice(0, k)), ...cut(words.slice(k))];
}
export const fromKaraoke = (lines, late = 0) => (lines || []).map((l) => (l.words || []).filter((w) => w.t?.trim() && Number.isFinite(w.a)).map((w) => ({ t: w.t.trim(), a: w.a - late, b: Math.max(w.a + .05, w.b ?? w.a + .3) - late }))).filter((l) => l.length).flatMap(cut).map((words) => ({ words, a: words[0].a, b: words[words.length - 1].b }));
// Una composición no dice a qué hora va cada palabra: sus renglones se reparten por igual en su sección.
export function fromSong(project, parts) {
  if (!parts?.length || !project?.lyrics) return []; const out = [];
  parts.forEach((p) => { const text = project.lyrics[p.key ?? p.section], rows = String(typeof text === 'string' ? text : '').split('\n').map((x) => x.replace(/\[[^\]]*\]/g, '').trim()).filter(Boolean).map((t) => t.split(/\s+/).map((w) => ({ t: w }))).flatMap(cut); rows.forEach((words, i) => { const a = p.at + p.dur * i / rows.length, b = p.at + p.dur * (i + 1) / rows.length; out.push({ words: words.map((w) => ({ ...w, a, b })), a, b, whole: true }); }); });
  return out;
}
// Cuál renglón toca: el que se está cantando o, si ya acabó, el que viene.
export function lineAt(lines, t) { for (let i = 0; i < lines.length; i++) if (lines[i].b + (lines[i].whole ? 0 : .35) > t) return i; return -1; }
// Pone cada acorde encima de la palabra donde cambia. chordAt(t) dice cuál suena.
export function withChords(line, chordAt) { const out = []; let was = null; line.words.forEach((w, i) => { const c = line.whole ? (i ? was : chordAt(w.a)) : chordAt((w.a + Math.min(w.b, w.a + .3)) / 2); if (!i || c !== was) out.push({ chord: c || '', words: [] }); was = c; out[out.length - 1].words.push(w); }); return out; }
