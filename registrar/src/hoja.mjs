// Dibuja las hojas: la obra (partitura y letra) y los papeles de texto. Devuelve páginas con una lista de trazos; la pantalla (Hoja.jsx) y el PDF (pdf.mjs) pintan los mismos.
// Trazos, en puntos desde arriba: { k: 'raya', x, y, x2, y2, w, c } · { k: 'signo', g, x, y, s, c } · { k: 'texto', t, x, y, s, b, a, c } · { k: 'area', d: [[x, y]…], c } · { k: 'curva', d: [8 números], w, c } · { k: 'punto', x, y, r, c }
import { G } from './signos.mjs';
import { mide, renglones, limpio } from './letras.mjs';
import { T, armadura, barras, escribeParte, firma, largo, nombreClave } from './partitura.mjs';

export const ANCHO = 612, ALTO = 792; // carta, el papel de Colombia
const M = 50, W = ANCHO - 2 * M, PIE = ALTO - 44, E = 6.2, TINTA = '#14181a', GRIS = '#495257', VERDE = '#0a6d6a', LINEA = '#5d676b';
function libro(title, fin = 'Hecho en Studio 9:36') {
  const pages = []; let ops; const add = (o) => { ops.push({ c: TINTA, ...o }); }, page = () => { ops = []; pages.push(ops); };
  const text = (t, x, y, s, o = {}) => { const v = limpio(t); if (v.trim()) add({ k: 'texto', t: v, x: o.a === 'fin' ? x - mide(v, s, o.b) : o.a === 'centro' ? x - mide(v, s, o.b) / 2 : x, y, s, b: !!o.b, ...(o.c ? { c: o.c } : {}) }); };
  const end = () => { const was = ops; pages.forEach((p, i) => { ops = p; text(renglones(title, 8.5, W * .6)[0] + ' · ' + fin, M, PIE + 16, 8.5, { c: GRIS }); text('Página ' + (i + 1) + ' de ' + pages.length, ANCHO - M, PIE + 16, 8.5, { a: 'fin', c: GRIS }); }); ops = was; return pages; };
  page(); return { add, page, text, end };
}
const lista = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + (/^h?i(?!e)/i.test(l.at(-1)) ? ' e ' : ' y ') + l.at(-1));
export const nombres = (autores, k) => lista(autores.filter((a) => a[k] && a.n.trim()).map((a) => a.n.trim()));

// ── Un renglón de partitura ── Primero cuánto pide cada compás y después dónde cae cada cosa.
const SIZE = 8.5, CHORD = 9.5, cab = (k, compas) => 22 + Math.abs(k) * 6 + (compas ? 17 : 0);
const pide = (f) => Math.max({ 3: 13, 6: 15, 12: 19, 9: 18, 18: 25, 24: 30, 36: 38, 48: 44 }[largo(f)] || 16, f.text ? mide(f.text, SIZE) + 4 : 0) + (f.notas.some((n) => n.sign) ? 7 : 0);
const anchoBar = (b) => Math.max(58, 12 + b.figs.reduce((s, f) => s + pide(f), 0), b.acordes.reduce((s, c) => s + mide(c.t, CHORD, true) + 8, 6), b.acordes.length * (Math.max(0, ...b.acordes.map((c) => mide(c.t, CHORD, true))) + 16));
/** Reparte los compases en renglones: hasta cuatro, o los que quepan sin apretar. */
function sistemas(bars, k) { const out = []; let now = null, room = 0; bars.forEach((b) => { const w = anchoBar(b); if (!now || now.length === 4 || w > room) { out.push(now = []); room = W - cab(k, out.length === 1); } now.push(b); room -= w; }); return out; }

