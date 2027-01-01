// La mesa de edición, sin sonido ni pantalla: frases, pedazos, a tiempo y la mejor toma. Se prueba en pruebas/cinta.prueba.mjs.
import { CLIP } from './mezcla.mjs';
export const HOP = .01, LEAST = .08;
// Cuánto suena cada centésima de segundo.
export function envOf(chans, rate) { const n = Math.floor(chans[0].length / (rate * HOP)), out = new Float32Array(n), w = rate * HOP; for (const x of chans) for (let q = 0; q < n; q++) { let top = 0; for (let i = Math.round(q * w), z = Math.round((q + 1) * w); i < z; i += 2) { const v = x[i] < 0 ? -x[i] : x[i]; if (v > top) top = v; } if (top > out[q]) out[q] = top; } return out; }
export const floorOf = (env) => { const l = Array.from(env).filter((v) => v > 1e-4).sort((a, b) => a - b); return l.length ? Math.max(.002, l[Math.floor(l.length * .9)] * .09) : 1; };
// Las palabras que se cantan entre dos momentos. Una sílaba con guion se pega a la siguiente.
export const wordsIn = (tune, a, b) => (tune || []).filter((n) => n.word && n.start >= a - .12 && n.start < b - .05).map((n) => (/-$/.test(n.word) ? n.word.slice(0, -1) : n.word + ' ')).join('').trim();
// Las frases: donde se canta o se toca, separadas por los silencios de todas las tomas. Lo que no respira se parte cada tantos compases. Van seguidas, sin huecos: { a, b } es su casilla; { on, off }, donde suena.
export function phrases(envs, bpm, len, tune, n4 = 4) {
  const bar = n4 * 60 / bpm, lows = envs.map(floorOf), n = Math.max(0, ...envs.map((e) => e.length)), raw = []; let from = -1, last = -1; for (let q = 0; q <= n; q++) { if (q < n && envs.some((e, i) => e[q] > lows[i])) { if (from < 0) from = q; last = q; } else if (from >= 0 && (q === n || q - last > 32)) { if (last - from > 6) raw.push([from * HOP, (last + 1) * HOP]); from = -1; } }
  const long = []; for (const p of raw) { const o = long[long.length - 1]; if (o && (p[1] - p[0] < .5 || o[1] - o[0] < .5 || p[1] - o[0] < 1.4) && p[0] - o[1] < .9) o[1] = p[1]; else long.push([...p]); } const out = []; for (const [on, off] of long) { if (off - on < Math.max(9, bar * 5)) { out.push({ on, off }); continue; } let a = on; for (let t = (Math.floor(on / bar + .3) + 4) * bar; t < off - bar; t += 4 * bar) { out.push({ on: a, off: t }); a = t; } out.push({ on: a, off }); }
  return out.map((p, i) => ({ ...p, a: i ? (out[i - 1].off + p.on) / 2 : 0, b: i < out.length - 1 ? (p.off + out[i + 1].on) / 2 : len, text: wordsIn(tune, p.on, p.off) || 'Frase ' + (i + 1) }));
}
let turn = 0; export const newId = () => 'c' + Date.now().toString(36) + (turn++).toString(36);
export const start = (list) => list.map((p, i) => ({ ...CLIP, id: 'p' + i, take: '0', a: p.a, b: p.b, from: p.a })); // tal como llegó
const sort = (l) => l.sort((p, q) => p.a - q.a), slow = (c) => 1 + (c.len - 50) / 100;
// Deja libre un tramo: lo que cae adentro sale, y lo que lo cruza se recorta.
export function carve(clips, a, b) { const out = []; for (const c of clips) { if (c.b <= a + 1e-6 || c.a >= b - 1e-6) { out.push(c); continue; } if (c.a < a - LEAST) out.push({ ...c, b: a, fout: 0, ...(c.rev ? { from: c.from + (c.b - a) / slow(c) } : {}) }); if (c.b > b + LEAST) out.push({ ...c, id: newId(), a: b, fin: 0, ...(c.rev ? {} : { from: c.from + (b - c.a) / slow(c) }) }); } return sort(out); }
export const choose = (clips, p, take) => sort([...carve(clips, p.a, p.b), { ...CLIP, id: newId(), take, a: p.a, b: p.b, from: p.a }]);
export function split(clips, id, t) { const c = clips.find((q) => q.id === id); if (!c || t < c.a + LEAST || t > c.b - LEAST) return null; const one = (t - c.a) / slow(c), two = (c.b - t) / slow(c); return sort([...clips.filter((q) => q !== c), { ...c, b: t, fout: 0, from: c.rev ? c.from + two : c.from }, { ...c, id: newId(), a: t, fin: 0, from: c.rev ? c.from : c.from + one }]); }
export const twin = (clips, id, len) => { const c = clips.find((q) => q.id === id), w = c.b - c.a, a = Math.max(0, Math.min(len - w, c.b)), t = { ...c, id: newId(), a, b: a + w }; return { clips: sort([...carve(clips, a, a + w), t]), id: t.id }; };
export const patch = (clips, id, o) => sort(clips.map((c) => (c.id === id ? { ...c, ...o } : c)));
// Más largo o más corto: cambia dónde termina, no lo que trae.
export const lengthen = (c, len) => ({ len, b: c.a + (c.b - c.a) / slow(c) * (1 + (len - 50) / 100) });
export const taken = (clips, p) => { let most = 0, k = null; for (const c of clips) { const w = Math.min(c.b, p.b) - Math.max(c.a, p.a); if (w > most) { most = w; k = c.take; } } return most > (p.b - p.a) * .4 ? k : null; };
// A tiempo: cuánto hay que correr el pedazo para que su primer sonido caiga en la melodía o, sin ella, en el tiempo más cercano.
export function toBeat(c, env, bpm, tune) {
  if (c.rev) return 0; const low = floorOf(env), z = Math.min(env.length, Math.round((c.from + (c.b - c.a) / slow(c)) / HOP)); let q = Math.max(0, Math.round(c.from / HOP)); if (env[q] > low) while (q < z && env[q] > low) q++; if (q >= z) q = Math.round(c.from / HOP); while (q < z && env[q] <= low) q++; if (q >= z) return 0;
  const at = c.a + (q * HOP - c.from) * slow(c), grid = 30 / bpm; let best = null; for (const n of tune || []) { const d = n.start - at; if (Math.abs(d) < .4 && (best == null || Math.abs(d) < Math.abs(best))) best = d; } const d = best ?? Math.round(at / grid) * grid - at; return Math.abs(d) < .012 || c.a + d < 0 ? 0 : d;
}
export const late = (d) => Math.abs(d) > .045;
// Qué tan bien quedó una frase en una toma: menos es mejor. notes: lo que se oyó, { a, b, pitch, to } en centésimas.
export function score(notes, env, p) { let sum = 0, w = 0, on = 0; for (const n of notes) { const d = Math.min(n.b, p.off / HOP) - Math.max(n.a, p.on / HOP); if (d < 4 || n.to == null) continue; sum += Math.abs(n.pitch - n.to) * d; w += d; } const low = floorOf(env); for (let q = Math.round(p.on / HOP); q < p.off / HOP; q++) if (env[q] > low) on++; const full = on / Math.max(1, (p.off - p.on) / HOP); return full < .12 || !w ? 99 : sum / w + (1 - full) * .6; }

// Un punto nuevo en la línea de volumen. Clava antes los bordes de la parte que se mira, para que lo de afuera no cambie.
export function point(all, p, w) {
  const at = (t) => { const i = all.findIndex((q) => q[0] >= t); if (i < 1) return all[Math.max(0, i)][1]; const [a, x] = all[i - 1], [b, y] = all[i]; return b - a < 1e-6 ? y : x + (y - x) * (t - a) / (b - a); };
  const l = [...all]; for (const t of w) if (t > .05 && t < all[all.length - 1][0] - .05 && Math.abs(t - p[0]) > .05 && !all.some((q) => Math.abs(q[0] - t) < .05)) l.push([t, Math.round(at(t))]);
  p[0] = Math.max(.02, Math.min(all[all.length - 1][0] - .02, p[0])); l.push(p); return l.sort((a, b) => a[0] - b[0]);
}
