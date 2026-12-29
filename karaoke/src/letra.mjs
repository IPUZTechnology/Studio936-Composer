// La letra con sus tiempos: de las palabras que oyó la IA a frases para cantar, y de la letra buena que pega la persona
// a esos mismos tiempos. Sin navegador: se prueba en pruebas/karaoke-mp3.prueba.mjs.
// Una palabra es { t: texto, a: empieza, b: termina } en segundos. Una frase es { words: [...] }.
const r2 = (x) => Math.round(x * 100) / 100;
export const plain = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
export const textOf = (l) => l.words.map((w) => w.t).join(' ');

// ── Qué pedazos de audio se mandan a oír ──
// energy: qué tan fuerte suena cada `hop` segundos. voice: es la voz sola, así que donde calla no hay nada que oír.
export function pieces(energy, hop, voice) {
  const peak = energy.reduce((m, x) => Math.max(m, x), 0), floor = voice ? Math.max(peak * .035, 1e-4) : -1, n = energy.length, out = [], on = (i) => energy[i] > floor, soft = (i) => { let s = 0; for (let k = -3; k <= 3; k++) s += energy[Math.min(n - 1, Math.max(0, i + k))]; return s; };
  if (peak < 1e-4) return out; const sec = (s) => Math.round(s / hop); let i = 0;
  while (i < n) {
    while (i < n && !on(i)) i++; if (i >= n) break;
    const from = Math.max(out.length ? out[out.length - 1].z : 0, i - sec(.4)), top = Math.min(n, from + sec(28)); let z = top;
    if (top < n) { let best = Infinity; for (let k = from + sec(15); k < top; k++) { const v = soft(k) * (1 - .15 * (k - from) / sec(28)); if (v < best) { best = v; z = k; } } }
    let last = z - 1; while (last > i && !on(last)) last--; const end = Math.min(z, last + sec(.5) + 1);
    if (end - i > sec(.25)) out.push({ from, z: end }); i = z;
  }
  return out.map((p) => ({ from: r2(p.from * hop), to: r2(p.z * hop) }));
}

// ── De lo que oyó la IA a palabras sueltas ──
const GHOST = /^(subt[ií]tulos.*|.*amara\.?org.*|gracias por ver.*|suscr[ií]bete.*|thank(s| you) for watching.*|legendas.*|m[uú]sica|music|aplausos|applause)[.!]*$/i; // lo que inventa cuando no hay nadie cantando
export function gather(parts, energy, hop, voice) {
  const peak = energy.reduce((m, x) => Math.max(m, x), 0), sings = (w) => { for (let i = Math.max(0, Math.floor((w.a - .1) / hop)); i <= Math.min(energy.length - 1, Math.ceil((w.b + .1) / hop)); i++) if (energy[i] > peak * .03) return true; return false; };
  const all = []; parts.forEach((p) => { const words = p.words.map(([t, a, b]) => ({ t: t.trim(), a: r2(p.from + a), b: r2(p.from + b) })).filter((w) => w.t); if (!GHOST.test(words.map((w) => w.t).join(' '))) all.push(...words); });
  const out = all.filter((w) => !voice || sings(w)).sort((x, y) => x.a - y.a);
  // El guion suelto o la puntuación sola se le pegan a la palabra de antes.
  const clean = []; out.forEach((w) => { if (!plain(w.t) && clean.length) { const p = clean[clean.length - 1]; if (/^[.,;:!?…]+$/.test(w.t)) p.t += w.t; return; } if (plain(w.t)) clean.push(w); });
  clean.forEach((w, i) => { const n = clean[i + 1]; if (n && w.b > n.a) w.b = Math.max(r2(w.a + .05), n.a); }); return clean;
}