function sistema(L, bars, y, { k, compas, first, octava, full, fin }) {
  const g = (name, x, yy, s = E, c) => L.add({ k: 'signo', g: name, x, y: yy, s, ...(c ? { c } : {}) }), lead = cab(k, first), need = bars.map(anchoBar), sum = need.reduce((a, b) => a + b, 0), spare = (W - lead - sum) * (full ? 1 : Math.min(1, (bars.length / 4) * .8)), wide = need.map((w) => w + spare * w / sum), right = M + lead + wide.reduce((a, b) => a + b, 0);
  const steps = bars.flatMap((b) => b.figs.flatMap((f) => f.notas.map((n) => n.step))), alto = Math.max(0, (Math.max(10, ...steps) - 13) * E / 2) + (bars.some((b) => b.figs.some((f) => f.tres)) ? 9 : 0), top = y + 26 + alto, base = top + 4 * E, yOf = (st) => base + E - st * E / 2, low = Math.max(base + 17, yOf(Math.min(2, ...steps)) + 15) + (bars.some((b) => b.figs.some((f) => f.text && f.notas[0]?.step >= 6)) ? 3 : 0);
  for (let i = 0; i < 5; i++) L.add({ k: 'raya', x: M, y: top + i * E, x2: right, y2: top + i * E, w: .6, c: LINEA });
  g(octava ? 'clave8' : 'clave', M + 3, base - E); const order = k > 0 ? [10, 7, 11, 8, 5, 9, 6] : [6, 9, 5, 8, 4, 7, 3]; for (let i = 0; i < Math.abs(k); i++) g(k > 0 ? 'sos' : 'bem', M + 22 + i * 6, yOf(order[i]));
  if (first) { const [a, b] = compas.id.split('/'), x = M + 26 + Math.abs(k) * 6; g('d' + a, x, top + E); g('d' + b, x, top + 3 * E); }
  let x0 = M + lead, tie = null; const atX = [];
  bars.forEach((b, bi) => {
    const w = wide[bi], k1 = (w - 12) / b.figs.reduce((s, f) => s + pide(f), 0); let x = x0 + 8; const pos = b.figs.map((f) => { const acc = f.notas.some((n) => n.sign) ? 7 : 0, at = x + acc + Math.max(0, f.text ? mide(f.text, SIZE) / 2 - 3.6 : 0) * .9; x += pide(f) * k1; return at; });
    // Los acordes, encima de su tiempo.
    let past = -99; b.acordes.forEach((c) => { const i = b.figs.findLastIndex((f) => f.a <= c.at), f = b.figs[i], from = i < 0 || f.todo ? x0 + 8 + (w - 12) * c.at / (compas.n * T) : pos[i] + ((pos[i + 1] ?? x0 + w - 4) - pos[i]) * (c.at - f.a) / f.d, at = Math.max(c.at ? from - 2 : x0 + 4, past + 5); L.text(c.t, at, top - 9 - alto, CHORD, { b: true, c: VERDE }); past = at + mide(c.t, CHORD, true); });
    const beams = barras(b.figs, compas), inBeam = new Set(beams.flat()), head = G.negra[0] * E, stems = new Map(), set = (i, down, tip) => { const f = b.figs[i], ys = f.notas.map((n) => yOf(n.step)), sx = pos[i] + (down ? .35 : head - .35); stems.set(i, { sx, tip, down }); L.add({ k: 'raya', x: sx, y: down ? Math.min(...ys) + .8 : Math.max(...ys) - .8, x2: sx, y2: tip, w: .85 }); }, downOf = (l) => l.reduce((s, i) => s + b.figs[i].notas.reduce((q, n) => q + n.step, 0) / b.figs[i].notas.length, 0) / l.length >= 6;
    b.figs.forEach((f, i) => {
      const v = largo(f), px = pos[i], dot = [36, 18, 9].includes(v);
      if (f.rest) { if (f.todo) return g('s4', x0 + w / 2 - 3.5, top + E); const s = v >= 48 ? 's4' : v >= 24 ? 's2' : v >= 12 ? 's1' : v >= 6 ? 's5' : 's25'; g(s, px, s === 's4' ? top + E : top + 2 * E); if (dot) L.add({ k: 'punto', x: px + G[s][0] * E + 2.6, y: top + 1.5 * E, r: 1 }); return; }
      f.notas.forEach((n, j) => {
        const yy = yOf(n.step), beside = j && n.step - f.notas[j - 1].step === 1, hx = px + (beside ? head - .6 : 0); for (let s = 0; s >= n.step; s -= 2) L.add({ k: 'raya', x: px - 2.3, y: yOf(s), x2: px + head + 2.3, y2: yOf(s), w: .7 }); for (let s = 12; s <= n.step; s += 2) L.add({ k: 'raya', x: px - 2.3, y: yOf(s), x2: px + head + 2.3, y2: yOf(s), w: .7 });
        g(v >= 48 ? 'entera' : v >= 24 ? 'blanca' : 'negra', hx, yy); if (n.sign) g(n.sign, px - G[n.sign][0] * E - 1.6, yy); if (dot) L.add({ k: 'punto', x: hx + head + 2.8, y: yy - (n.step % 2 ? 0 : E / 2), r: 1 });
        const t = tie?.find((q) => q.step === n.step && q.alter === n.alter); if (t) liga(t.x + head + .6, hx - .6, yy, downOf([i])); if (f.liga) (f.atadas ||= []).push({ step: n.step, alter: n.alter, x: hx });
      });
      if (f.liga && bi === bars.length - 1 && i === b.figs.length - 1) f.notas.forEach((n) => liga(px + head + .6, right - 1, yOf(n.step), downOf([i]))); // sigue en el otro renglón
      if (tie === null && f.sigue && !bi && !i) f.notas.forEach((n) => liga(px - 11, px - .6, yOf(n.step), downOf([i])));
      tie = f.atadas || []; if (f.text) L.text(f.text, px + head / 2, low, SIZE, { a: 'centro' });
      if (v < 48 && !inBeam.has(i)) { const down = downOf([i]), ys = f.notas.map((n) => yOf(n.step)), tip = down ? Math.max(Math.max(...ys) + 3.4 * E, top + 2 * E) : Math.min(Math.min(...ys) - 3.4 * E, top + 2 * E); set(i, down, tip); if (v < T) g((v < 6 ? 'sc2' : 'sc1') + (down ? 'b' : ''), stems.get(i).sx - .4, tip); }
      atX.push(px);
    });
    beams.forEach((l) => {
      const down = downOf(l), all = l.flatMap((i) => b.figs[i].notas.map((n) => yOf(n.step))), tip = down ? Math.max(Math.max(...all) + 3 * E, top + 2 * E) : Math.min(Math.min(...all) - 3 * E, top + 2 * E), th = .5 * E * (down ? -1 : 1); l.forEach((i) => set(i, down, tip));
      const bar = (a, z, n) => { const yy = tip + n * 1.5 * th; L.add({ k: 'area', d: [[a, yy], [z, yy], [z, yy + th], [a, yy + th]] }); }; bar(stems.get(l[0]).sx - .4, stems.get(l.at(-1)).sx + .4, 0);
      l.forEach((i, q) => { if (largo(b.figs[i]) > 3) return; const here = stems.get(i).sx, next = l[q + 1], prev = l[q - 1]; if (next != null && largo(b.figs[next]) === 3) bar(here - .4, stems.get(next).sx + .4, 1); else if (!(prev != null && largo(b.figs[prev]) === 3)) { const s = prev != null ? -1 : 1; bar(Math.min(here, here + s * 6), Math.max(here, here + s * 6), 1); } });
    });
    // El 3 de los tresillos, uno por negra.
    const tres = new Map(); b.figs.forEach((f, i) => { if (!f.tres) return; const q = Math.floor(f.a / T); if (!tres.has(q)) tres.set(q, []); tres.get(q).push(i); });
    tres.forEach((l) => { const a = pos[l[0]], z = pos[l.at(-1)] + head, s = l.map((i) => stems.get(i)).filter(Boolean), down = s.length && s[0].down, yy = down ? Math.max(...s.map((q) => q.tip)) + 8 : Math.min(top, ...s.map((q) => q.tip)) - 3, mid = (a + z) / 2, one = beams.some((q) => l.every((i) => q.includes(i))); L.text('3', mid, yy, 7.5, { a: 'centro', b: true }); if (!one && l.length > 1) [[a, mid - 5], [mid + 5, z]].forEach(([p, q]) => L.add({ k: 'raya', x: p, y: yy - 2.6, x2: q, y2: yy - 2.6, w: .6 })); });
    x0 += w; if (fin && bi === bars.length - 1) { L.add({ k: 'raya', x: x0 - 4, y: top, x2: x0 - 4, y2: base, w: .8 }); L.add({ k: 'raya', x: x0 - 1, y: top, x2: x0 - 1, y2: base, w: 2.4 }); } else L.add({ k: 'raya', x: x0, y: top, x2: x0, y2: base, w: .8 });
  });
  function liga(a, z, yy, down) { const s = down ? -1 : 1, h = Math.min(5, 2.5 + (z - a) / 20) * s, o = 3.6 * s; L.add({ k: 'curva', d: [a, yy + o, a + (z - a) * .3, yy + o + h, a + (z - a) * .7, yy + o + h, z, yy + o], w: 1 }); }
  return low + 12 - y;
}

// ── La obra ── song: { title, style, year, key, compas, parts: [{ label, bars, notes, chords: [[{ t, at }]] }], words: [{ label, lines }] }
export function obra(song, autores) {
  const L = libro(song.title), { compas } = song, k = firma(song.key), letra = song.words.length > 0, l = nombres(autores, 'l'), m = nombres(autores, 'm'); let y = M;
  const right = [song.style + ', ' + compas.id, nombreClave(song.key), String(song.year || '')], room = W - 130;
  renglones(song.title, 24, room, true).slice(0, 3).forEach((t) => { y += 26; L.text(t, M, y, 24, { b: true }); }); right.forEach((t, i) => L.text(t, ANCHO - M, M + 16 + i * 14, 10, { a: 'fin', c: GRIS })); y += 6;
  (letra && l === m ? [['Letra y música', l]] : [letra && ['Letra', l], ['Música', m]].filter(Boolean)).forEach(([t, v]) => renglones(t + ': ' + (v || 'por definir'), 11, room).forEach((r) => { y += 14; L.text(r, M, y, 11, { c: GRIS }); })); y = Math.max(y, M + 46) + 10; L.add({ k: 'raya', x: M, y, x2: ANCHO - M, y2: y, w: 1.4 }); y += 8;
  const all = song.parts.flatMap((p) => p.notes), octava = all.some((n) => n.midi < 48) ? 12 : 0; let first = true;
  const space = (h) => { if (y + h > PIE - 6) { L.page(); y = M - 14; return true; } return false; };
  for (const p of song.parts) {
    const figs = escribeParte(p.notes, p.bars, compas, k, octava), bars = figs.map((f, i) => ({ figs: f, acordes: p.chords[i] || [] })), rows = sistemas(bars, k); rows.forEach((row, i) => { const steps = row.flatMap((b) => b.figs.flatMap((f) => f.notas.map((n) => n.step))), h = 101 + Math.max(0, (Math.max(10, ...steps) - 13) * E) + Math.max(0, (2 - Math.min(2, ...steps)) * E / 2); space(h + (i ? 0 : 22)); if (!i) { y += 18; L.text(p.label, M, y, 11.5, { b: true, c: VERDE }); } y += sistema(L, row, y, { k, compas, first, octava, full: row.length === 4 || i < rows.length - 1, fin: p === song.parts.at(-1) && i === rows.length - 1 }); first = false; });
  }
  if (letra) {
    space(90); y += 26; L.text('Letra', M, y, 15, { b: true }); y += 4;
    for (const p of song.words) { const r = p.lines.flatMap((t) => renglones(t, 11, W)); if (space(30 + 15 * Math.min(r.length, 3))) y += 10; y += 20; L.text(p.label, M, y, 10, { b: true, c: VERDE }); y += 2; for (const t of r) { if (space(16)) y += 14; y += 15; L.text(t, M, y, 11); } }
  }
  return L.end();
}