// ── De palabras a frases que se lean de un golpe ──
const LONG = 34;
export function phrases(words) {
  const out = [], cut = (w) => {
    const len = w.reduce((s, x) => s + x.t.length + 1, 0); if (len <= LONG || w.length < 4) { out.push({ words: w }); return; }
    let best = -Infinity, at = 1; for (let i = 2; i < w.length - 1; i++) { const gap = Math.min(1, w[i].a - w[i - 1].b), left = w.slice(0, i).reduce((s, x) => s + x.t.length + 1, 0), v = gap * 2.2 + (/[,.;:!?…]$/.test(w[i - 1].t) ? .7 : 0) + (/^[\p{Lu}¿¡]/u.test(w[i].t) && !/^I('|$)/.test(w[i].t) ? .55 : 0) - Math.abs(left / len - .5) * 1.8; if (v > best) { best = v; at = i; } }
    if (at < 2) at = Math.ceil(w.length / 2); cut(w.slice(0, at)); cut(w.slice(at));
  };
  let run = []; words.forEach((w, i) => { const p = words[i - 1]; if (p && run.length && (w.a - p.b > .8 || (/[.!?…]$/.test(p.t) && run.length > 1 && w.a - p.b > .15))) { cut(run); run = []; } run.push(w); }); if (run.length) cut(run);
  return out.map(({ words: [w, ...more] }) => ({ words: [{ ...w, t: w.t.replace(/\p{L}/u, (c) => c.toUpperCase()) }, ...more] }));
}

// ── La letra buena, con los tiempos de lo que se oyó ──
const CHORD = /^[([]?[A-G][#b♯♭]?(m|maj|min|dim|aug|sus|add|M)?\d*(\([^)]*\))?(sus\d|add\d+|b\d+|#\d+)*(\/[A-G][#b]?)?[)\]]?$/, HEAD = /^(\[.*\]|\(.*\)|(intro|verso|verse|coro|chorus|puente|bridge|pre-?coro|pre-?chorus|outro|final|estribillo|solo|interludio|instrumental|refr[aã]o|ponte)\b[\s\d.:–—x-]*(\(.*\))?)$/i;
export function sheet(text) { return String(text).split(/\r?\n/).map((l) => l.replace(/\[[A-G][^\]\s]{0,8}\]/g, '').trim()).filter((l) => l && !HEAD.test(l) && plain(l) && !l.split(/\s+/).every((x) => CHORD.test(x) || /^[|\-–/x×]+$/.test(x))).map((l) => l.split(/\s+/)); }
function near(x, y) { // qué tan parecidas son dos palabras, de 0 a 1
  if (x === y) return 1; const n = x.length, m = y.length; if (!n || !m || Math.abs(n - m) > 3) return 0; let row = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) { let d = row[0]; row[0] = i; for (let j = 1; j <= m; j++) { const k = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, d + (x[i - 1] === y[j - 1] ? 0 : 1)); d = k; } } const s = 1 - row[m] / Math.max(n, m); return s >= .5 ? s : 0;
}
// text: lo pegado. heard: palabras oídas. Devuelve { lines, sure } y sure dice cuántas palabras coincidieron, de 0 a 1.
export function align(text, heard, from = 0, to = Infinity) {
  const rows = Array.isArray(text) ? text : sheet(text), all = rows.flatMap((r, i) => r.map((t) => ({ t, row: i, p: plain(t) }))), H = heard.map((w) => plain(w.t)), n = all.length, m = H.length; if (!n) return { lines: [], sure: 0 };
  const W = m + 1, S = new Float32Array((n + 1) * W), G = -.35; for (let i = 1; i <= n; i++) S[i * W] = i * G; for (let j = 1; j <= m; j++) S[j] = j * G;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) { const s = near(all[i - 1].p, H[j - 1]); S[i * W + j] = Math.max(S[(i - 1) * W + j - 1] + (s ? s * 1.5 : -.9), S[(i - 1) * W + j] + G, S[i * W + j - 1] + G); }
  let i = n, j = m, hits = 0; while (i > 0 && j > 0) { const v = S[i * W + j], s = near(all[i - 1].p, H[j - 1]); if (Math.abs(v - (S[(i - 1) * W + j - 1] + (s ? s * 1.5 : -.9))) < 1e-4) { if (s) { all[i - 1].a = heard[j - 1].a; all[i - 1].b = heard[j - 1].b; hits++; } i--; j--; } else if (Math.abs(v - (S[(i - 1) * W + j] + G)) < 1e-4) i--; else j--; }
  // Las que no se oyeron se reparten, según su largo, en el espacio que quedó entre las que sí.
  for (let k = 0; k < n; k++) { if (all[k].a !== undefined) continue; let z = k; while (z < n && all[z].a === undefined) z++; const gap = all.slice(k, z), size = gap.map((w) => Math.max(2, w.p.length)), sum = size.reduce((a, b) => a + b, 0), want = sum * .09; let a, b;
    const L = k ? all[k - 1].b : null, R = z < n ? all[z].a : null;
    if (L === null && R === null) { a = from; b = Number.isFinite(to) ? to : from + want; } else if (L === null) { b = R; a = Math.max(from, R - want); } else if (R === null) { a = L; b = Math.min(to, L + want); } else { a = L; b = R; if (b - a > want * 1.8) { const same = gap[0].row === all[k - 1].row; if (gap[gap.length - 1].row === all[z].row && !same) a = b - want; else b = a + want; } }
    if (b - a < .04 * gap.length) b = a + .04 * gap.length; let t = a; gap.forEach((w, q) => { w.a = r2(t); t += (b - a) * size[q] / sum; w.b = r2(t); }); k = z - 1; }
  for (let k = 1; k < n; k++) { if (all[k].a < all[k - 1].a) all[k].a = r2(all[k - 1].a + .02); if (all[k - 1].b > all[k].a) all[k - 1].b = all[k].a; if (all[k].b <= all[k].a) all[k].b = r2(all[k].a + .05); }
  const lines = rows.map(() => ({ words: [] })); all.forEach((w) => lines[w.row].words.push({ t: w.t, a: w.a, b: w.b })); return { lines: lines.filter((l) => l.words.length), sure: hits / n };
}

// ── Corregir una frase ──
export const order = (lines) => lines.filter((l) => l.words.length).sort((x, y) => x.words[0].a - y.words[0].a);
export function retext(line, text) { const row = String(text).trim().split(/\s+/).filter(Boolean); if (!row.length) return null; const w = line.words; if (row.length === w.length) return { words: w.map((x, i) => ({ ...x, t: row[i] })) }; return align([row], w, w[0].a, w[w.length - 1].b).lines[0]; }
export const move = (line, by) => { const d = Math.max(by, -line.words[0].a); return { words: line.words.map((w) => ({ t: w.t, a: r2(w.a + d), b: r2(w.b + d) })) }; };
export const breakAt = (line, k) => (k > 0 && k < line.words.length ? [{ words: line.words.slice(0, k) }, { words: line.words.slice(k) }] : [line]);
// Marcada con la barra: la frase empieza aquí y dura hasta la siguiente marca, sin arrastrarla más de lo que se tarda en decir.
export function tapped(row, a, next) { const size = row.map((t) => Math.max(2, plain(t).length)), sum = size.reduce((x, y) => x + y, 0), end = Math.min(next ?? Infinity, a + Math.max(1.2, sum * .12)); let t = a; return { words: row.map((x, i) => { const s = t; t += (end - a) * .96 * size[i] / sum; return { t: x, a: r2(s), b: r2(t) }; }) }; }

// Lo que entiende js/karaoke.js: su reloj va en tiempos, aquí medio segundo cada uno.
export const BEAT = .5;
export function forStage(lines) { return lines.map((l) => { const words = l.words.map((w) => ({ at: w.a / BEAT, end: w.b / BEAT, text: w.t })); return { at: words[0].at, end: words[words.length - 1].end, words }; }); }
export function lrc(lines, title) { const T = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + (s % 60).toFixed(2).padStart(5, '0'); return '[ti:' + title + ']\n' + lines.map((l) => '[' + T(l.words[0].a) + ']' + l.words.map((w) => '<' + T(w.a) + '>' + w.t).join(' ')).join('\n') + '\n'; }