// ── Los papeles de texto ── blocks: ['titulo' | 'sub' | 'p' | 'dato' | 'firma' | 'nota', …]
export function papel(title, blocks) {
  const L = libro(title); let y = M; const space = (h) => { if (y + h > PIE - 8) { L.page(); y = M; } };
  for (const [k, a, b] of blocks) {
    if (k === 'titulo') { renglones(a, 21, W, true).forEach((t) => { y += 25; L.text(t, M, y, 21, { b: true }); }); y += 12; L.add({ k: 'raya', x: M, y, x2: ANCHO - M, y2: y, w: 1.4 }); y += 10; }
    if (k === 'sub') { space(50); y += 26; L.text(a, M, y, 12.5, { b: true, c: VERDE }); y += 2; }
    if (k === 'p' || k === 'nota') { const s = k === 'p' ? 11 : 9.5; y += k === 'p' ? 6 : 12; renglones(a, s, W).forEach((t) => { space(18); y += s + 5; L.text(t, M, y, s, k === 'nota' ? { c: GRIS } : {}); }); }
    if (k === 'dato') { const r = renglones(b, 11, W - 180, true); space(14 + 15 * r.length); y += 6; r.forEach((t, i) => { y += 15; if (!i) L.text(a, M, y, 11, { c: GRIS }); L.text(t, M + 180, y, 11, { b: true }); }); y += 7; L.add({ k: 'raya', x: M, y, x2: ANCHO - M, y2: y, w: .5, c: '#c9d1d3' }); }
    if (k === 'firma') { space(82); y += 48; L.add({ k: 'raya', x: M, y, x2: M + 250, y2: y, w: .8 }); L.add({ k: 'raya', x: M + 290, y, x2: ANCHO - M, y2: y, w: .8 }); y += 14; L.text(renglones(a, 11, 250, true)[0], M, y, 11, { b: true }); L.text(b || 'Cédula', M + 290, y, 11, { c: GRIS }); y += 8; }
  }
  return L.end();
}
